# FlowDesk knowledge base (on-disk corpus)

Markdown files here are **not** indexed until ingested. Use the bulk ingest script or `POST /documents/upload` (see [docs/Dataset_Generation.md](../../docs/Dataset_Generation.md)).

## Filename convention

`Document.filename` is **globally unique** in the app. Use descriptive, unique names:

- Pattern: `{area}_{topic_slug}.md` (lowercase, underscores).
- Avoid duplicate names like `guide.md` in different folders.

## Folder to `doc_type` mapping

| Folder | `doc_type` | Notes |
|--------|------------|--------|
| `product_docs/` | `product_doc` | Features, onboarding, UI workflows |
| `customer_help/` | `product_doc` | Customer-facing help center style |
| `billing_policies/` | `billing_policy` | Pricing, refunds, invoices |
| `troubleshooting/` | `troubleshooting` | Errors, debugging, known issues |
| `api_docs/` | `api_doc` | API, webhooks, developer reference |
| `support_playbooks/` | `support_playbook` | Internal runbooks, escalation (excluded from customer-safe RAG) |
| `internal_ops/` | `support_playbook` | Severity, internal policies |
| `operational_notes/` | `support_playbook` | Short incident / account notes (internal) |
| `generated_product_docs/` | `product_doc` | Template-generated (see `scripts/generate_kb/`) |
| `generated_faqs/` | `troubleshooting` | Template-generated FAQ-style articles |
| `generated_operational/` | `support_playbook` | Short synthetic operational notes |

The bulk ingest script uses [kb_folder_doc_types.yaml](../../backend/scripts/kb_folder_doc_types.yaml) for the authoritative map.

## Markdown structure

Use `#` and `##` headings so the ingestion parser can split sections cleanly. Avoid YAML frontmatter in the body unless the parser is updated to strip it (otherwise it lands in the first chunk).
