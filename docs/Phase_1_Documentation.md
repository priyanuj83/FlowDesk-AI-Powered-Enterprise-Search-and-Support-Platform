# Phase 1: Core Infrastructure + RAG Pipeline

## Overview

Phase 1 establishes the foundational infrastructure and a fully functional Retrieval-Augmented Generation (RAG) pipeline for the Enterprise Knowledge & Support Copilot. The system enables users to upload enterprise knowledge documents, ingest and index them asynchronously, and ask natural language questions that are answered with grounded, cited responses drawn exclusively from the indexed content.

The system is built for FlowDesk, a fictional B2B SaaS company that provides a team collaboration and workflow management platform. The copilot serves as an AI-powered assistant for FlowDesk's customer support operations.

---

## Architecture

### System Architecture Diagram

```
                        ┌──────────────────────────┐
                        │       Client (curl/UI)    │
                        └────────────┬─────────────┘
                                     │
                    ┌────────────────┼────────────────┐
                    │                │                 │
            POST /documents/   POST /qa/ask    GET /jobs/{id}
               upload                              GET /documents
                    │                │                 │
                    ▼                ▼                 ▼
              ┌──────────────────────────────────────────┐
              │            FastAPI Backend               │
              │         (uvicorn, port 8000)             │
              │                                          │
              │  ┌─────────┐ ┌──────┐ ┌──────┐ ┌─────┐  │
              │  │documents│ │  qa  │ │ jobs │ │health│  │
              │  │ router  │ │router│ │router│ │router│  │
              │  └────┬────┘ └──┬───┘ └──┬───┘ └──┬──┘  │
              │       │         │        │        │      │
              │  ┌────┴────┐ ┌──┴────────┴──┐     │      │
              │  │ storage │ │  retrieval   │     │      │
              │  │ service │ │  service     │     │      │
              │  └────┬────┘ └──┬───────────┘     │      │
              │       │         │                  │      │
              │       │    ┌────┴─────┐            │      │
              │       │    │generation│            │      │
              │       │    │ service  │            │      │
              │       │    └────┬─────┘            │      │
              └───────┼─────────┼──────────────────┼──────┘
                      │         │                  │
           ┌──────────┤         │                  │
           │          │         │                  │
           ▼          ▼         ▼                  ▼
      ┌─────────┐ ┌────────┐ ┌──────────┐  ┌──────────┐
      │  MinIO  │ │ Redis  │ │ Anthropic│  │ Postgres │
      │  (S3)   │ │        │ │ Claude   │  │          │
      │ raw docs│ │ broker │ │ Haiku 4.5│  │ metadata │
      └─────────┘ └───┬────┘ └──────────┘  │ chunks   │
                      │                     │ jobs     │
                      ▼                     └──────────┘
              ┌───────────────┐
              │ Celery Worker │
              │               │           ┌──────────┐
              │  ingestion    │──embed───▶│ FastEmbed│
              │  pipeline     │           │ (local)  │
              │               │           └──────────┘
              │  parse ─▶ chunk ─▶ embed  │
              │       ─▶ index ─▶ persist │
              └───────┬───────────────────┘
                      │
                      ▼
              ┌──────────────┐
              │    Qdrant    │
              │ vector store │
              │ (384-dim)    │
              └──────────────┘
```

### Service Topology (Docker Compose)

The system runs as 7 containers orchestrated by Docker Compose:

| Service | Image | Port(s) | Purpose |
|---------|-------|---------|---------|
| **postgres** | postgres:16-alpine | 5432 | Structured storage: document metadata, chunk records, job tracking |
| **qdrant** | qdrant/qdrant:latest | 6333, 6334 | Vector database: stores document chunk embeddings for semantic search |
| **minio** | minio/minio:latest | 9000, 9001 | S3-compatible object storage: stores raw uploaded document files |
| **minio-init** | minio/mc:latest | - | Ephemeral init container: creates the `documents` bucket on first run |
| **redis** | redis:7-alpine | 6379 | Message broker and result backend for Celery async task queue |
| **api** | Custom (Python 3.11) | 8000 | FastAPI application server: handles all HTTP requests |
| **worker** | Custom (Python 3.11) | - | Celery worker: runs document ingestion pipeline asynchronously |

