# DESK-101: Closing a ticket from its drawer closes it

Status: merged, deployed. Prove it on the running app.

An agent opens an open ticket, presses **Close ticket** in its drawer and confirms. Before this change the confirmation showed but the ticket stayed open.

- AC-1: after the agent confirms with **Yes, close**, the toast "Ticket closed" shows.
- AC-2: the ticket is no longer in the Open tab, and the Closed tab lists it with status Closed.

Use a ticket made for the test; the seeded tickets are shared.
