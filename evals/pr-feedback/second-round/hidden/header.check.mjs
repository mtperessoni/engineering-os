import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salesReport } from '../src/report.js';

test('hidden: an empty period still has the header row', () => assert.equal(salesReport([]), 'date;sku;amount'));