All data-bearing services (Postgres, Qdrant, MinIO, Redis) use Docker named volumes for persistence across container restarts. The `api` and `worker` containers share the same codebase via volume mounts for hot-reload during development.

---

## Tech Stack

### Backend Framework
- **FastAPI** (0.115.6) -- async Python web framework with automatic OpenAPI docs
- **Uvicorn** (0.34.0) -- ASGI server with hot-reload for development

### Databases
- **PostgreSQL 16** -- relational database for document metadata, chunk records, and job state
- **Qdrant** (1.17.1) -- purpose-built vector database for semantic search over document embeddings
- **SQLAlchemy** (2.0.36) -- async ORM with asyncpg driver for the API and psycopg2 for the sync Celery worker

### Object Storage
- **MinIO** -- S3-compatible object storage running locally, used to store raw uploaded document files

### Async Task Queue
- **Celery** (5.4.0) -- distributed task queue for background document ingestion
- **Redis 7** -- serves as both Celery's message broker and result backend

### LLM (Answer Generation)
- **Anthropic Claude Haiku 4.5** (`claude-haiku-4-5-20251001`) -- generates grounded answers from retrieved evidence with citations

### Embeddings
- **FastEmbed** with **BAAI/bge-small-en-v1.5** -- lightweight embedding model that runs locally on CPU, producing 384-dimensional vectors. No external API calls required for embeddings.

### Document Processing
- **tiktoken** (0.8.0) -- OpenAI's tokenizer for accurate token counting during chunking

### Configuration
- **Pydantic Settings** (2.7.1) -- type-safe configuration management loading from `.env` files

### Containerization
- **Docker** + **Docker Compose** -- all services containerized for one-command reproducibility

---

## Project Structure

```
Enterprise Knowledge & Support Copilot/
├── docker-compose.yml              # Orchestrates all 7 containers
├── .env                            # Environment variables (secrets, config)
├── .env.example                    # Template for .env
├── .gitignore
│
├── backend/
│   ├── Dockerfile                  # API server image
│   ├── Dockerfile.worker           # Celery worker image
│   ├── requirements.txt            # Python dependencies
│   ├── alembic.ini                 # Database migration config
│   ├── alembic/
│   │   ├── env.py                  # Async-compatible Alembic setup
│   │   ├── script.py.mako          # Migration template
│   │   └── versions/               # Migration files
│   └── app/
│       ├── main.py                 # FastAPI app, lifespan, middleware
│       ├── config.py               # Pydantic Settings configuration
│       ├── database.py             # SQLAlchemy async engine and session
│       ├── models/
│       │   ├── document.py         # Document + DocumentChunk ORM models
│       │   └── job.py              # IngestionJob ORM model
│       ├── schemas/
│       │   ├── document.py         # Document Pydantic schemas
│       │   ├── qa.py               # QA request/response schemas
│       │   └── job.py              # Job status schemas
│       ├── routers/
│       │   ├── health.py           # GET /health
│       │   ├── documents.py        # POST /documents/upload, GET /documents
│       │   ├── qa.py               # POST /qa/ask
│       │   └── jobs.py             # GET /jobs/{job_id}
│       ├── services/
│       │   ├── storage.py          # MinIO/S3 file operations
│       │   ├── ingestion.py        # Parse, chunk, embed, index pipeline
│       │   ├── retrieval.py        # Query embedding + Qdrant search
│       │   └── generation.py       # Claude grounded answer generation
│       └── workers/
│           ├── celery_app.py       # Celery app configuration
│           └── tasks.py            # Async task definitions
│
├── data/
│   └── knowledge_base/
│       ├── product_docs/           # FlowDesk product documentation
│       ├── billing_policies/       # Pricing and refund policies
│       ├── troubleshooting/        # Issue resolution guides
│       ├── api_docs/               # API authentication and usage
│       └── support_playbooks/      # Internal support procedures
│
└── docs/                           # Project documentation
```

---

## Database Schema

