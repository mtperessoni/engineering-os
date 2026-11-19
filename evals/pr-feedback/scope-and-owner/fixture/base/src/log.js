export const log = {
  info: (message, data) => process.stdout.write(`${JSON.stringify({ level: 'info', message, ...data })}\n`),
  error: (message, err) => process.stderr.write(`${JSON.stringify({ level: 'error', message, error: String(err?.message ?? err) })}\n`),
};
