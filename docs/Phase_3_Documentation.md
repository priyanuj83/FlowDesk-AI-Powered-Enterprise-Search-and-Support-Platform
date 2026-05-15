# Phase 3: LangGraph Orchestration, Bounded Tools, and Workflow Memory

## Overview

Phase 3 adds **workflow orchestration** on top of Phase 1 (RAG / Q&A) and Phase 2 (ticket LLM steps). The system uses **LangGraph** state machines to run:

- **Ticket processing** (`POST /tickets/process`) — classification, summarization, extraction, optional document and similar-ticket retrieval, optional bounded tools, routing, validation, and disk logging.
- **Question answering** (`POST /qa/ask`) — retrieval, grounded answer generation, validation, and disk logging.

Phase 2’s **individual** ticket endpoints (`/tickets/classify`, `/summarize`, `/extract`, `/route`) remain **unchanged** for debugging; they still call the same service functions directly with a single-step `PipelineLogger`.

The domain remains **FlowDesk**. Phase 3 does **not** replace the Anthropic-backed ticket services or the RAG stack; it **composes** them inside graph nodes.

---

## Relationship to Phase 1 and Phase 2

| Phase | Role in Phase 3 |
|-------|------------------|
| **Phase 1** | Document upload, Celery ingestion, Qdrant `flowdesk_docs`, `retrieve_chunks`, `generate_grounded_answer` — used inside graph nodes for QA and for ticket retrieval when enabled. |
| **Phase 2** | `classify_ticket`, `summarize_ticket`, `extract_ticket_fields`, `route_ticket`, `Ticket` model, ticket schemas — reused as-is from [`backend/app/services/`](../backend/app/services/). |

**Schema management:** Database DDL is applied with **Alembic** at API startup ([`run_alembic_upgrade()`](../backend/app/db_migrations.py)); SQLAlchemy `metadata.create_all` is **not** used for application schema (avoids conflicting with migrations).

---

## Dependencies and runtime

- **`langgraph>=1.1.0`** ([`requirements.txt`](../backend/requirements.txt)) — requires **Python ≥ 3.10**. Local development should use Python 3.10+ or run via **Docker** (API image uses **Python 3.11**).
- **`pytest` / `pytest-asyncio`** — tests under [`backend/tests/`](../backend/tests/).

---

## Architecture

### Ticket workflow graph

Compiled graph: [`ticket_workflow`](../backend/app/workflows/ticket_graph.py) (`StateGraph`).

```mermaid
flowchart LR
    start([START]) --> taskAnalysis[task_analysis]
    taskAnalysis --> classify[classify]
    classify --> summarize[summarize]
    summarize --> extract[extract]
    extract --> retrievalDecision[retrieval_decision]
    retrievalDecision -->|"need_docs_or_both"| retriever[retriever]
    retrievalDecision -->|"need_similar"| similarTicket[similar_ticket]
    retrievalDecision -->|"skip"| toolDecision[tool_decision]
    retriever --> similarTicket
    similarTicket --> toolDecision
    toolDecision -->|"has_tools"| toolExecutor[tool_executor]
    toolDecision -->|"no_tools"| route[route]
    toolExecutor --> route
    route --> validation[validation]
    validation --> stateUpdate[state_update]
    stateUpdate --> endNode([END])
```

### QA workflow graph

Compiled graph: [`qa_workflow`](../backend/app/workflows/qa_graph.py).

```mermaid
flowchart LR
    start([START]) --> taskAnalysis[task_analysis]
    taskAnalysis --> retriever[retriever]
    retriever --> responseGen[response_generator]
    responseGen --> validation[validation]
    validation --> stateUpdate[state_update]
    stateUpdate --> endNode([END])
```

### Module layout

| Area | Location | Responsibility |
|------|----------|----------------|
| Shared state | [`workflows/state.py`](../backend/app/workflows/state.py) | `WorkflowState` `TypedDict` (run inputs, step outputs, retrieval, tools, handoff flags, tokens). |
| Nodes | [`workflows/nodes.py`](../backend/app/workflows/nodes.py) | Graph node functions calling Phase 1/2 services, retrieval, validation, `PipelineLogger` steps. |
| Tools | [`workflows/tools.py`](../backend/app/workflows/tools.py) | Registry + `execute_tool` with mutability, confidence gating, high-risk shortcuts. |
| Ticket memory | [`services/ticket_memory.py`](../backend/app/services/ticket_memory.py) | Embed/search **`flowdesk_tickets`** Qdrant collection. |
| Migrations at startup | [`db_migrations.py`](../backend/app/db_migrations.py) | `alembic upgrade head` via programmatic config. |
| Alembic | [`backend/alembic/`](../backend/alembic/) | Sync engine in [`env.py`](../backend/alembic/env.py) using `DATABASE_URL_SYNC`. |