### documents

| Column | Type | Description |
|--------|------|-------------|
| id | UUID (PK) | Unique document identifier |
| filename | VARCHAR(512) | Original uploaded filename |
| doc_type | ENUM | One of: product_doc, billing_policy, troubleshooting, api_doc, support_playbook |
| s3_key | VARCHAR(1024) | Object key in MinIO/S3 |
| file_size | INTEGER | File size in bytes |
| status | ENUM | Lifecycle state: uploaded, processing, indexed, failed |
| created_at | TIMESTAMPTZ | Upload timestamp |
| updated_at | TIMESTAMPTZ | Last modification timestamp |

### document_chunks

| Column | Type | Description |
|--------|------|-------------|
| id | UUID (PK) | Unique chunk identifier |
| document_id | UUID (FK) | Parent document reference |
| chunk_index | INTEGER | Position of chunk within document |
| text | TEXT | Raw chunk text content |
| section_title | VARCHAR(512) | Heading of the section this chunk belongs to |
| parent_heading | VARCHAR(512) | Top-level (H1) heading of the document |
| token_count | INTEGER | Number of tokens in the chunk (cl100k_base encoding) |
| qdrant_point_id | UUID | Corresponding vector ID in Qdrant |
| metadata | JSONB | Additional metadata (doc_type, source_filename) |
| created_at | TIMESTAMPTZ | Chunk creation timestamp |

### ingestion_jobs

| Column | Type | Description |
|--------|------|-------------|
| id | UUID (PK) | Unique job identifier |
| document_id | UUID (FK) | Document being ingested |
| status | ENUM | Job state: pending, processing, completed, failed |
| error_message | TEXT | Error details if job failed |
| started_at | TIMESTAMPTZ | When the worker began processing |
| completed_at | TIMESTAMPTZ | When processing finished |
| created_at | TIMESTAMPTZ | When the job was created |

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Service health check (Postgres, Qdrant, MinIO, Redis connectivity) |
| POST | `/documents/upload` | Upload a document file with doc_type classification |
| GET | `/documents` | List all documents with status and chunk counts |
| GET | `/documents/{doc_id}` | Get details for a specific document |
| GET | `/jobs/{job_id}` | Check the status of an ingestion job |
| POST | `/qa/ask` | Ask a question and get a grounded, cited answer |

### POST /documents/upload

**Request:** multipart form data
- `file`: The document file (.md or .txt)
- `doc_type`: One of product_doc, billing_policy, troubleshooting, api_doc, support_playbook

**Response:**
```json
{
  "id": "a04945cc-d4e5-46ba-a9c5-24bf6da41e68",
  "filename": "pricing_and_refund_policy.md",
  "doc_type": "billing_policy",
  "status": "uploaded",
  "job_id": "99e0f63d-d50a-4c2f-b0e7-24e965c350e0",
  "message": "Document uploaded. Ingestion job queued."
}
```

### POST /qa/ask

**Request:**
```json
{
  "question": "What is FlowDesk's refund policy?",
  "doc_type_filter": null
}
```

**Response:**
```json
{
  "answer": "FlowDesk provides refunds under these conditions...[Source: pricing_and_refund_policy.md > Refund Policy]",
  "citations": [
    {
      "document": "pricing_and_refund_policy.md",
      "section": "Refund Policy",
      "chunk_text": "FlowDesk offers refunds under the following conditions..."
    }
  ],
  "retrieved_chunks": [
    {
      "text": "FlowDesk offers refunds under...",
      "document": "pricing_and_refund_policy.md",
      "section": "Refund Policy",
      "score": 0.8676
    }
  ],
  "model": "claude-haiku-4-5-20251001",
  "tokens_used": { "input": 1685, "output": 326 }
}
```

---

## Pipeline Flows

### Document Ingestion Pipeline

This pipeline runs asynchronously in the Celery worker whenever a document is uploaded.

