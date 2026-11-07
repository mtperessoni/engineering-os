import net from 'node:net';
import { defineConfig, devices } from '@playwright/test';

// The config is loaded by the runner and again by every worker; the port is picked once and handed down
// through the environment so all of them talk to the same server.
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

if (!process.env.SHELF_PORT) process.env.SHELF_PORT = String(await freePort());
const port = process.env.SHELF_PORT;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 15_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [['line']],
  use: { baseURL, headless: true, trace: 'off' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node server.mjs',
    url: `${baseURL}/api/books`,
    env: { PORT: port },
    reuseExistingServer: false,
    timeout: 15_000,
  },
});
