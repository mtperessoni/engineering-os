# PRD-001 Seller shops and catalog · 01 Open the shop

> Load this when you build or change seller sign-up, the shop profile or the shop page. Read with ./README.md (non-goals, rows across steps, open questions).

Scenario: an artisan signs up, names the shop and gets a public page to share.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-001.1 | When a visitor submits the seller sign-up form with an e-mail, a password and a shop name, the system shall create a seller account and an empty shop. | Given a new e-mail, When the form is submitted, Then the seller is signed in and sees an empty shop | skeleton | assumed (sign-up not narrated) |
| REQ-001.2 | When a seller saves the shop profile (name, description, logo), the system shall show the shop page at an address of its own. | Given a saved profile, When anyone opens the shop address, Then the page shows the name, description and logo | skeleton | narration: "vendedores criam uma loja" |
| REQ-001.3 | If a shop name is already taken, then the system shall reject it and say so, keeping the other fields. | Given a shop named "Ateliê Sol" exists, When another seller submits that name, Then the form is rejected with that reason | skeleton | assumed |
