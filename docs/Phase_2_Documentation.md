# Phase 2: Support Workflow Tasks

## Overview

Phase 2 adds **support ticket workflow automation** on top of the Phase 1 stack. The system accepts raw ticket text (and optional subject and customer identifier), runs four Claude-powered steps—**classification**, **summarization**, **structured extraction**, and **routing**—and can execute them either **individually** or as a **single pipeline**.

Results from earlier steps are passed into later steps so summarization sees the predicted category, extraction sees category and summary, and routing sees category, urgency, and extracted fields. Every call is assigned a **`run_id`**; structured logs are written under **`pipeline_runs/{run_id}/`** for debugging and audit.

The domain remains **FlowDesk**, the fictional B2B SaaS collaboration and workflow product. Ticket categories and routing behavior align with the taxonomy described in the project’s implementation and architecture documents.

---

## Relationship to Phase 1

Phase 1 provides document ingestion, vector search, and grounded Q&A (`POST /qa/ask`). Phase 2 does **not** replace that flow; it adds parallel **ticket** APIs under `/tickets`. Both phases share:

- **FastAPI** API process
- **PostgreSQL** for persistence
- **Anthropic Claude** (configured via `LLM_MODEL`, e.g. Haiku 4.5) for generation

Phase 2 does **not** use Qdrant or RAG for these endpoints; each step is a direct LLM call with a structured JSON-oriented prompt.

---

## Architecture

```mermaid
flowchart LR
    Client[Client] --> API[FastAPI /tickets]
    API --> Classify[ticket_classification]
    API --> Summarize[ticket_summarization]
    API --> Extract[ticket_extraction]
    API --> Route[ticket_routing]
    API --> Pipeline[ticket_pipeline]
    Pipeline --> Classify
    Pipeline --> Summarize
    Pipeline --> Extract
    Pipeline --> Route
    Classify & Summarize & Extract & Route --> Claude[Anthropic Claude]
    Classify & Summarize & Extract & Route --> PL[PipelineLogger]
    PL --> Disk["pipeline_runs/run_id"]
    Pipeline --> PG[(PostgreSQL tickets)]
```

### Modular layout

| Layer | Responsibility |
|-------|----------------|
| **Routers** | [`backend/app/routers/tickets.py`](../backend/app/routers/tickets.py) — HTTP surface, creates `PipelineLogger`, maps dict results to Pydantic responses |
| **Orchestration** | [`backend/app/services/ticket_pipeline.py`](../backend/app/services/ticket_pipeline.py) — Runs four steps in order, aggregates tokens and duration, persists `Ticket`, writes run summary |
| **Services** | `ticket_classification`, `ticket_summarization`, `ticket_extraction`, `ticket_routing` — One concern each; system prompts + `messages.create` |
| **Logging** | [`backend/app/services/pipeline_logger.py`](../backend/app/services/pipeline_logger.py) — Per-step JSON files + `run_summary.txt` |
| **LLM JSON** | [`backend/app/services/llm_json.py`](../backend/app/services/llm_json.py) — `parse_llm_json_dict`: strips markdown fences and extracts a balanced `{...}` object so Claude output parses reliably |
| **Schemas** | [`backend/app/schemas/ticket.py`](../backend/app/schemas/ticket.py) — Request and response models |
| **Models** | [`backend/app/models/ticket.py`](../backend/app/models/ticket.py) — SQLAlchemy `Ticket` table |

---

## Ticket processing pipeline (`POST /tickets/process`)

Sequential flow with forward context:

```mermaid
flowchart LR
    T[Ticket text] --> S1[1. Classification]
    S1 --> S2[2. Summarization]
    S2 --> S3[3. Extraction]
    S3 --> S4[4. Routing]
    S4 --> Resp[JSON response]
    S1 & S2 & S3 & S4 --> Log[pipeline_runs]
    S4 --> DB[(Postgres)]
```

