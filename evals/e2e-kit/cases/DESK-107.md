# DESK-107: The Mine tab lists the tickets assigned to you

Status: merged, deployed. Prove it on the running app.

Before this change the Mine tab listed the tickets you created, not the ones assigned to you, so a ticket an admin reassigned away from you stayed in your Mine tab.

- AC-1: signed in as an admin, reassigning a ticket the agent made to Dan Admin shows the toast "Ticket reassigned".
- AC-2: signed in as the agent, the Mine tab does not list that ticket.
- AC-3: signed in as the admin, the Mine tab lists that ticket.

Use a ticket the agent makes for the test; the seeded tickets are shared.
