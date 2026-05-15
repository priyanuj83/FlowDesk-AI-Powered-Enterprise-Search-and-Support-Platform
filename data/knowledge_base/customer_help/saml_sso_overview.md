# SAML SSO Overview for FlowDesk

## What is SSO?

Single sign-on lets your team sign in to FlowDesk using your company identity provider (IdP) instead of a separate FlowDesk password. FlowDesk supports SAML 2.0 and OIDC depending on your plan and configuration.

## Benefits

- Centralized access control when employees join or leave.
- Optional enforcement so only corporate identities can access the workspace.

## High-level setup

1. **Admin** enables SSO in **Workspace Settings > Security > SSO**.
2. **Metadata exchange:** Enter IdP metadata URL or upload XML; copy FlowDesk’s ACS URL and audience into your IdP.
3. **Test** with a non-production admin account before enforcing SSO for all users.

## User experience

Users select **Sign in with SSO** on the login page, enter their email, and complete authentication at the IdP. First-time users may need to accept the FlowDesk app if your IdP requires approval.

## Related articles

- **Troubleshooting SSO login failures** for common errors.
- **API authentication** for programmatic access (separate from interactive SSO).