1. **Classification** — Single label from a fixed nine-category taxonomy; `confidence` and short `reasoning`.
2. **Summarization** — `summary`, `key_points`, `customer_sentiment`, `action_required`; prompt includes **category** from step 1.
3. **Extraction** — `issue_type`, `urgency` (`critical` \| `high` \| `medium` \| `low`), optional `affected_feature`, `customer_impact`, optional `requested_action` / `deadlines`, `risk_indicators` list; prompt includes **category** and **summary**.
4. **Routing** — `team`, `priority` (P1–P4), `escalation_needed`, `routing_reasoning`; uses **category**, **urgency**, and **extracted_fields**. Deterministic rules can override LLM output for specific `(category, urgency)` pairs (see below).

On success, the `Ticket` row is updated with all fields and `status = completed`. On failure, status is set to `failed`, a summary is still written with `FAILED`, and the API propagates the error.

---

## Classification taxonomy

Exactly one of:

| Value | Intent |
|-------|--------|
| `billing_issue` | Charges, refunds, subscription or invoice problems |
| `account_access` | Login, lockout, password, workspace access |
| `permissions_roles` | Access denied, roles, project visibility |
| `technical_issue` | Crashes, performance, bugs, UI |
| `integration_api` | Slack, webhooks, third-party or API failures |
| `feature_usage` | How-to, onboarding, feature confusion |
| `workflow_automation` | Rules not firing, wrong automation behavior |
| `incident_outage` | Outage or degraded service |
| `feature_request` | Enhancement or new capability requests |

Invalid or unknown categories from the model are coerced to `technical_issue` with zero confidence in the classification service.

---

## Routing: teams, priorities, and rules

**Teams** (must be one of): `billing`, `engineering`, `general_support`, `account_management`, `security`.

**Priorities**: `P1` (critical) through `P4` (low).

**Category → default team** hints are defined in `ticket_routing.py` (e.g. `billing_issue` → `billing`, `feature_usage` → `general_support`).

**Deterministic overrides** (applied after parsing the LLM JSON, so they win for matching cases) include examples such as:

- `incident_outage` + `critical` or `high` urgency → engineering, P1, escalation
- `billing_issue` + `critical` urgency → billing, P2, escalation

The routing prompt encodes playbook-style escalation guidance; the code merges LLM output with these guards.

---

## API endpoints

Base path: **`/tickets`** (registered in [`main.py`](../backend/app/main.py)).

| Method | Path | Description |
|--------|------|-------------|
| POST | `/tickets/classify` | Classify only; `PipelineLogger` with `total_steps=1` |
| POST | `/tickets/summarize` | Summarize only; **category** passed as `unknown` (no prior classification) |
| POST | `/tickets/extract` | Extract only; category and summary omitted |
| POST | `/tickets/route` | Route only; category, urgency, and extracted fields omitted (LLM infers from body alone) |
| POST | `/tickets/process` | Full pipeline + persist `Ticket` + four-step log directory |

### Request body (`TicketRequest`)

| Field | Type | Required | Notes |
|-------|------|----------|--------|
| `body` | string | yes | Minimum length **10** characters |
| `subject` | string | no | Improves quality when present |
| `customer_id` | string | no | Stored on `Ticket` for `/process` |

### Combined response highlights (`TicketProcessResponse`)

- `run_id`, `ticket_id`, nested `classification`, `summarization`, `extraction`, `routing`
- `total_duration_ms`, summed `tokens_used` (`input` / `output`), `model`, `status` (e.g. `completed`)

OpenAPI UI: `http://localhost:8000/docs` under the **tickets** tag.

---

## Database: `tickets` table

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `subject` | VARCHAR(512) | Optional |
| `body` | TEXT | Raw ticket text |
| `customer_id` | VARCHAR(256) | Optional |
| `category` | VARCHAR(128) | From classification |
| `category_confidence` | FLOAT | From classification |
| `summary` | TEXT | From summarization |
| `extracted_fields` | JSONB | Extraction payload (without internal `model` / `tokens` keys) |
| `routed_team` | VARCHAR(128) | From routing |
| `priority` | VARCHAR(16) | P1–P4 |
| `escalation_needed` | BOOLEAN | From routing |
| `run_id` | UUID | Same as log directory name |
| `status` | ENUM | `pending`, `processing`, `completed`, `failed` |
| `created_at`, `processed_at` | TIMESTAMPTZ | Lifecycle timestamps |

