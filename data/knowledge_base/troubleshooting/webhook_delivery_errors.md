# Webhook Delivery Errors

## Symptom

FlowDesk shows failed webhook deliveries or your endpoint logs show missing events.

## Verify the endpoint

- URL must be **HTTPS** with a valid certificate.
- Respond with **2xx** within **10 seconds** (configurable lower on some plans).
- Return a small response body; large bodies are truncated in logs.

## Signature verification

If you verify signatures, ensure you use the **raw** request body before parsing. Parsing JSON before verification breaks HMAC validation.

## Firewall and TLS

Some corporate proxies strip headers or alter bodies. Test from a public endpoint tool to compare. Enterprise customers can use documented static IPs for allowlisting.

## Replay and duplicates

Use event IDs to deduplicate. Retries may deliver the same event more than once if your endpoint returned an error initially.

## Getting help

Provide the **delivery ID** from the webhook log in FlowDesk when contacting support.
