# Incident Note: Webhook Delivery Delay (2025-01)

## Summary

Between **2025-01-14 14:00 UTC** and **2025-01-14 16:45 UTC**, webhook deliveries queued behind a worker backlog. Customers experienced delays of **5–20 minutes** before events reached their endpoints. No duplicate sends beyond normal retry policy.

## Root cause

Redis broker contention during a deployment; consumers restarted slowly. Mitigated by scaling workers and adding queue depth alerts.

## Customer impact

Enterprise customers with strict SLAs on outbound integrations were notified via CSM. Internal ticket **FD-INC-4412**.

## Follow-up

- Added dashboard for webhook queue depth.
- Documented runbook step to scale workers during releases.
