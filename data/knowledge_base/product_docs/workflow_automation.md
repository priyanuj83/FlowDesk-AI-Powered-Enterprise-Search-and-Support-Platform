# Workflow Automation in FlowDesk

## Overview

Workflow automation lets teams trigger actions when events occur—for example, assigning a ticket when it enters a column, notifying Slack when a priority changes, or creating a task when a form is submitted.

## Creating an automation

1. Open **Workspace Settings > Automations** (or **Project settings > Automations** for project-scoped rules).
2. Click **Create automation** and choose a **trigger** (e.g. ticket created, status changed, due date approaching).
3. Add **conditions** if needed (e.g. only for tickets tagged `billing`).
4. Add one or more **actions** (assign user, post to Slack, add label, send email).
5. Save and enable the automation.

## Execution order

Automations run in priority order when multiple rules match the same event. Lower numbers run first. If an action fails (for example, Slack is disconnected), FlowDesk logs the failure and continues with other rules where possible.

## Limits by plan

- **Free:** Up to 3 active automations per workspace.
- **Business:** Up to 50 active automations.
- **Enterprise:** Unlimited, with optional review workflows before sensitive actions execute.

## Testing

Use **Run test** with a sample ticket or task to verify triggers and actions before enabling a rule in production.
