# Hope ERP usability review and fix list

## Review scope

Reviewed sign-in, registration, password recovery, dashboard, User Management, and the Rights editor at desktop and phone widths. The dashboard and authentication pages were checked at 1440×900 and 390×844; the Rights editor was checked at phone width with its longest permission module.

## Fixes applied

| Priority | Finding | Resolution |
| --- | --- | --- |
| High | Registration returned to sign-in without explaining whether the request succeeded. | Sign-in now confirms a real pending request, or explains when preview mode did not send one. |
| High | Preview sign-in and password-reset flows could appear to authenticate or change a real account. | Sign-in and registration disclose preview behavior; password reset reports that no password changed when Supabase is not configured. |
| Medium | Authentication labels and inputs were very small on phones; small input text can also trigger browser zoom. | Increased label and helper text sizes, set phone inputs to 16px, and enlarged password visibility controls. |
| Medium | The notification bell looked actionable but did nothing. | It now opens an accessible “all caught up” preview state and closes on Escape or workspace navigation. |

## Verified behavior

- The dashboard and auth layouts have no horizontal overflow at the tested phone width.
- Registration status is announced after returning to sign-in.
- Preview mode is clearly distinguished from real account actions.
- Password updates do not show a success path in preview mode.
- The notification control opens and closes its empty state.
- User status filters and Rights editor Save/Cancel behavior remain covered by the existing UI handoff checks.

## Remaining prioritized fix list

1. **High — connect real account lifecycle.** Persist registration, approval, blocked status, and permissions through trusted server operations and Supabase RLS. The current user list and rights editor still use demo fixtures and page state.
2. **High — exercise real recovery links.** Configure and test Supabase redirect URLs, expired links, and reused tokens in the deployed environment.
3. **Medium — complete placeholder module actions.** Several generic module “Add” controls are visual placeholders and do not open a create flow. Hide or disable them until each flow is implemented.
4. **Medium — connect notifications.** The current panel is an explicit preview empty state; unread counts and real notification items are not implemented.
5. **Medium — harden async failure feedback.** Verify that dropped network requests in each auth flow restore the submit control and show a recoverable, user-facing error.

Production integration requirements are detailed in [ui-handoff.md](./ui-handoff.md), and Sprint 1 behavior is tracked in [sprint1-test-plan.md](./sprint1-test-plan.md).
