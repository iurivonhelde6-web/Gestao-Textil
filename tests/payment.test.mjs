import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialPayment } from '../src/payment.ts';

test('an integral payment records the full order value', () => {
  assert.equal(initialPayment(250.05, 'integral'), 250.05);
});

test('a 50 percent deposit rounds the received amount to cents', () => {
  assert.equal(initialPayment(250.05, 'sinal'), 125.03);
});
