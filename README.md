# Enterprise Knowledge & Support Copilot

An AI-powered **knowledge and support copilot** for **FlowDesk**, a fictional B2B SaaS product (team collaboration and workflow management). The system combines **retrieval-augmented generation (RAG)** over enterprise documents with **LangGraph ticket workflows**—classification, summarization, extraction, routing, optional retrieval and tools—plus a first **workflow automation** vertical that turns proactive operational findings into audited ticket-creation runs with approvals and step history.

---

## Why is this interesting?

- **End-to-end support platform shape in one repo** — Customer-facing help (grounded Q&A) and an internal **workspace** share the same API, data model, and vector search. You can see how retrieval policy, ticket persistence, and review UX fit together instead of a standalone chat demo.
- **Graph-based pipelines you can reason about** — Ticket and QA flows are **LangGraph** state machines with explicit nodes, not a single monolithic “call the LLM” step. Traces can land under `pipeline_runs/{run_id}/` for step-level inspection.
- **Proactive + automation layer** — Normalized **signals** (API or scheduled rollups) feed **rule-based risk**, **KB + similar-ticket evidence**, and **findings**; automation rules then create audited **runs**, optional **approvals**, and linked support tickets.
- **Honest production patterns** — Async Postgres, Qdrant collections for docs and tickets, MinIO for blobs, Redis + Celery for ingestion, optional Celery beat for scheduled proactive work.

---

## What makes this different from a normal chatbot or support dashboard?

| Typical “chatbot” | This system |
|---------------------|-------------|
| Often one prompt + history; easy to **sound** confident without sources | **RAG** with chunk retrieval; answers are tied to **citations**; **validation** can flag `handoff_required` when grounding is weak |
| Same brain for every user | **Customer-safe** retrieval for the **portal** vs richer/internal docs in the **workspace** (`customer_safe` on `POST /qa/ask`) |
| No structured handoff to process | **Ticket graph** outputs categories, fields, team/priority, escalation hints, and handoff signals stored on **Postgres** rows |

| Typical “support dashboard” | This system |
|----------------------------|-------------|
| Lists and filters tickets | Same, plus a **compiled pipeline** (classify → summarize → extract → conditional retrieval → route → validate) and optional **similar resolved tickets** from vectors |
| Reactive only | **Operations + Automations**: ingest signals, **detect** findings, evaluate automation rules, request approval when risk is high, and create linked tickets with step history |
| Static metrics | **Risk + evidence** (docs + similar tickets) attached to findings, not just counts |

In short: it is a **grounded, workflow-first copilot** with **memory** (docs + past tickets), a **proactive** detection path, and an auditable automation layer—not only a chat UI bolted onto a ticket list.

---

## What the system does

- **Grounded Q&A** — Ask questions against indexed documents; answers include **citations**. The portal uses customer-safe retrieval; the internal workspace can include support playbooks and other internal-only content.
- **Ticket pipeline** — Submitted tickets run through a **LangGraph** workflow: classify → summarize → extract → **retrieval decision** (docs / similar tickets / both / skip) → optional **tools** → **route** → **validation** → **state update**. Results persist on ticket rows in PostgreSQL.
- **Proactive operations** — Ingest **signals** (`POST /operations/signals` or scheduled ticket-volume analysis), run **detection**, compute risk, attach KB + similar-ticket **evidence**, and store **findings**.
- **Workflow automation** — A seeded rule, **Create support ticket from high-risk finding**, evaluates proactive findings, persists automation **runs** and **steps**, requests approval for very high-risk findings, and creates linked support tickets through the same proactive ticket path.
- **Support workspace (Next.js)** — Agents manage documents, review tickets and pipeline output, use **Support Copilot**, **playbooks**, **Operations**, and **Internal Q&A** against the same backend.
- **Persistence & observability** — Tickets, findings, automation rules/runs/steps/approvals, and metadata in PostgreSQL; optional **pipeline** JSON under `pipeline_runs/`. Vector search in **Qdrant** (separate collections for document chunks and ticket embeddings); object storage in **MinIO**; **Redis** for Celery.

---

## Architecture (high level)

```mermaid
flowchart TB
  subgraph clients [Clients]
    Portal[Customer portal]
    Workspace[Support workspace]
  end

  subgraph api [Backend API FastAPI]
    QA[QA RAG]
    Docs[Documents and jobs]
    Tix[Tickets pipeline]
    Ops[Operations detection]
    Auto[Automation rules and runs]
  end

  subgraph data [Data plane]
    PG[(PostgreSQL)]
    Qdrant[(Qdrant vectors)]
    MinIO[(MinIO S3)]
    Redis[(Redis)]
  end

  subgraph workers [Async]
    Celery[Celery worker]
  end

  Portal --> api
  Workspace --> api
  QA --> Qdrant
  QA --> PG
  Docs --> MinIO
  Docs --> Qdrant
  Docs --> Celery
  Celery --> Redis
  Tix --> PG
  Tix --> Qdrant
  Ops --> PG
  Ops --> Auto
  Auto --> PG
  Auto --> Tix
```

