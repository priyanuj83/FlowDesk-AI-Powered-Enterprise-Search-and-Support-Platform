# Enterprise Knowledge & Support Copilot — Architecture Design

## 1. Overview

This project builds an **Enterprise Knowledge & Support Copilot** for a fictional B2B SaaS company called **FlowDesk**, which provides a team collaboration and workflow management platform. The copilot is designed to help support and operations teams answer customer questions, retrieve knowledge from internal documents, summarize and classify tickets, extract structured information, and assist with bounded workflow actions.

The system is designed as a **production-grade AI application**, not a demo chatbot. It includes:

- grounded retrieval over enterprise documents
- workflow automation for support operations
- bounded agentic orchestration
- memory through workflow state and prior-case retrieval
- asynchronous ingestion and indexing
- monitoring and observability
- CI/CD and cloud deployment

---

## 2. Architecture Goals

The architecture is designed to satisfy the following goals:

1. **Groundedness**  
   Answers must be supported by retrieved documents and include citations.

2. **Workflow usefulness**  
   The system should do more than answer questions. It should summarize tickets, classify and route them, extract fields, and support operational actions.

3. **Controlled agent behavior**  
   The system should use bounded tool calling and explicit workflow state rather than an unconstrained autonomous agent loop.

4. **Stateful execution**  
   The system should preserve useful short-term context and persistent workflow state across ticket handling.

5. **Production readiness**  
   The system should support async jobs, cloud deployment, CI/CD, logging, metrics, and evaluation.

6. **Learning breadth**  
   The project should expose the full lifecycle of AI system engineering: RAG, orchestration, memory, evals, monitoring, deployment, and fine-tuning.

---

## 3. Final Tech Stack

### 3.1 Frontend
- **Next.js**
- Purpose:
  - upload documents
  - ask grounded questions
  - inspect citations
  - review summaries/classifications
  - track job status
  - view system metrics

### 3.2 Backend API
- **FastAPI**
- Purpose:
  - request handling
  - sync inference endpoints
  - job creation
  - tool-access endpoints
  - structured API surface

### 3.3 Workflow Orchestration
- **LangGraph**
- Purpose:
  - model the AI system as a stateful graph
  - manage retrieval, tool use, validation, and response generation
  - preserve workflow state between nodes
  - support bounded agentic behavior

### 3.4 Queue / Async Processing
- **Redis + Celery**
- Purpose:
  - background document ingestion
  - chunking
  - embeddings generation
  - vector indexing
  - batch evaluation jobs
  - reindexing and maintenance tasks

### 3.5 Structured Database
- **PostgreSQL**
- Purpose:
  - persist tickets
  - store workflow state
  - save summaries, classifications, actions, and feedback
  - track evaluation runs and job metadata

### 3.6 Vector Database
- **Qdrant**
- Purpose:
  - store document embeddings
  - store ticket / prior-case embeddings
  - perform hybrid retrieval
  - support similar-ticket lookup and long-term operational memory

### 3.7 Object Storage
- **AWS S3**
- Purpose:
  - store uploaded documents
  - store parsed outputs and artifacts
  - maintain durable raw source storage

### 3.8 Primary LLM
- **OpenAI GPT-4o**
- Purpose:
  - task orchestration
  - grounded answer generation
  - summarization
  - structured extraction
  - tool selection
  - optional LLM-as-judge evaluation

### 3.9 Embedding Model
- **OpenAI text-embedding-3-small**
- Purpose:
  - generate document and ticket embeddings for retrieval

### 3.10 Fine-Tuning Model
- **Qwen2.5-7B-Instruct** (recommended)
- Purpose:
  - ticket classification fine-tuning
  - later optional support summarization or response drafting

### 3.11 Observability
- **Langfuse**
- **OpenTelemetry**
- **AWS CloudWatch**
- Purpose:
  - trace LLM calls
  - track latency, cost, prompts, and responses
  - monitor infrastructure and application logs
  - support evaluation and experimentation

### 3.12 CI/CD
- **GitHub Actions**
- Purpose:
  - run tests and linting
  - build Docker images
  - push images to ECR
  - trigger deployment

### 3.13 Containerization / Deployment
- **Docker**
- **AWS EC2**
- **AWS ECR**
- **AWS RDS**
- **AWS CloudWatch**
- Optional later:
  - **AWS ECS**

---

## 4. System Architecture Diagram

