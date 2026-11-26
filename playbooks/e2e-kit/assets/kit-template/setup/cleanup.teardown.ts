// The teardown project: sweeps what a run left behind, found by the run tag every created record carries. Each
// spec already cleans its own records through the `data` fixture; this catches a spec that died before its cleanup.
import { test as teardown } from '@playwright/test';
import { RUN_TAG } from '../support/env';
import { sweep } from '../api/client';

teardown(`sweep records tagged ${RUN_TAG}`, async ({ playwright }) => {
  const removed = await sweep(playwright, RUN_TAG);
  teardown.info().annotations.push({ type: 'sweep', description: `${removed} removed` });
});
