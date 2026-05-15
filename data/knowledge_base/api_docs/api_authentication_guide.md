# FlowDesk API Authentication Guide

## Overview

The FlowDesk API allows Enterprise plan customers to programmatically access and manage workspaces, projects, tasks, and members. All API requests require authentication. FlowDesk supports two authentication methods: API Keys and OAuth 2.0.

## API Key Authentication

API keys are the simplest way to authenticate. They are best suited for server-to-server integrations and internal scripts.

### Generating an API Key

1. Go to Workspace Settings > API > API Keys.
2. Click "Generate New Key."
3. Enter a descriptive label (e.g., "CI/CD Pipeline" or "Analytics Export").
4. Select the permissions scope: Read Only, Read/Write, or Admin.
5. Click "Create."
6. Copy the key immediately. It is shown only once and cannot be retrieved later.

### Using the API Key

Include the API key in the `Authorization` header:

```
Authorization: Bearer fd_live_abc123xyz456
```

All API keys start with `fd_live_` for production keys and `fd_test_` for sandbox keys.

### Revoking an API Key

1. Go to Workspace Settings > API > API Keys.
2. Find the key by its label.
3. Click "Revoke."
4. Confirm the revocation. The key is immediately invalidated.

## OAuth 2.0 Authentication

OAuth 2.0 is recommended for third-party applications that act on behalf of FlowDesk users.

### OAuth Flow

1. Register your application at FlowDesk Developer Portal (developers.flowdesk.io).
2. Obtain your `client_id` and `client_secret`.
3. Redirect the user to the authorization URL:
   ```
   https://auth.flowdesk.io/oauth/authorize?client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_REDIRECT_URI&response_type=code&scope=read write
   ```
4. After the user authorizes, FlowDesk redirects to your `redirect_uri` with an authorization code.
5. Exchange the code for an access token:
   ```
   POST https://auth.flowdesk.io/oauth/token
   Content-Type: application/json

   {
     "grant_type": "authorization_code",
     "code": "AUTHORIZATION_CODE",
     "client_id": "YOUR_CLIENT_ID",
     "client_secret": "YOUR_CLIENT_SECRET",
     "redirect_uri": "YOUR_REDIRECT_URI"
   }
   ```
6. Use the access token in the `Authorization` header:
   ```
   Authorization: Bearer ACCESS_TOKEN
   ```

### Token Refresh

Access tokens expire after 1 hour. Use the refresh token to obtain a new access token:

```
POST https://auth.flowdesk.io/oauth/token
Content-Type: application/json

{
  "grant_type": "refresh_token",
  "refresh_token": "YOUR_REFRESH_TOKEN",
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET"
}
```

Refresh tokens are valid for 30 days. If a refresh token expires, the user must re-authorize the application.

## Rate Limits

FlowDesk applies rate limits to protect the platform:

| Plan       | Requests per Minute | Requests per Day |
|------------|--------------------:|------------------:|
| Enterprise | 300                 | 50,000           |

Rate limit headers are included in every response:
- `X-RateLimit-Limit`: Maximum requests allowed in the current window.
- `X-RateLimit-Remaining`: Requests remaining in the current window.
- `X-RateLimit-Reset`: Unix timestamp when the rate limit resets.

When the rate limit is exceeded, the API returns a `429 Too Many Requests` response. Implement exponential backoff in your client to handle rate limiting gracefully.

## Common Authentication Errors

| Error Code | Message                    | Cause                                          | Fix                                     |
|------------|----------------------------|-------------------------------------------------|-----------------------------------------|
| 401        | Unauthorized               | Missing or invalid API key/token               | Check the Authorization header format   |
| 401        | Token expired              | Access token has expired                       | Refresh the token using the refresh token |
| 403        | Insufficient permissions   | Key/token lacks required scope                 | Generate a new key with correct permissions |
| 403        | Workspace access denied    | Key is from a different workspace              | Use a key from the target workspace     |
| 429        | Rate limit exceeded        | Too many requests in the current window        | Implement backoff and retry logic       |

## API Base URL

All API requests use the base URL:
```
https://api.flowdesk.io/v1/
```

## Webhooks

FlowDesk can send webhook notifications to your server when events occur (e.g., task created, member added). Configure webhooks at Workspace Settings > API > Webhooks.

Webhook payloads are signed with HMAC-SHA256 using your webhook secret. Always verify the signature before processing the payload to prevent spoofing.
