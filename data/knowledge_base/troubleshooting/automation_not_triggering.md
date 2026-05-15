# Why Is My Automation Not Triggering?

## Checklist

1. **Automation is enabled:** Open **Automations** and confirm the toggle is on.
2. **Correct scope:** Project-level automations only run for that project; workspace-level rules run for all matching items in the workspace.
3. **Conditions match:** If you filter by label, status, or assignee, verify the ticket actually meets all conditions when the event fires.
4. **Trigger type:** “Ticket updated” may not fire for every field—check the trigger description for which fields are observed.
5. **Plan limits:** Free workspaces may hit automation count limits; disabled rules do not run.

## Delays

Some triggers are processed asynchronously. Allow **up to one minute** before assuming failure. High load may extend delay slightly.

## Failed actions

If the trigger fires but an action fails (Slack disconnected, invalid email), check **Automation run history** (Business+) for error messages.

## Still stuck

Duplicate the ticket with minimal fields to isolate whether data-specific values block the rule. Contact support with automation ID and a sample ticket ID.
