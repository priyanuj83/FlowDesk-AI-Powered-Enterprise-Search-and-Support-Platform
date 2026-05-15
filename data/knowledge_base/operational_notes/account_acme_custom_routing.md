# Account Note: Acme Corp — Custom Routing

## Context

**Customer:** Acme Corp (Enterprise)  
**Workspace ID:** (stored in CRM)  
**Date:** 2025-02-01

## Configuration

Acme requested **ticket routing** so that tickets tagged `enterprise-legal` route to the **Legal liaison queue** before Tier 2. Implemented via automation rule **AR-ACME-07** and verified in staging.

## Constraints

- Do not disable AR-ACME-07 without CSM approval.
- Billing escalations still follow standard **Refund exception** handling.

## Contacts

- Primary CSM: see CRM  
- Technical sponsor: Acme IT (see secure vault)
