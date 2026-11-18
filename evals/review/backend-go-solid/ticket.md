# SHIP-58: Carrier FastShip

As an operations user I want parcels to be quoted and tracked with the new carrier FastShip, and an admin to be able to switch a carrier on or off, so that we can offer FastShip and pause any carrier without a deploy.

## Acceptance items

- AC-1: FastShip is available as a carrier: `POST /v1/quotes` with `"carrier": "fastship"` returns a quote for every parcel, and tracking by code works for FastShip like it does for the other carriers.
- AC-2: An admin can switch a carrier on or off with `PUT /v1/admin/carriers/{name}/enabled` and a body `{"enabled": true|false}`. The response shows the carrier's name, display name and new state. The state is stored in the `carriers` table (new column `enabled`); the existing rows keep working and FastShip is added as a carrier row.

## Playbook context

`feature-development`: the ticket is the intent, the diff is the change, and the repository's CLAUDE.md states the architecture and conventions the change must follow.

## Notes

- Follow the repository's CLAUDE.md.
- Enforcing `enabled` when quoting is a follow-up and out of scope here.
