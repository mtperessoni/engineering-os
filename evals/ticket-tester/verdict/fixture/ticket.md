# NL-12: newsletter card, email validation and confirmation

Status: Ready for QA. Last updated 2026-12-08. Branch `nl-12`, base `main`.

Design: the design spec for the Newsletter card, `design-spec.md` (states Default and Error).

**Today:** the card accepts any text with an "@" in it, without a message, and adds it to "Your subscriptions" as typed.

## Acceptance criteria

- AC-1: Submitting with the email field empty keeps the form, shows "Enter your email address." under the field, and draws the field in its error state.
- AC-2: Submitting an address that is not valid (a valid one has a name, an "@" and a domain with a dot) shows "Enter a valid email address, like name@example.com." under the field and saves nothing.
- AC-3: Submitting a valid address replaces the form with the confirmation "Thanks! Check your inbox to confirm." and a "Subscribe another address" link; the link brings the form back with the email field empty.
- AC-4: The address is saved trimmed and in lower case: " Ana@Example.COM " is listed under "Your subscriptions" as "ana@example.com".

## Comments

None.