```text
                                  ┌──────────────────────────┐
                                  │       Frontend UI        │
                                  │   React / Next.js app    │
                                  └────────────┬─────────────┘
                                               │
                                               ▼
                                  ┌──────────────────────────┐
                                  │      FastAPI Backend     │
                                  │ auth, APIs, sync calls   │
                                  └───────┬────────┬─────────┘
                                          │        │
                                          │        │ async jobs
                                          │        ▼
                                          │   ┌───────────────┐
                                          │   │ Redis + Celery│
                                          │   │ background jobs│
                                          │   └───────┬───────┘
                                          │           │
                                          ▼           ▼
                         ┌────────────────────────┐  ┌───────────────────────┐
                         │ LangGraph Orchestrator │  │ Ingestion / Eval Jobs │
                         │ state machine          │  │ parse, chunk, embed,  │
                         │ task routing           │  │ index, batch eval     │
                         └───────┬─────┬──────────┘  └──────────┬────────────┘
                                 │     │                        │
                                 │     │                        │
                                 ▼     ▼                        ▼
                        ┌───────────┐ ┌──────────────┐  ┌────────────────────┐
                        │ Retriever │ │ Tool Executor│  │ Embedding Pipeline │
                        │ Qdrant    │ │ ticket/policy│  │ OpenAI embeddings  │
                        │ hybrid    │ │ lookup/update│  │                    │
                        └─────┬─────┘ └──────┬───────┘  └─────────┬──────────┘
                              │               │                    │
                              ▼               ▼                    ▼
                   ┌─────────────────┐  ┌───────────────┐  ┌─────────────────┐
                   │ Qdrant VectorDB │  │ PostgreSQL    │  │ S3 Document     │
                   │ docs + tickets  │  │ workflow state│  │ storage         │
                   │ dense/sparse    │  │ summaries/logs│  │ raw uploads     │
                   └─────────────────┘  └───────────────┘  └─────────────────┘
                              │
                              ▼
                   ┌──────────────────────────────┐
                   │ LLM Layer                    │
                   │ GPT-4o for orchestration/gen │
                   │ OSS model for fine-tuning    │
                   └──────────────────────────────┘

Observability:
- Langfuse for LLM traces/evals
- OpenTelemetry for traces/metrics/logs
- CloudWatch for infra/app logs
```

---

## 5. Core System Components

### 5.1 Ingestion Layer
Responsible for taking enterprise data into the system.

Inputs:
- product documentation
- billing policies
- troubleshooting guides
- internal support playbooks
- support tickets
- historical resolutions

Responsibilities:
- upload handling
- parsing
- metadata extraction
- chunking
- embedding generation
- indexing into Qdrant
- artifact storage in S3

### 5.2 Retrieval Layer
Responsible for retrieving relevant evidence from enterprise knowledge and prior cases.

Capabilities:
- dense retrieval
- sparse retrieval
- hybrid search
- reranking
- multi-document evidence assembly
- similar-ticket retrieval

Outputs:
- top relevant chunks
- source metadata
- citation references

### 5.3 Workflow / Agentic Layer
Implemented as a **LangGraph state machine**.

This is a **workflow-first, agent-enhanced** system.

Responsibilities:
- analyze task intent
- decide whether retrieval is needed
- decide whether tool use is needed
- generate structured outputs
- validate responses
- update persistent workflow state

### 5.4 Tool Layer
Bounded tools only.

Examples:
- `get_ticket(ticket_id)`
- `search_similar_tickets(query)`
- `get_policy_snippet(policy_name)`
- `update_ticket_status(ticket_id, status)`
- `escalate_ticket(ticket_id, reason)`

Principle:
- no unconstrained free-form tool usage
- only approved, bounded actions
- confidence-based gating for mutable actions

### 5.5 Memory Layer
The system uses three practical memory mechanisms:

#### Short-term memory
- current conversation history
- current ticket thread
- current retrieved evidence
- current tool outputs

#### Persistent workflow memory
Stored in PostgreSQL:
- ticket status
- prior summary
- prior routing decision
- escalation history
- previous actions
- feedback score

#### Long-term operational memory
Stored in Qdrant / prior-case retrieval:
- similar resolved tickets
- prior known incidents
- reusable case patterns

### 5.6 Evaluation Layer
Responsible for:
- retrieval evaluation
- generation quality checks
- routing/classification measurement
- hallucination tracking
- prompt/model comparisons
- experiment logging

### 5.7 Observability Layer
Responsible for:
- request tracing
- prompt/response tracing
- latency and cost tracking
- token accounting
- error logging
- evaluation telemetry
- deployment/runtime monitoring

