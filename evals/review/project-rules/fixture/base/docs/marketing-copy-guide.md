# Marketing copy guide

Read this before changing anything in `src/marketing`. It describes how campaign
text is written and rendered.

## Voice

- Plain and warm. Short sentences. Say what the customer gets, then what to do.
- Address the customer by first name when we have it. Never use all caps.
- No urgency we cannot back up. "Ends Sunday" is fine only when it does.

## Subject lines

- At most 60 characters, so they are not cut on mobile.
- Put the benefit first: "Your spring discount is ready", not
  "Newsletter #14".
- No exclamation marks, no emoji in the first 20 characters.

## Body

- One idea per email. One main button.
- Link text says where the link goes: "See your discount", not "Click here".
- Prices are written with the currency symbol and two decimals in copy
  ("$12.50"). This is copy only; the system itself never stores money that way.

## Tone by campaign type

| Type | Tone | Example opening |
|---|---|---|
| Welcome | Friendly | "Thanks for joining Ledgerline." |
| Win-back | Calm | "It has been a while. Here is what changed." |
| Seasonal | Light | "Spring cleaning for your invoices." |
| Product update | Direct | "Invoices can now be split in two." |

## Legal

- Every campaign carries the unsubscribe link and the company address in the
  footer. The footer is added by `renderFooter`; do not write it by hand.
- Do not promise outcomes ("you will save 30 percent"). Say "up to" or show a
  worked example.

## Review

- Copy changes get a second reader from the marketing team before merge.
- Keep a short list of banned phrases in `src/marketing/banned.ts` and extend
  it when a phrase causes a complaint.

## Localisation

- Write the English text first. Translators work from the English source and
  need the full sentence, so do not build sentences from fragments.
- Placeholders are written as `{{firstName}}` and never renamed once released.
- Dates are formatted by the renderer, not typed into the copy.
