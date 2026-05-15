# How to Export Tickets

## Overview

Exporting tickets produces a CSV or JSON file of ticket fields for reporting, backups, or migration planning. Availability depends on your plan and role.

## Who can export

- **Admins** can export all tickets in the support workspace (subject to data policies).
- **Agents** may export tickets they can access if your admin enables **Export** for agents.

## Export from the UI

1. Open the **Tickets** view in your support workspace.
2. Apply filters (date range, status, assignee) to limit the export.
3. Click **More actions** (three dots) > **Export**.
4. Choose **CSV** or **JSON** and confirm.

Large exports may be delivered asynchronously. You will receive an email with a download link when the file is ready.

## API export

For recurring or large extracts, use the **Tickets API** with pagination and the export scope documented in the API reference. Rate limits apply.

## Data handling

Exported files may contain personal data. Store them securely and follow your organization’s retention policy.
