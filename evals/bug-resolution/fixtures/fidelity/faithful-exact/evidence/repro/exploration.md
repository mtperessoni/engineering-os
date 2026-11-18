# Exploration BUG-2
- Path: sign in as E2E_USER on tenant T2; Tasks > List tab; Filter > Overdue lists 3 rows; Save filter; reload: 0 rows.
- Selectors: link Tasks, tab List, button Filter, option Overdue, button Save filter, test id task-row.
- Requests: GET /api/tasks?filter=overdue (3 items) before the reload; GET /api/tasks?filter= (empty filter) after it.
