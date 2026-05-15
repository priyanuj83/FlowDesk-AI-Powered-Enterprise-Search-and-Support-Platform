# Slow Dashboard Load Times

## Common causes

- **Large workspaces:** Dashboards aggregate many projects; narrow filters or archive old projects.
- **Browser extensions:** Ad blockers or privacy tools sometimes delay API calls. Try a clean profile.
- **Network:** Corporate VPNs or proxies add latency. Compare on- and off-VPN.

## What FlowDesk does

The web app loads summary data first, then fills widgets. If only one widget is slow, the issue may be a specific integration (e.g. analytics backfill).

## Mitigations

- Reduce the default date range on Analytics.
- Disable unused integrations that poll frequently.
- On Enterprise, request a regional deployment review if your users are far from the default region.

## Escalation

Collect **HAR file** or browser console errors and timestamps (UTC) for support to correlate with server logs.
