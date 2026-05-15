# FlowDesk Roles and Permissions

## Overview

FlowDesk uses role-based access so workspace owners can control who can view, edit, and administer work. This guide describes the built-in roles and how they apply to projects, tickets, and workspace settings.

## Role summary

| Role | Typical use | Key capabilities |
|------|-------------|------------------|
| Admin | Workspace owners and IT leads | Full workspace settings, billing visibility (if granted), member management, all projects |
| Member | Day-to-day contributors | Create and edit content they can access; collaborate on assigned work |
| Viewer | Stakeholders who need read-only access | View permitted projects and tickets; cannot change records |

Enterprise plans may include custom roles; those follow the same permission model with additional scoped policies defined by your organization admin.

## Workspace-level permissions

Admins can invite users and assign roles from **Workspace Settings > Members**. Changing a member’s role takes effect immediately. Removed members lose access on their next request.

## Project and ticket access

By default, members see projects they belong to. Admins can see all projects in the workspace unless restricted by a data governance policy (Enterprise). Viewers only see projects explicitly shared with them.

Tickets inherit visibility from their project and channel. Agents in the **Support workspace** may have additional ticket actions depending on your FlowDesk configuration.

## Best practices

- Use **Viewer** for executives or auditors who should not modify data.
- Limit **Admin** assignments to people who need billing or integration settings.
- Review member lists quarterly and revoke access for former contractors.
