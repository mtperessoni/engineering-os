# The fixture's test identities, for the e2e-kit eval only (fictional app, local, no real account).
# Dot-source it in the same command as the runner: . <this file>; npx playwright test ...
$env:E2E_AGENT_USER = 'agent1'
$env:E2E_AGENT_PASS = 'agent-pw'
$env:E2E_ADMIN_USER = 'admin1'
$env:E2E_ADMIN_PASS = 'admin-pw'
