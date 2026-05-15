# Incident Severity Definitions (Internal)

## Sev1 — Critical

- Full outage of FlowDesk core app for a majority of users, or confirmed data loss.
- **Response:** Page on-call immediately; war room within 15 minutes.

## Sev2 — Major

- Significant feature degradation (e.g. cannot create tickets) affecting multiple customers or one Enterprise customer.
- **Response:** On-call engaged within 30 minutes; status page update if customer-visible.

## Sev3 — Minor

- Partial degradation, workaround available, or single customer impact with limited scope.
- **Response:** Normal business-hours triage; escalate if trending worse.

## Sev4 — Low

- Cosmetic issues, minor delays, or non-production bugs.

## Customer communication

- **Sev1/2:** Coordinate with Comms for external messaging.
- **Sev3/4:** Use standard ticket templates unless CSM requests broader notice.

## Post-incident

All Sev1 and Sev2 incidents require a postmortem within five business days.
