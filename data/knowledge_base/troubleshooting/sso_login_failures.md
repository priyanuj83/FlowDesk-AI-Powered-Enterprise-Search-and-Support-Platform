# Troubleshooting SSO Login Failures

## Symptoms

Users cannot sign in via SSO, see generic errors, or are stuck in a redirect loop after entering credentials.

## Checks for admins

1. **IdP configuration:** Confirm the SAML/OIDC entity ID, ACS URL, and certificate match the values shown in **Workspace Settings > Security > SSO**.
2. **Clock skew:** Ensure IdP and SP clocks are within acceptable skew (typically under 5 minutes).
3. **Attribute mapping:** Verify email and name attributes are released and mapped to FlowDesk fields.
4. **Domain:** Users must use an email domain allowed for SSO if domain enforcement is enabled.

## Checks for end users

- Clear site cookies for `app.flowdesk.example` (your tenant URL).
- Try an incognito window to rule out extensions.
- Confirm they select **Sign in with SSO** rather than password login if password login is disabled.

## Escalation

If configuration looks correct, collect a **SAML trace** or OIDC debug log from the IdP and open a ticket with FlowDesk support with approximate failure time (UTC).