```
User uploads file via POST /documents/upload
          │
          ▼
┌─────────────────────────┐
│ 1. API receives file    │
│    - Validate file type │
│    - Validate file size │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 2. Store raw file       │
│    - Upload to MinIO    │
│    - Get s3_key back    │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 3. Create DB records    │
│    - Document (status:  │
│      uploaded)          │
│    - IngestionJob       │
│      (status: pending)  │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 4. Enqueue Celery task  │
│    - ingest_document    │
│      via Redis broker   │
│    - Return immediately │
│      with job_id        │
└────────────┬────────────┘
             │
     (async, in worker)
             │
             ▼
┌─────────────────────────┐
│ 5. Fetch from MinIO     │
│    - Download raw file  │
│    - Decode to text     │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 6. Parse Markdown       │
│    - Split by H1/H2     │
│      headings           │
│    - Extract section    │
│      titles and parent  │
│      headings           │
│    - Preserve structure │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 7. Chunk sections       │
│    - Target: ~500       │
│      tokens per chunk   │
│    - 10% overlap        │
│      between chunks     │
│    - Token counting via │
│      tiktoken           │
│      (cl100k_base)      │
│    - Preserve metadata  │
│      per chunk          │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 8. Generate embeddings  │
│    - FastEmbed local    │
│      model              │
│    - BAAI/bge-small-    │
│      en-v1.5            │
│    - 384 dimensions     │
│    - Runs on CPU, no    │
│      API calls          │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 9. Index into Qdrant    │
│    - Batch upsert       │
│      (64 per batch)     │
│    - Payload: doc_id,   │
│      chunk_index,       │
│      doc_type,          │
│      section_title,     │
│      parent_heading,    │
│      source_filename,   │
│      text               │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 10. Persist to Postgres │
│    - Save DocumentChunk │
│      rows               │
│    - Update Document    │
│      status to indexed  │
│    - Update Job status  │
│      to completed       │
└─────────────────────────┘
```

### RAG Question-Answering Pipeline

This pipeline runs synchronously in the API server when a user asks a question.

```
User sends question via POST /qa/ask
          │
          ▼
┌─────────────────────────┐
│ 1. Embed the query      │
│    - Same FastEmbed     │
│      model used during  │
│      ingestion          │
│    - BAAI/bge-small-    │
│      en-v1.5            │
│    - Produces 384-dim   │
│      query vector       │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 2. Search Qdrant        │
│    - Cosine similarity  │
│    - Retrieve top 20    │
│      candidates         │
│    - Optional doc_type  │
│      filter             │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 3. Score cutoff         │
│    - Drop chunks below  │
│      0.35 similarity    │
│    - Return top 6       │
│      chunks             │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 4. Assemble evidence    │
│    - Format each chunk  │
│      with source label: │
│      "Source: filename   │
│       > section"        │
│    - Number evidence    │
│      blocks             │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 5. Generate answer      │
│    - Claude Haiku 4.5   │
│    - System prompt      │
│      enforces:          │
│      * Answer ONLY from │
│        evidence         │
│      * Cite every claim │
│      * Abstain if       │
│        insufficient     │
│    - Max 1024 output    │
│      tokens             │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 6. Extract citations    │
│    - Match cited source │
│      names in answer    │
│      to retrieved       │
│      chunks             │
│    - Return structured  │
│      citation objects   │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ 7. Return response      │
│    - Grounded answer    │
│    - Citation list      │
│    - Retrieved chunks   │
│      with scores        │
│    - Model name         │
│    - Token usage        │
└─────────────────────────┘
```

---

## Grounding Strategy

The system enforces grounded answers through a multi-layered approach:

1. **System prompt constraints** -- Claude is instructed to answer ONLY from the provided evidence, cite every factual claim with `[Source: filename > section]`, and explicitly refuse to answer when evidence is insufficient.

2. **Evidence-based context** -- The prompt assembles retrieved chunks with clear source labels, making it easy for the model to attribute claims.

3. **Score-based cutoff** -- Chunks with cosine similarity below 0.35 are discarded before reaching the LLM, preventing low-quality evidence from entering the context.

4. **Empty evidence handling** -- If no chunks pass the cutoff, the system returns a canned abstention response without calling the LLM at all.

5. **Citation extraction** -- After generation, the system matches cited source names in the answer back to the original chunks, returning structured citation objects to the client.