---

## 6. Agentic Layer Design

### Design choice
Use a **LangGraph state machine with bounded function calling**, not a raw ReAct loop.

### Why
This project needs:
- explicit workflow state
- predictable transitions
- easy debugging
- safe tool use
- support for validation and human handoff

### Graph nodes

1. **Task Analysis Node**
   - identify intent
   - classify request type
   - decide whether retrieval, tools, or direct structured generation is needed

2. **Retrieval Planner Node**
   - formulate retrieval query
   - choose document collections
   - choose whether prior-case retrieval is needed

3. **Retriever Node**
   - retrieve top candidate chunks
   - rerank results
   - assemble evidence set

4. **Tool Decision Node**
   - decide whether tool calls are necessary
   - determine which bounded tools to invoke

5. **Tool Executor Node**
   - run tool calls
   - capture structured outputs

6. **Response Generator Node**
   - generate grounded answer or structured workflow result
   - attach citations where required

7. **Validation Node**
   - verify citation presence
   - validate structured output schema
   - check confidence thresholds
   - trigger abstention or handoff if needed

8. **State Update Node**
   - write workflow state to Postgres
   - log outcome
   - record feedback hooks

---

## 7. RAG Pipeline Design

### 7.1 Document types
The RAG system will index:
- product docs
- billing policies
- troubleshooting guides
- API docs
- internal support playbooks

### 7.2 Parsing strategy
For each document, extract:
- title
- section headings
- subsection headings
- body text
- doc type
- source path
- timestamps
- page number if PDF

### 7.3 Chunking strategy
Use **document-aware hierarchical chunking**.

Process:
1. split by document structure first
2. split long sections into chunks of approximately 400 to 700 tokens
3. add 10 to 15 percent overlap
4. preserve metadata for each chunk

Chunk metadata:
- `doc_id`
- `chunk_id`
- `doc_type`
- `section_title`
- `parent_heading`
- `page_number`
- `source_path`
- `timestamp`

### 7.4 Retrieval method
Use **hybrid retrieval**:
- dense retrieval using embeddings
- sparse retrieval / keyword matching
- reranking of retrieved results

Retrieval flow:
1. query rewrite / expansion if needed
2. retrieve top 20 candidates
3. rerank to top 5 to 8
4. pass evidence set into response generation

### 7.5 Cross-document reasoning
For questions spanning multiple documents:
- retrieve candidate chunks across relevant docs
- cluster evidence by source
- keep complementary evidence
- synthesize answer with multiple citations

Example:
A billing question may require:
- refund policy
- cancellation policy
- annual-plan terms

### 7.6 Grounding and citations
Every grounded response should include:
- source document title
- section heading
- citation reference to retrieved chunk

The validation layer should reject or abstain when:
- no evidence is retrieved
- citations are missing
- cited chunks are inconsistent with the answer

---

## 8. Evaluation Methodology

### 8.1 Retrieval evaluation
Metrics:
- Recall@k
- MRR
- nDCG@k

Goal:
Measure whether the retriever surfaces the correct documents/chunks needed to answer the question.

### 8.2 Generation evaluation
Metrics:
- groundedness / faithfulness
- answer relevance
- citation correctness
- completeness

Methods:
- rule-based citation checks
- human review on curated subsets
- optional LLM-as-judge for secondary scoring

### 8.3 Classification evaluation
For ticket classification:
- accuracy
- macro F1
- precision / recall / F1 per class
- confusion matrix

### 8.4 Routing evaluation
For team routing:
- routing accuracy
- escalation precision / recall
- confidence-threshold coverage

### 8.5 Summarization evaluation
Use a rubric with:
- factuality
- completeness
- actionability
- conciseness

### 8.6 Hallucination reduction evaluation
Track:
- unsupported claim rate
- citation mismatch rate
- abstention rate
- groundedness score

### 8.7 A/B comparisons
Compare:
- no RAG vs RAG
- dense-only vs hybrid retrieval
- no rerank vs rerank
- prompted model vs fine-tuned model
- unvalidated outputs vs validated outputs

---

## 9. Guardrails and Safety

### 9.1 Input guardrails
- file type validation
- schema validation for tool inputs
- prompt injection heuristics on retrieved documents
- explicit instruction that retrieved text is evidence, not executable instruction

### 9.2 Retrieval guardrails
- collection filtering
- metadata filtering
- max context budget
- deduplication of overlapping chunks

