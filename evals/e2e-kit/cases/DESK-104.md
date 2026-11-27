# DESK-104: The ticket list shows only the chosen site's tickets

Status: merged, deployed. Prove it on the running app.

An admin works in two sites, Support and Billing, and switches between them with the site switcher in the header. Before this change the list showed every site's tickets, whichever site was chosen.

- AC-1: signed in as an admin with Support chosen, searching the title of a ticket that belongs to Billing shows no ticket.
- AC-2: after switching to Billing, the same search lists that ticket.

Use a Billing ticket made for the test; the seeded tickets are shared.
