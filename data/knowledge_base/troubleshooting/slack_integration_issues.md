# Troubleshooting Slack Integration Issues

## Overview

FlowDesk integrates with Slack to deliver real-time notifications about task updates, project changes, and workflow triggers directly to your Slack channels. This guide covers common Slack integration issues and how to resolve them.

## Common Issue: Notifications Not Syncing

### Symptoms
- Task assignments, status changes, or comments are not appearing in the connected Slack channel.
- Notifications were working previously but stopped suddenly.

### Causes and Fixes

**1. Webhook Token Expired**

Slack webhook tokens can expire if the FlowDesk Slack app is reinstalled or if Slack workspace permissions change.

Fix:
1. Go to Workspace Settings > Integrations > Slack.
2. Click "Reconnect."
3. Re-authorize the FlowDesk app in your Slack workspace.
4. Select the Slack channels you want to receive notifications.
5. Save the configuration.

**2. Slack Channel Archived or Renamed**

If the connected Slack channel was archived, deleted, or renamed, notifications will silently fail.

Fix:
1. In Workspace Settings > Integrations > Slack, check the connected channel name.
2. If the channel no longer exists, click "Change Channel" and select a new active channel.
3. Save and test by triggering a task update.

**3. FlowDesk App Removed from Slack**

If someone removed the FlowDesk app from your Slack workspace, all notifications will stop.

Fix:
1. Visit the Slack App Directory and search for "FlowDesk."
2. Reinstall the app to your Slack workspace.
3. Return to FlowDesk Workspace Settings > Integrations > Slack and reconnect.

## Common Issue: Duplicate Notifications

### Symptoms
- The same notification appears multiple times in Slack.
- Every task update sends 2-3 Slack messages instead of one.

### Causes and Fixes

**1. Multiple Integration Connections**

The same Slack channel may be connected more than once.

Fix:
1. Go to Workspace Settings > Integrations > Slack.
2. Review the list of connected channels.
3. Remove duplicate connections.
4. Keep only one connection per channel.

**2. Overlapping Workflow Automation Rules**

If you have workflow automation rules that also send Slack notifications, they may duplicate the default integration notifications.

Fix:
1. Go to Workspace Settings > Automation.
2. Review rules that have "Send Slack message" as an action.
3. Disable or adjust rules that overlap with the default Slack integration behavior.

## Common Issue: Notification Delays

### Symptoms
- Notifications arrive in Slack minutes or hours after the event in FlowDesk.

### Causes and Fixes

**1. Slack API Rate Limiting**

Slack imposes rate limits on incoming webhooks. If your workspace generates a high volume of activity, notifications may be queued and delayed.

Fix:
- This is typically temporary. Wait 15-30 minutes for the queue to clear.
- If delays persist, reduce the number of notification types sent to Slack. Go to Workspace Settings > Integrations > Slack > Notification Preferences and disable low-priority notifications (e.g., comment edits).

**2. FlowDesk Service Degradation**

Occasionally, FlowDesk notification services may experience delays during high-traffic periods or maintenance windows.

Fix:
- Check the FlowDesk Status Page at status.flowdesk.io for any reported incidents.
- If an incident is active, wait for resolution. No action needed on your side.

## Testing Your Slack Integration

After making any changes, test the connection:

1. Go to Workspace Settings > Integrations > Slack.
2. Click "Send Test Message."
3. Verify the test message appears in your connected Slack channel.
4. If the test fails, repeat the reconnection steps above.

## When to Escalate

Contact FlowDesk support if:
- You have followed all troubleshooting steps and notifications still do not work.
- You see error messages in the integration settings page.
- The issue affects all workspaces in your organization (possible system-wide issue).

When contacting support, include:
- Your workspace name and ID.
- The Slack workspace and channel name.
- Screenshots of integration settings and any error messages.
- Approximate time when the issue started.