- **Single FastAPI app** registers routers (see [REST API](#rest-api)). Startup runs **Alembic** migrations and ensures **Qdrant** collections exist (`flowdesk_docs`-style name from settings, plus a **ticket** collection for similar-ticket search).
- **LangGraph** compiles the **ticket** and **QA** graphs; a small **proactive** graph records audit-style snapshots on detection runs ([`proactive_graph.py`](backend/app/workflows/proactive_graph.py)). LLM steps use **Anthropic** (Claude) through the ticket and generation services.
- **Automation** uses database-backed rules, runs, run steps, and approvals. The default support-ops rule is seeded at API startup and drives proactive finding → ticket workflows.
- **Embeddings** (e.g. BGE) and chunk storage use Qdrant; raw files go to MinIO. **Redis** backs Celery for background ingestion and scheduled tasks.

For a longer design write-up, see [`docs/enterprise_copilot_architecture_design.md`](docs/enterprise_copilot_architecture_design.md).

---

## Main workflows

### 1. Knowledge Q&A (RAG)

1. Upload with `POST /documents/upload`; the worker chunks, embeds, and indexes into the **document** Qdrant collection.
2. Call `POST /qa/ask`; the **QA graph** runs task analysis → retrieve → **response_generator** → validation → state update.
3. Portal uses `customer_safe: true`; internal Q&A can omit it for playbook-backed answers.

### 2. Support tickets (full graph)

1. `POST /tickets/process` runs the **ticket graph** and creates/updates the ticket in Postgres.
2. Staff use **Support Copilot** and **Tickets** in the workspace to review classification, routing, `handoff_*` flags, and to **close** tickets via `PATCH /tickets/{id}` when triage is done.

### 3. Partial / debug ticket steps

`POST /tickets/classify`, `/summarize`, `/extract`, `/route` invoke the same services **outside** the full graph—useful for testing or building UIs that show one step at a time.

### 4. Proactive operations

1. Send signals with `POST /operations/signals` and optional `run_detection: true`, or call `POST /operations/detect` over a time window; the **Celery beat** + worker can add scheduled **ticket volume** style signals (see `docker-compose.yml` `worker_beat`).
2. Detection groups signals, scores risk, gathers evidence, and upserts `operational_findings`.
3. The automation service evaluates the seeded finding-to-ticket rule, creates an `automation_run`, records step-level history, and either creates a ticket immediately or waits for approval when the finding is very high risk.
4. Workspace **Operations** lists findings, automation status, run timelines, approval controls, and linked tickets.

### 5. Workflow automations

The first supported automation trigger is `operational_finding.opened`. The seeded default rule is:

- **Name:** `Create support ticket from high-risk finding`
- **Conditions:** `risk_score >= 0.75`, `confidence >= 0.65`, and event type in `ticket_volume_anomaly`, `api_rate_limit_spike`, `integration_failure_cluster`, or `sync_failure_cluster`
- **Actions:** request approval when `risk_score >= 0.9`, create a support ticket, and mark the finding converted

Manual **Create ticket** from a finding also goes through the automation executor, but skips approval and records the run for auditability.

### 6. Background processing

- Ingestion and related jobs use the **Celery worker**; poll `GET /jobs/{job_id}` after upload.

---

## LangGraph structure

Workflows are **compiled graphs** (`StateGraph` → `.compile()`). Each run builds an **initial state** dict, calls `workflow.invoke(initial_state)`, then maps **final state** to JSON. **Ticket** and **QA** share [`WorkflowState`](backend/app/workflows/state.py); **proactive** uses [`ProactiveState`](backend/app/workflows/proactive_state.py). Step-level traces can be written under `pipeline_runs/{run_id}/` (see [`backend/app/config.py`](backend/app/config.py) `pipeline_runs_dir`).

### Shared state: `WorkflowState` (tickets + QA)

| Area | Keys (conceptual) |
|------|-------------------|
| Identity | `run_id`, `request_type` (`"ticket"` or `"qa"`) |
| Ticket inputs | `ticket_text`, `subject`, `customer_id` |
| QA inputs | `question`, `doc_type_filter`, `customer_safe` |
| Step outputs | `classification`, `summarization`, `extraction`, `routing` |
| Retrieval | `retrieval_query`, `retrieved_evidence`, `similar_tickets` |
| Tools | `tool_requests`, `tool_results` (optional, gated in settings) |
| Output / safety | `response`, `confidence`, `handoff_required`, `handoff_reason` |
| Ops | `tokens_used`, `error` |

### Proactive state: `ProactiveState`

Used for lightweight workflow snapshots: `run_id`, `request_type`, `stages`, `finding_ids`, and optional `handoff_*`. The **graph** is currently a single **`audit`** node; [`operational_detection.py`](backend/app/services/operational_detection.py) invokes it to persist a `WorkflowRun` **state snapshot** after detection (including a `"no_signals"` path). The heavy logic (risk, evidence, policy, ticketing) lives in **services**; the graph is the hook for a consistent “workflow run” record and future expansion.

### Ticket graph (`ticket_workflow`)

**Source:** [`backend/app/workflows/ticket_graph.py`](backend/app/workflows/ticket_graph.py)  
**API:** `POST /tickets/process` — [`backend/app/routers/tickets.py`](backend/app/routers/tickets.py)

After **task analysis**, the graph runs **classify → summarize → extract** (see [`ticket_classification`](backend/app/services/ticket_classification.py), [`ticket_summarization`](backend/app/services/ticket_summarization.py), [`ticket_extraction`](backend/app/services/ticket_extraction.py)). Then:

| Stage | Role |
|--------|------|
| **retrieval_decision** | Chooses document retrieval, similar-ticket search, both, or skip from category / urgency / risk signals. |
| **retriever** | Vector search over knowledge chunks (when needed). |
| **similar_ticket** | Embedding search over **resolved** tickets in Qdrant (when needed). **Note:** `need_both` goes **retriever → similar_ticket** in sequence. |
| **tool_decision / tool_executor** | Optional bounded tools ([`tools.py`](backend/app/workflows/tools.py)); gated by `enable_mutable_tools` and confidence (**off** by default). |
| **route** | Team, priority, escalation hints ([`ticket_routing`](backend/app/services/ticket_routing.py)). |
| **validation** | Sets `handoff_required` / `handoff_reason` for high-risk cases; does **not** block the run for human approval. |
| **state_update** | Finalizes logging with `COMPLETED`, `HANDOFF`, or `FAILED`. |

```mermaid
flowchart TB
  task_analysis --> classify
  classify --> summarize
  summarize --> extract
  extract --> retrieval_decision
  retrieval_decision -->|need_docs or need_both| retriever
  retrieval_decision -->|need_similar| similar_ticket
  retrieval_decision -->|skip| tool_decision
  retriever --> similar_ticket
  similar_ticket --> tool_decision
  tool_decision -->|has_tools| tool_executor
  tool_decision -->|no_tools| route
  tool_executor --> route
  route --> validation
  validation --> state_update
  state_update --> Done([END])
```

### QA graph (`qa_workflow`)

**Source:** [`backend/app/workflows/qa_graph.py`](backend/app/workflows/qa_graph.py)  
**API:** `POST /qa/ask` — [`backend/app/routers/qa.py`](backend/app/routers/qa.py)

Linear: **task_analysis** → **retriever** → **response_generator** → **validation** → **state_update** → END.

```mermaid
flowchart LR
  task_analysis --> retriever
  retriever --> response_generator
  response_generator --> validation
  validation --> state_update
  state_update --> QDone([END])
```

### Proactive graph (`proactive_workflow`)

**Source:** [`backend/app/workflows/proactive_graph.py`](backend/app/workflows/proactive_graph.py)  
**Usage:** Invoked from operational detection to stamp **workflow** snapshots; not a user-facing “ask” endpoint. Single node **audit** → END.

```mermaid
flowchart LR
  audit --> PDone([END])
```

### Automation workflow (business audit trail)

Automation runs are not LangGraph state machines today; they are persisted business workflow executions in PostgreSQL:

| Table | Role |
|-------|------|
| `automation_rules` | Configurable rules, currently seeded with the finding-to-ticket support-ops rule. |
| `automation_runs` | One execution attempt for a trigger, such as a proactive finding. |
| `automation_run_steps` | Ordered condition/action history with input/output/error payloads. |
| `automation_approvals` | Pending/approved/rejected human decisions for high-risk runs. |

The current MVP supports `operational_finding.opened` as the trigger. The workspace UI shows automation status on **Operations**, finding-level automation history, approval buttons, and a detailed run timeline at `/workspace/automations/runs/{run_id}`. The product demo’s `/app/automations` page is backed by the same automation rules/runs API.

---

## REST API

With Docker Compose, the API listens on **port 8000**. Use **OpenAPI** at `http://localhost:8000/docs` for request/response schemas and try-it-out calls.

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check (Postgres, Qdrant, MinIO, Redis) |
| `POST` | `/documents/upload` | Multipart file upload; MinIO + enqueue ingestion |
| `GET` | `/documents` | List documents |
| `GET` | `/documents/{doc_id}` | Document metadata |
| `POST` | `/documents/reclassify-all` | Bulk reclassify/reindex; requires `X-Documents-Reclassify-Key` when `DOCUMENTS_RECLASSIFY_API_KEY` is set |
| `POST` | `/qa/ask` | Run **QA LangGraph**; answer, citations, chunk previews, optional handoff flags |
| `GET` | `/jobs/{job_id}` | Ingestion job status |
| `GET` | `/tickets` | List tickets (optional `customer_id` query) |
| `GET` | `/tickets/{ticket_id}` | Ticket detail + pipeline fields |
| `PATCH` | `/tickets/{ticket_id}` | Close an **open** ticket (support workspace); optional `resolution_notes` |
| `POST` | `/tickets/process` | Run **ticket LangGraph**; persist ticket |
| `POST` | `/tickets/classify` | Classification only (not the full graph) |
| `POST` | `/tickets/summarize` | Summarization only |
| `POST` | `/tickets/extract` | Extraction only |
| `POST` | `/tickets/route` | Routing only |
| `POST` | `/operations/signals` | Batch ingests signals; optional `run_detection` on that batch |
| `POST` | `/operations/detect` | Detection over recent signals (e.g. last 24h) |
| `GET` | `/operations/findings` | List findings (optional `status`, `tenant_id` filter; default tenant is `demo`) |
| `GET` | `/operations/findings/{id}` | Finding detail + evidence |
| `POST` | `/operations/findings/{id}/dismiss` | Dismiss a finding |
| `POST` | `/operations/findings/{id}/create-ticket` | Manually create a support ticket from a finding through the automation executor |
| `GET` | `/automations/rules` | List automation rules for a tenant; seeds default rule if missing |
| `POST` | `/automations/rules` | Create an automation rule |
| `PATCH` | `/automations/rules/{rule_id}` | Update rule name, description, enabled state, conditions, or actions |
| `GET` | `/automations/runs` | List automation runs; optional trigger reference filters |
| `GET` | `/automations/runs/{run_id}` | Run detail with ordered steps and approvals |
| `POST` | `/automations/approvals/{approval_id}/approve` | Approve a pending automation and continue ticket creation |
| `POST` | `/automations/approvals/{approval_id}/reject` | Reject a pending automation and leave the finding open |
| `POST` | `/automations/test` | Dry-run a rule against a finding without side effects |

### Example `curl` calls

**Grounded Q&A** (`customer_safe: true` for portal-style retrieval):

```bash
curl -s -X POST http://localhost:8000/qa/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"How do I export my workspace data?","customer_safe":true}'
```

Optional JSON fields: `doc_type_filter` (string), `customer_safe` (boolean).

**Full ticket pipeline:**

```bash
curl -s -X POST http://localhost:8000/tickets/process \
  -H "Content-Type: application/json" \
  -d '{"subject":"API rate limits","body":"Our production integration started receiving HTTP 429 responses this morning.","customer_id":"acme"}'
```

**Proactive signal batch** (timezone-aware `occurred_at` ISO-8601):

```bash
curl -s -X POST http://localhost:8000/operations/signals \
  -H "Content-Type: application/json" \
  -d '{"signals":[{"event_type":"api_rate_limit_spike","occurred_at":"2026-04-20T12:00:00+00:00","payload":{"error_count":10}}],"run_detection":true}'
```

Detection now emits an automation trigger after upserting a finding. The seeded automation rule decides whether to create a ticket, skip, or wait for approval.

**List automation rules:**

```bash
curl -s http://localhost:8000/automations/rules
```

**List recent automation runs:**

```bash
curl -s http://localhost:8000/automations/runs
```

**Dry-run a rule against a finding:**

```bash
curl -s -X POST http://localhost:8000/automations/test \
  -H "Content-Type: application/json" \
  -d '{"finding_id":"00000000-0000-0000-0000-000000000000"}'
```

**Approve a high-risk automation:**

```bash
curl -s -X POST http://localhost:8000/automations/approvals/{approval_id}/approve \
  -H "Content-Type: application/json" \
  -d '{"decided_by":"demo-agent"}'
```

**Autonomy:** the default automation rule creates tickets for matching findings with `risk_score >= 0.75` and `confidence >= 0.65`. Findings with `risk_score >= 0.9` wait for approval before ticket creation. The legacy proactive policy fields are still stored on findings for context, but ticket creation is driven by the automation rule/run layer. The `worker_beat` service can run periodic proactive rollup (see `docker-compose.yml` and Celery schedule in the worker app).

---

## How to run it locally

### Prerequisites

- **Docker** and **Docker Compose** (recommended: Postgres, Qdrant, MinIO, Redis, API, workers).
- **Node.js** (LTS) and **npm** for the frontend.
- An **Anthropic API key** for LLM calls.

### 1. Environment

From the repository root:

```bash
cp .env.example .env
```

Set `ANTHROPIC_API_KEY`. The example uses Docker service hostnames (`postgres`, `qdrant`, `redis`, `minio`, …). See [`backend/app/config.py`](backend/app/config.py) for all tunables (models, collections, proactive policy, tool gates).

### 2. Start backend and dependencies

```bash
docker compose up -d --build
```

This starts:

| Service | Role |
|---------|------|
| `postgres` | Application database (port **5432**) |
| `qdrant` | Vector DB (**6333** / **6334**) |
| `minio` | S3-compatible storage (**9000** API, **9001** console) |
| `minio-init` | Creates the documents bucket |
| `redis` | Celery broker (**6379**) |
| `api` | FastAPI + Uvicorn (**8000**); migrations on startup; Qdrant collections ensured |
| `worker` | Celery worker for ingestion, proactive tasks, etc. |
| `worker_beat` | Celery beat for scheduled jobs (e.g. hourly proactive rollup) |

- **API / docs:** `http://localhost:8000` and `http://localhost:8000/docs`
- **Pipeline JSON** (if enabled) is mounted from `./pipeline_runs` into the API container
- **Automation state** lives in Postgres tables created by Alembic revision `006_automation_workflow_tables`; the API seeds the default rule during startup.

Use `docker compose up --build` (without `-d`) if you want logs in the foreground.

### 3. Frontend

```bash
cd frontend
npm install
```

Optional `frontend/.env.local` if the API is not on the default host:

```bash
# Defaults to http://localhost:8000
NEXT_PUBLIC_API_URL=http://localhost:8000
```

```bash
npm run dev
```

Open the app (typically `http://localhost:3000`). **Workspace** routes (e.g. `/workspace`) and **portal** routes (e.g. `/portal`) live under the Next.js App Router.

### 4. Run API without Docker (optional)

You can keep **only** infra in Compose and run the API in a venv:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Point `DATABASE_URL`, `QDRANT_HOST`, `REDIS_URL`, `MINIO_*` in `.env` to **127.0.0.1** and the published ports from Compose. Then:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Tests (backend)

From `backend/` with the venv active:

```bash
pytest
```

Examples:

```bash
pytest tests/test_tickets_read.py -q
pytest tests/test_operations_api.py -q
pytest tests/test_automation_service.py -q
```

---

## Tech stack

| Layer | Technology |
|--------|------------|
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn-style UI |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic Settings |
| **Workflows** | LangGraph |
| **LLM** | Anthropic API (Claude); model IDs in settings |
| **Embeddings** | Sentence-transformers / fastembed via Qdrant tooling |
| **Database** | PostgreSQL (SQLAlchemy 2 async, Alembic) |
| **Vector store** | Qdrant (documents + tickets) |
| **Object storage** | MinIO (S3 API) |
| **Queue** | Redis + Celery |
| **Containers** | Docker Compose |

---

## Repository layout

| Path | Purpose |
|------|---------|
| [`backend/`](backend/) | FastAPI app, workflows, services, Alembic migrations |
| [`frontend/`](frontend/) | Next.js UI (workspace + portal) |
| [`data/knowledge_base/`](data/knowledge_base/) | Sample knowledge files for ingestion |
| [`docs/`](docs/) | Architecture and phase documentation |
| [`docker-compose.yml`](docker-compose.yml) | Full local stack |
| [`.env.example`](.env.example) | Environment template for Compose |

---

## Additional documentation

- [`docs/enterprise_copilot_architecture_design.md`](docs/enterprise_copilot_architecture_design.md) — Design goals and stack  
- [`docs/Implementation.md`](docs/Implementation.md) — Problem framing and FlowDesk domain  
- [`docs/Phase_2_Documentation.md`](docs/Phase_2_Documentation.md) — Ticket pipeline details  
- [`data/knowledge_base/README.md`](data/knowledge_base/README.md) — Bundled knowledge-base notes  

---

## License

This repository is a learning / demonstration project; add a license file if you intend to distribute or reuse it publicly.