The table is created with the rest of the app via SQLAlchemy `create_all` in the API lifespan (same pattern as Phase 1).

---

## Pipeline logging (`pipeline_runs/{run_id}/`)

Configured by **`PIPELINE_RUNS_DIR`** in [`.env`](../.env.example) / [`config.py`](../backend/app/config.py). Default in Docker: **`/app/pipeline_runs`**, mounted from the host as **`./pipeline_runs`** in [`docker-compose.yml`](../docker-compose.yml) on the `api` and `worker` services.

For each run:

- **`01_classification.json`**, **`02_summarization.json`**, **`03_extraction.json`**, **`04_routing.json`** — Each contains `run_id`, `step`, `step_number`, timestamps, `duration_ms`, redacted/sized **`input`**, structured **`output`**, `model`, `tokens_used`, `status`, `error`.
- **`run_summary.txt`** — Human-readable recap of steps, durations, and key output fields.

Standard Python **`logging`** is also used at step boundaries (e.g. start/complete lines with `run_id`).

The **`pipeline_runs/`** directory is listed in [`.gitignore`](../.gitignore) so local runs are not committed by default.

---

## LLM JSON parsing

Claude often returns JSON wrapped in markdown code fences or with short preamble. All four ticket services use **`parse_llm_json_dict`** in [`llm_json.py`](../backend/app/services/llm_json.py) instead of raw `json.loads` on the full assistant string. That helper:

1. Strips `` ```json `` / `` ``` `` wrappers when present.
2. Falls back to extracting the first brace-balanced JSON object (respecting string literals).

If parsing still fails, each service applies its documented fallback (e.g. default category, empty key points, generic routing) and logs an error.

---

## Sample tickets

Under [`data/sample_tickets/`](../data/sample_tickets/), eight JSON files (each `subject`, `body`, `customer_id`) exercise billing, account lockout, permissions, mobile crash, Slack integration, how-to automation, broken automation rules, and service outage scenarios.

Example:

```bash
curl -s -X POST http://localhost:8000/tickets/process \
  -H "Content-Type: application/json" \
  -d @data/sample_tickets/slack_sync_failure.json | jq .
```

---

## Configuration reference (Phase 2–relevant)

| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` | Required for all ticket LLM calls |
| `LLM_MODEL` | Claude model id (e.g. `claude-haiku-4-5-20251001`) |
| `PIPELINE_RUNS_DIR` | Root directory for run folders (default `/app/pipeline_runs` in container) |
| `DATABASE_URL` | Async Postgres URL for the API (`postgresql+asyncpg://...`) |

Host-side development without Docker may set `PIPELINE_RUNS_DIR` to a local path (e.g. `./pipeline_runs` relative to the process working directory).

---

## Verification checklist

Phase 2 is considered working when:

1. `POST /tickets/process` returns `status: "completed"` with plausible `classification`, `summarization`, `extraction`, and `routing` for diverse samples.
2. `pipeline_runs/<run_id>/` contains four step JSON files and `run_summary.txt`, with `output` reflecting parsed model fields (not permanent parse-fallback messages).
3. `POST /tickets/classify` (and other single endpoints) produce a new `run_id` and logs under `pipeline_runs/`.
4. A row appears in `tickets` for each successful `/process` call, with `run_id` matching the log folder name.

---

## Next steps (Phase 3 and beyond)

Per the architecture design document, **Phase 3** introduces **LangGraph** (or similar) orchestration, **bounded tools**, and **workflow memory** that ties tickets, retrieval, and actions together. Phase 2’s modular services and `Ticket` model are intended to be composed inside that graph rather than replaced wholesale.

Optional hardening not required for Phase 2 closure:

- `GET /tickets` and `GET /tickets/{id}` for listing and inspection
- Alembic migrations dedicated to `tickets` if you move away from `create_all`
- Automated tests with mocked Anthropic responses
- Evaluation rubrics for classification and routing accuracy
