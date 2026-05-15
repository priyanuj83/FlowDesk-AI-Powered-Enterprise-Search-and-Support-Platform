# API Rate Limits and Common Errors

## Rate limits

The FlowDesk REST API enforces per-workspace and per-token limits:

- **Standard tokens:** 600 requests per minute per workspace (burst allowed).
- **Export and bulk endpoints:** Lower limits; see response headers.

Limits are communicated via `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers. When exceeded, the API returns **429 Too Many Requests**. Back off and retry after the reset time.

## Authentication errors

| Code | Meaning |
|------|---------|
| 401 | Missing or invalid bearer token |
| 403 | Valid token but insufficient scope for the resource |

Ensure API keys are rotated before expiry and that OAuth tokens are refreshed as documented.

## Common client errors

| Code | Meaning |
|------|---------|
| 400 | Malformed JSON or invalid field values |
| 404 | Resource ID does not exist or is not visible to this token |
| 409 | Conflict (e.g. duplicate idempotency key with different body) |
| 422 | Validation error; see `details` in the response body |

## Idempotency

Use the `Idempotency-Key` header on mutating requests to avoid duplicate side effects when retrying. Keys are deduplicated for 24 hours.
