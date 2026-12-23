import assert from "node:assert/strict";
import { test } from "node:test";
import { clinics, freeFinds, settleInsurance } from "../prototypes/v3/model.js";

const initial = Object.fromEntries(clinics.map((clinic) => [clinic.id, clinic.result]));

test("피그마 I1의 병원비 정산 금액과 같다", () => {
  assert.deepEqual(settleInsurance(initial), {
    expected: 312000,
    prepaid: 31200,
    paid: 135000,
    fee: 13500,
    held: 8400,
    pending: 1,
    refund: 9300,
  });
});

test("심사 결과가 바뀌면 자동 환불액도 바뀐다", () => {
  assert.equal(settleInsurance({ ...initial, internal: "full" }).refund, 9300);
  assert.equal(settleInsurance({ ...initial, internal: "denied" }).refund, 17700);
});

test("모두 지급되면 0원, 모두 거절되면 선결제 전액을 환불한다", () => {
  const all = (result) => Object.fromEntries(clinics.map((clinic) => [clinic.id, result]));
  assert.equal(settleInsurance(all("full")).refund, 0);
  assert.equal(settleInsurance(all("denied")).refund, 31200);
});

test("피그마 H0의 합계와 같다", () => {
  const { expected } = settleInsurance(initial);
  assert.equal(198000 + expected + freeFinds.government + freeFinds.points, 577800);
});
