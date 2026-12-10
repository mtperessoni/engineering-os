// The path of a file inside a run folder: `<runs>/<playbook>-r<N>/...` (before plan 070) and
// `<runs>/<playbook>-<yyyymmdd>-<4 hex>/...` (since plan 070). measure.mjs classifies a call by it.
export const RUN_FILE = /\/runs\/[^/]+-(?:r\d+|\d{8}-[0-9a-f]{4})\//;