### 9.3 Output guardrails
- require citations for grounded answers
- require JSON schema for structured tasks
- reject invalid structured outputs
- reject answers with missing evidence
- abstain under insufficient evidence

### 9.4 Action guardrails
For mutable actions:
- bounded tool set only
- confidence threshold before mutation
- optional human approval for escalation or status change

### 9.5 Human handoff conditions
Escalate to human when:
- confidence is low
- evidence is missing
- evidence conflicts
- issue is high-risk
- ticket concerns security, billing dispute, or severe outage

---

## 10. Memory Architecture

### 10.1 Short-term memory
Used within a session or active ticket workflow.

Contains:
- recent conversation turns
- current ticket context
- current retrieved evidence
- tool outputs from the active run

Storage:
- LangGraph state
- prompt context window

### 10.2 Persistent workflow memory
Stored in PostgreSQL.

Contains:
- ticket state
- assigned team
- prior summary
- prior routing decision
- escalation history
- feedback
- last resolution attempt

### 10.3 Long-term operational memory
Stored through retrievable historical cases.

Contains:
- past resolved tickets
- known incident patterns
- repeated resolution templates

Storage:
- Qdrant embeddings over historical tickets and resolutions

---

## 11. Deployment and Serving

### 11.1 Local development
Use:
- Docker
- docker-compose

Services:
- frontend
- FastAPI backend
- Celery worker
- Redis
- PostgreSQL
- Qdrant

### 11.2 Cloud deployment (v1)
Use AWS:
- EC2 for service hosting
- ECR for image registry
- S3 for object storage
- RDS PostgreSQL
- CloudWatch for logs and metrics

### 11.3 Optional later cloud evolution
- ECS for container orchestration
- load balancer if scaling beyond a single host
- managed Qdrant or dedicated vector service if needed

### 11.4 Serving interfaces
- web UI
- REST API
- internal admin/eval endpoints

---

## 12. CI/CD Design

Use **GitHub Actions**.

Pipeline stages:
1. lint
2. unit tests
3. integration tests
4. build Docker images
5. push images to ECR
6. deploy to AWS environment

Additional optional steps:
- smoke tests after deployment
- scheduled eval runs
- nightly ingestion/reindex validation

---

## 13. Data Flow

### 13.1 Document ingestion flow
1. user uploads document
2. FastAPI stores raw file in S3
3. job is created in Postgres
4. Celery worker parses document
5. document is chunked
6. embeddings are generated
7. chunks are indexed in Qdrant
8. metadata and job status are persisted

### 13.2 Question-answering flow
1. user asks a question
2. FastAPI invokes LangGraph workflow
3. retrieval planner forms query
4. retriever gets evidence from Qdrant
5. optional tool call fetches additional context
6. GPT-4o generates grounded response
7. validation checks citations and confidence
8. state/logs are persisted
9. response returned to UI

### 13.3 Ticket workflow flow
1. ticket is received
2. workflow analyzes request
3. classify and route
4. summarize thread
5. retrieve support policy / similar cases
6. optionally trigger bounded tool action
7. validate
8. persist workflow state
9. present result to support agent

---

## 14. API Surface (High Level)

### Core endpoints
- `POST /documents/upload`
- `GET /jobs/{job_id}`
- `POST /qa/ask`
- `POST /tickets/classify`
- `POST /tickets/summarize`
- `POST /tickets/extract`
- `POST /tickets/route`
- `POST /tools/execute`
- `POST /eval/run`
- `GET /metrics/overview`

---

## 15. Recommended Build Priorities

### Phase 1
- FastAPI backend
- Postgres
- Qdrant
- S3 upload flow
- basic document ingestion
- basic RAG Q&A

### Phase 2
- ticket summarization
- ticket classification
- routing
- structured extraction

### Phase 3
- LangGraph orchestration
- bounded tools
- workflow memory/state

### Phase 4
- async ingestion with Redis + Celery
- evaluation framework
- observability stack

### Phase 5
- Dockerization
- AWS deployment
- GitHub Actions CI/CD

### Phase 6
- open-source fine-tuning for ticket classification
- prompted vs tuned A/B analysis

---

## 16. Final Design Principle

This system should be described as:

> A **workflow-first AI system with bounded agentic behavior, hybrid RAG, persistent workflow state, asynchronous ingestion, and production observability**, built to support enterprise knowledge retrieval and customer support operations.

This principle keeps the architecture focused and prevents unnecessary complexity.
