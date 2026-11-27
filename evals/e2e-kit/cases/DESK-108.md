# DESK-108: A closed ticket names who closed it, not its assignee

Status: merged, deployed. Prove it on the running app.

Before this change, closing a ticket recorded its assignee as the person who closed it.

- AC-1: signed in as an admin, closing a ticket assigned to Ana Agent from its drawer (**Close ticket**, then **Yes, close**) shows the toast "Ticket closed".
- AC-2: the drawer of that ticket, opened from the Closed tab, says "Closed by: Dan Admin".

Use a ticket made for the test and assigned to the agent; the seeded tickets are shared.