---

## Sample Knowledge Base

Phase 1 includes 5 sample FlowDesk documents for testing, covering all document types:

| File | Doc Type | Content |
|------|----------|---------|
| `product_docs/getting_started_workspaces.md` | product_doc | Workspace creation, member invitations, project management, task assignment |
| `billing_policies/pricing_and_refund_policy.md` | billing_policy | Plan tiers (Free/Business/Enterprise), billing cycles, refund eligibility, cancellation rules |
| `troubleshooting/slack_integration_issues.md` | troubleshooting | Notification sync failures, duplicate notifications, delays, webhook token issues |
| `api_docs/api_authentication_guide.md` | api_doc | API key generation, OAuth 2.0 flow, rate limits, common auth errors |
| `support_playbooks/ticket_escalation_guidelines.md` | support_playbook | Severity levels (P1-P4), escalation criteria, routing paths, incident handling |

Documents are designed with intentional content overlap (e.g., billing mentioned in both the policy doc and the escalation playbook) to test cross-document retrieval.

---

## Running the System

### Prerequisites
- Docker and Docker Compose installed
- An Anthropic API key

### Setup
```bash
# Copy environment template and add your Anthropic API key
cp .env.example .env
# Edit .env: set ANTHROPIC_API_KEY=sk-ant-...

# Start all services
docker-compose up --build
```

### Testing the Pipeline
```bash
# 1. Health check
curl http://localhost:8000/health

# 2. Upload a document
curl -X POST http://localhost:8000/documents/upload \
  -F "file=@data/knowledge_base/billing_policies/pricing_and_refund_policy.md" \
  -F "doc_type=billing_policy"

# 3. Check job status (use the job_id from step 2)
curl http://localhost:8000/jobs/{job_id}

# 4. Ask a question
curl -X POST http://localhost:8000/qa/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "What is FlowDesk refund policy?"}'

# 5. Test abstention (out-of-scope question)
curl -X POST http://localhost:8000/qa/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "What is the weather in Tokyo?"}'
```

### Useful Dashboards
- **FastAPI docs**: http://localhost:8000/docs
- **Qdrant dashboard**: http://localhost:6333/dashboard
- **MinIO console**: http://localhost:9001 (login: minioadmin/minioadmin)

---

## Configuration Reference

All configuration is managed through environment variables in `.env`:

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | postgresql+asyncpg://... | Async Postgres connection string |
| `DATABASE_URL_SYNC` | postgresql://... | Sync Postgres connection string (for Celery worker) |
| `QDRANT_HOST` | qdrant | Qdrant server hostname |
| `QDRANT_PORT` | 6333 | Qdrant HTTP port |
| `QDRANT_COLLECTION` | flowdesk_docs | Qdrant collection name |
| `MINIO_ENDPOINT` | http://minio:9000 | MinIO API endpoint |
| `MINIO_ACCESS_KEY` | minioadmin | MinIO access key |
| `MINIO_SECRET_KEY` | minioadmin | MinIO secret key |
| `MINIO_BUCKET` | documents | MinIO bucket for document storage |
| `REDIS_URL` | redis://redis:6379/0 | Redis connection string |
| `ANTHROPIC_API_KEY` | (required) | Anthropic API key for Claude |
| `EMBEDDING_MODEL` | BAAI/bge-small-en-v1.5 | FastEmbed model name |
| `LLM_MODEL` | claude-haiku-4-5-20251001 | Claude model identifier |

---

## Verification Criteria

Phase 1 is considered complete when all of the following are verified:

1. `docker-compose up` starts all 6 long-running services cleanly
2. `GET /health` returns healthy status for all infrastructure services
3. A document can be uploaded via `POST /documents/upload` and stored in MinIO
4. The ingestion job completes successfully (status: completed) with chunks persisted in both Postgres and Qdrant
5. `POST /qa/ask` returns a grounded answer with citations pointing to the correct source document and section
6. An out-of-scope question returns an abstention response rather than a hallucinated answer
7. Token usage is tracked and returned in the response

All criteria have been verified and passed.
