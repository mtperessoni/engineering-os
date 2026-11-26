# DESK-103: The search finds tickets on any page

Status: merged, deployed. Prove it on the running app.

Before this change the search filtered only the page the list was on, so a ticket on a later page was never found.

- AC-1: signed in as an agent, on the first page of Open tickets, searching "Badge broken #162" shows that ticket as the only row.