**Legacy orchestration:** [`services/ticket_pipeline.py`](../backend/app/services/ticket_pipeline.py) (sequential four-step function) is **not** used by `POST /tickets/process` anymore; it remains in the tree for reference or reuse.

---

## Ticket pipeline (`POST /tickets/process`)

The router ([`routers/tickets.py`](../backend/app/routers/tickets.py)) creates a `Ticket` row (`processing`), invokes `ticket_workflow.invoke(initial_state)`, maps results back to the row (`completed` on success), and returns `TicketProcessResponse`.

### Graph behavior (summary)

1. **task_analysis** — Sets `request_type`, initializes lists and `PipelineLogger`, calls `log_graph_start("{request_type}_workflow")`.
2. **classify / summarize / extract** — Same Phase 2 services and prompts; each logs via `PipelineLogger.log_step`.
3. **retrieval_decision** — Rule-based branch: document retrieval for categories such as `technical_issue`, `integration_api`, `workflow_automation`, `incident_outage`; similar-ticket search for high urgency or non-empty `risk_indicators`; combinations map to `need_docs`, `need_similar`, `need_both`, or `skip`.
4. **retriever** — `retrieve_chunks` against **`flowdesk_docs`** (optional `doc_type_filter` from state; ticket flow does not set it today).
5. **similar_ticket** — `search_similar_tickets` against **`flowdesk_tickets`** ([`ticket_memory.py`](../backend/app/services/ticket_memory.py)).
6. **tool_decision / tool_executor** — If `enable_mutable_tools` is true, may queue tools (e.g. escalation); executor calls `execute_tool`. With default **`ENABLE_MUTABLE_TOOLS=false`**, path is usually `no_tools` → **route**.
7. **route** — `route_ticket` with full context.
8. **validation** — Ticket rules: high-risk `(category, urgency)` pairs set `handoff_required`; if `routing.escalation_needed` and not already handed off, sets handoff with reason `"Escalation needed per routing"`.
9. **state_update** — `log_graph_end` with status **COMPLETED** or **HANDOFF** (or **FAILED** if `error` set). **Does not** write `workflow_runs` / `ticket_actions` rows automatically; those tables exist for schema and future or tool-driven use.

### Response fields (beyond Phase 2)

| Field | Meaning |
|-------|---------|
| `status` | `"completed"` or `"handoff"` (API string; ticket row remains `completed` on success unless an error path sets `failed`). |
| `handoff_required` | Boolean from validation. |
| `handoff_reason` | Optional string when handoff is required. |

### Pipeline logs (ticket runs)

Under `pipeline_runs/{run_id}/` you will see additional steps (e.g. **retrieval**, **similar_ticket_lookup**, **validation**) with filenames driven by internal step counters. **`run_summary.txt`** may show **Total Duration: 0ms** due to how the logger aggregates steps in graph mode; per-step JSON files contain accurate **`duration_ms`**.

---

## QA pipeline (`POST /qa/ask`)

The router ([`routers/qa.py`](../backend/app/routers/qa.py)) builds state with `request_type: "qa"` and invokes `qa_workflow.invoke`.

1. **task_analysis** — Same initializer as tickets.
2. **retriever** — Query from `question`; optional `doc_type_filter` from request body.
3. **response_generator** — `generate_grounded_answer`; logs **`answer`**, **`citations`**, and **`answer_length`** in step output.
4. **validation** — If `request_type == "qa"`: if there are **no citations** and the answer does **not** contain `"don't have enough information"` (case-insensitive), sets **`handoff_required`** with reason about missing citations/abstention.
5. **state_update** — Graph end + summary.

### Response fields

[`QAResponse`](../backend/app/schemas/qa.py) includes `handoff_required` and `handoff_reason`. **`run_id` is not returned** in the JSON body; correlate with the newest directory under `pipeline_runs/` or API logs.

**RAG prerequisite:** Chunks must exist in Qdrant from **`POST /documents/upload`** + completed ingestion. Files under `data/knowledge_base/` are **not** indexed until uploaded.

---

## Bounded tools ([`workflows/tools.py`](../backend/app/workflows/tools.py))

| Tool | Mutable | Notes |
|------|---------|--------|
| `get_ticket` | No | Loads `Ticket` by UUID via sync SQLAlchemy. |
| `search_similar_tickets` | No | Wraps `ticket_memory.search_similar_tickets`. |
| `get_policy_snippet` | No | `retrieve_chunks` with `support_playbook`, then `billing_policy`. |
| `update_ticket_status` | Yes | Gated by `enable_mutable_tools`, `tool_confidence_threshold`, and high-risk `(category, urgency)`. |
| `escalate_ticket` | Yes | Same gating; `requires_approval` flag on definition. |

**Environment:**

- `ENABLE_MUTABLE_TOOLS` (default **false**) — must be **true** to execute mutable tools.
- `TOOL_CONFIDENCE_THRESHOLD` (default **0.8**) — aggregate workflow `confidence` must meet threshold for mutations.

