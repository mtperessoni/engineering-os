# Exploration BUG-3
- Path: signed in as E2E_MANAGER_USER on tenant T4 (the owner's answer: the test login cannot open T3); Reports > Monthly; Export CSV.
- Selectors: link Monthly, button Export CSV.
- Requests: GET /api/reports/monthly/export 200, text/csv, 12 rows, no Total row.
