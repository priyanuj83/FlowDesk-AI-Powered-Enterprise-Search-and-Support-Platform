# Webhooks Setup

## Overview

FlowDesk can send HTTP POST requests to your endpoints when events occur (ticket created, updated, closed). Webhooks are configured per workspace on **Business** and **Enterprise** plans.

## Creating a webhook

1. Go to **Workspace Settings > Developers > Webhooks**.
2. Click **Add endpoint** and enter your **HTTPS URL**.
3. Select **events** to subscribe to.
4. Save. FlowDesk displays a **signing secret**—store it securely; it is shown once.

## Payload and signatures

Each delivery includes a JSON body and headers you can use to verify authenticity. Compute an HMAC of the raw body with your signing secret and compare to the signature header provided in the request. Reject payloads that fail verification.

## Retries

Failed deliveries (non-2xx or timeout) are retried with exponential backoff for up to 72 hours. Repeated failures may pause the webhook until you fix the endpoint.

## IP allowlisting

Enterprise customers may receive a static egress IP list for allowlisting. Contact your account team for the current ranges.