---

## Database (Alembic)

Revisions under [`backend/alembic/versions/`](../backend/alembic/versions/):

- **`000_initial_schema.py`** — Baseline tables for Phase 1–2 (`documents`, `document_chunks`, `ingestion_jobs`, `tickets` without Phase 3-only columns). **No-op** if `documents` already exists (legacy installs).
- **`001_phase3_workflow_tables.py`** — **Idempotent** where needed: adds `tickets.resolution_notes`, `tickets.feedback_score`; creates **`workflow_runs`**, **`ticket_actions`** if missing.

Models: [`WorkflowRun`](../backend/app/models/workflow_run.py), [`TicketAction`](../backend/app/models/ticket_action.py), extended [`Ticket`](../backend/app/models/ticket.py).

---

## Qdrant

| Collection | Purpose |
|------------|---------|
| `flowdesk_docs` | Document chunks (Phase 1); retrieval for QA and ticket **retriever** node. |
| `flowdesk_tickets` | Ticket vector memory (384-dim, same embedding model); created at API lifespan if missing. |

Configurable via `QDRANT_COLLECTION` and `QDRANT_TICKET_COLLECTION` ([`config.py`](../backend/app/config.py)).

Indexing resolved tickets into `flowdesk_tickets` is implemented in **`ticket_memory.index_resolved_ticket`**; **automatic** indexing on every `/tickets/process` completion is a separate integration step if you want all completed tickets embedded.

---

## Docker Compose notes

- **API** runs migrations on startup; **`worker`** declares `depends_on: api` with **`condition: service_started`** so the API process (and thus migrations) starts before the worker consumes jobs.
- **Volume mounts** on **api** for live code: `backend/app`, `backend/alembic`, `backend/alembic.ini`, `pipeline_runs`.

---

## Configuration reference (Phase 3)

| Variable / setting | Purpose |
|--------------------|---------|
| `QDRANT_TICKET_COLLECTION` | Ticket memory collection name (default `flowdesk_tickets`). |
| `TOOL_CONFIDENCE_THRESHOLD` | Minimum `confidence` for mutable tools. |
| `ENABLE_MUTABLE_TOOLS` | Feature flag for mutable tool execution. |
| `DATABASE_URL_SYNC` | Used by Alembic `env.py` (sync `postgresql://...`). |

Existing Phase 1–2 variables (`ANTHROPIC_API_KEY`, `LLM_MODEL`, `PIPELINE_RUNS_DIR`, Qdrant host/port, etc.) still apply.

---

## Manual migration (optional)

If you prefer not to rely on startup migrations:

```bash
docker compose exec api bash -lc 'cd /app && PYTHONPATH=/app python -m alembic upgrade head'
```

---

## Tests

Under [`backend/tests/`](../backend/tests/): workflow state, ticket graph, QA graph, tools (gating), ticket memory (mocked Qdrant). Run from `backend/` with a suitable Python version and dependencies installed:

```bash
cd backend && python -m pytest tests/ -q
```

---

## Verification checklist

Phase 3 is considered working when:

1. **`POST /tickets/process`** returns structured classification → routing data; **`pipeline_runs/{run_id}/`** contains graph steps including validation; **`handoff_required`** behaves as expected when routing requests escalation or high-risk rules fire.
2. **`POST /qa/ask`** returns answers consistent with Qdrant content; with **`doc_type_filter`** aligned to ingested docs, retrieval targets the right corpus; validation allows abstention when the model uses the standard “don’t have enough information” wording.
3. **API startup** applies Alembic without duplicate-table errors from mixed `create_all` + migrations (no `create_all` on app schema).
4. **Qdrant** exposes both document and ticket collections after API start (ticket collection may be empty until tickets are indexed).

---

## Next steps (Phase 4 and beyond)

Per the architecture design document, later phases typically include **async ingestion hardening**, **evaluation**, **observability**, **CI/CD**, and optional **fine-tuning** — outside the scope of this Phase 3 delivery.

Optional hardening for this codebase:

- Persist **`WorkflowRun`** (and **`TicketAction`**) rows on each graph completion and on tool calls.
- Call **`index_resolved_ticket`** when a ticket is completed (or via a background job).
- Return **`run_id`** from **`POST /qa/ask`** for easier log correlation.
- Fix **`PipelineLogger`** summary total duration and consistent step numbering for QA vs ticket graphs.
- `GET /tickets` and `GET /tickets/{id}` for inspection.

---

## Related documents

- [Phase 1 Documentation](Phase_1_Documentation.md) — ingestion, RAG, `/qa/ask` prerequisites.
- [Phase 2 Documentation](Phase_2_Documentation.md) — ticket taxonomy, single-step endpoints, `Ticket` columns (see Phase 3 for `/process` orchestration and new columns).
- [Enterprise copilot architecture design](enterprise_copilot_architecture_design.md) — target architecture and later phases.
