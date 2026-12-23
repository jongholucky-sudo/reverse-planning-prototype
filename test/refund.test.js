import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeRefund } from "../prototypes/v1/refund.js";

const items = [
  { amount: 75500, selected: true },
  { amount: 63700, selected: true },
  { amount: 48200, selected: false },
];

test("선택한 연도만 더하고 이용료를 뺀다", () => {
  assert.deepEqual(summarizeRefund(items, 0.15), {
    refund: 139200,
    fee: 20880,
    net: 118320,
  });
});

test("선택한 연도가 없으면 모두 0이다", () => {
  assert.deepEqual(summarizeRefund([], 0.15), { refund: 0, fee: 0, net: 0 });
});

test("잘못된 이용료율은 거부한다", () => {
  assert.throws(() => summarizeRefund(items, 15), RangeError);
});
