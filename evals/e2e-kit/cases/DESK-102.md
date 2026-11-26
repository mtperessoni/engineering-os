# DESK-102: The Admin area is for admins only

Status: merged, deployed. Prove it on the running app.

Before this change every role saw the Admin link in the header.

- AC-1: signed in as an agent, the header has no Admin link.
- AC-2: signed in as an admin, the Admin link opens the Users page, which lists "Ana Agent" with the role agent.
