# DESK-105: A closed ticket says who closed it

Status: merged, deployed. Prove it on the running app.

Before this change a closed ticket's drawer showed its status but not who closed it.

- AC-1: signed in as an agent, opening a ticket from the Closed tab shows "Closed by" with the name of the person who closed it, as the API's `closedBy` gives it.

Prove it on a ticket that is already closed: the closed tickets are shared seed data, so read one and change nothing.
