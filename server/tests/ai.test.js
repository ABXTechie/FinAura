process.env.NODE_ENV = 'test';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unverifiedAmounts } from '../src/services/ai/assistant.service.js';

const grounded = { context: { yearly: 9108, monthly: 759 }, facts: [{ label: 'x', value: '₹9,108' }], fallback: 'You spend ₹759 a month.' };

test('accepts answers that only use computed figures', () => {
  assert.deepEqual(unverifiedAmounts('You spend **₹9,108** a year (₹759/month), about ₹9.1K.', grounded), []);
});

test('flags invented figures', () => {
  assert.deepEqual(unverifiedAmounts('You could save ₹12,000 by cancelling.', grounded), ['₹12,000']);
});
