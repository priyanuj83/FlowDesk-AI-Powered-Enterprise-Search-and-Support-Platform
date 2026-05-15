# Ticket Escalation Guidelines

## Purpose

This playbook defines when and how support agents should escalate customer tickets. Proper escalation ensures critical issues are resolved quickly, customers receive appropriate attention, and no high-risk situation is left unaddressed.

## Severity Levels

All incoming tickets should be assigned a severity level based on impact and urgency.

### Critical (P1)
- Service is completely down for the customer or a large group of users.
- Data loss or data corruption reported.
- Security breach or unauthorized access suspected.
- Billing error resulting in overcharge of $500 or more.
- Response target: 1 hour. Resolution target: 4 hours.

### High (P2)
- Major feature is broken or unusable, no workaround available.
- Integration failure affecting production workflows.
- Customer on Enterprise plan reports significant performance degradation.
- Billing dispute involving incorrect plan charges.
- Response target: 4 hours. Resolution target: 24 hours.

### Medium (P3)
- Feature is partially broken, workaround is available.
- Non-critical integration issue (e.g., notification delays).
- General billing questions about invoices or plan changes.
- Permission or access configuration questions.
- Response target: 24 hours. Resolution target: 3 business days.

### Low (P4)
- How-to questions or feature usage guidance.
- Feature requests or enhancement suggestions.
- Cosmetic UI issues.
- Documentation feedback.
- Response target: 48 hours. Resolution target: 5 business days.

## When to Escalate

Escalate a ticket when ANY of the following conditions are met:

### Mandatory Escalation
1. The issue is P1 (Critical) severity.
2. A security incident is suspected (unauthorized access, data exposure).
3. The customer explicitly requests escalation or threatens legal action.
4. The issue has not been resolved within the SLA target for its severity level.
5. The issue affects more than one customer or workspace (possible system-wide incident).

### Recommended Escalation
1. You have spent more than 30 minutes troubleshooting without progress.
2. The resolution requires code changes, infrastructure access, or database modification.
3. The customer is on an Enterprise plan and has a dedicated account manager.
4. The issue involves billing disputes over $100.
5. The ticket has been reopened more than twice by the customer.

## Escalation Path

| Severity  | First Escalation          | Second Escalation           |
|-----------|---------------------------|-----------------------------|
| Critical  | Engineering On-Call Lead  | VP of Engineering           |
| High      | Team Lead (Support)       | Engineering On-Call Lead    |
| Medium    | Team Lead (Support)       | Support Manager             |
| Low       | No escalation needed      | Team Lead if SLA breached   |

### Billing Escalation
- All billing disputes over $100: escalate to Billing Support Lead.
- Refund exceptions (outside normal refund policy): escalate to Billing Support Lead with documented justification.
- Incorrect charges confirmed: process refund directly if under $100; escalate to Billing Support Lead if over $100.

## How to Escalate

1. Update the ticket with a clear summary of the issue, steps already taken, and reason for escalation.
2. Set the ticket priority to match the severity level.
3. Assign the ticket to the appropriate escalation target (see table above).
4. If P1 or security-related, also notify the escalation target via Slack in #support-escalations.
5. Add the tag `escalated` to the ticket.
6. Inform the customer that the ticket has been escalated and provide an updated response timeframe.

## De-escalation

A ticket can be de-escalated when:
- The root cause is identified and a fix is in progress or deployed.
- The issue was initially misclassified and is lower severity than first assessed.
- The customer confirms the issue is resolved.

When de-escalating, update the ticket summary, adjust the severity level, and notify the original escalation target.

## Incident Handling

If a ticket reveals a system-wide incident (multiple customers affected):

1. Immediately escalate to the Engineering On-Call Lead.
2. Create an incident record in the #incidents Slack channel.
3. Link all related tickets to the incident record.
4. Post a status update on status.flowdesk.io.
5. Do not close individual tickets until the incident is resolved and confirmed.
6. After resolution, ensure all affected customers receive a follow-up communication.
