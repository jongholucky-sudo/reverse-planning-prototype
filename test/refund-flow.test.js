import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  addMonths,
  calculateFee,
  deductions,
  judge,
  splitDeposit,
} from "../prototypes/v2/model.js";

const [parents] = deductions;

test("요건 답에 따라 공제 상태가 정해진다", () => {
  assert.equal(judge(parents, {}), "open");
  assert.equal(judge(parents, { age: "yes", income: "yes", sibling: "no" }), "passed");
  assert.equal(judge(parents, { age: "yes", income: "unknown", sibling: "no" }), "needsDocs");
  assert.equal(judge(parents, { age: "no" }), "excluded");
  assert.equal(judge(parents, { age: "yes", income: "unknown", sibling: "yes" }), "excluded");
});

test("피그마 M3의 실수령액과 같다", () => {
  assert.deepEqual(calculateFee(86000), {
    refund: 198000,
    confirmedFee: 5600,
    extraFee: 12900,
    fee: 18500,
    net: 179500,
  });
});

test("추가 공제가 없으면 무료 원클릭이 더 유리하다", () => {
  assert.equal(calculateFee(0).net, 106400);
});

test("피그마 M5와 발표 덱의 입금·결제 금액과 같다", () => {
  assert.deepEqual(splitDeposit(144000, 10400), {
    national: 130910,
    local: 13090,
    feeNow: 9450,
    feeLater: 950,
  });
  assert.deepEqual(splitDeposit(198000, 18500), {
    national: 180000,
    local: 18000,
    feeNow: 16820,
    feeLater: 1680,
  });
});

test("기한을 달력 기준으로 계산한다", () => {
  assert.deepEqual(addMonths(new Date(2026, 11, 31), 2), new Date(2027, 1, 28));
  assert.deepEqual(addDays(new Date(2026, 11, 23), 123), new Date(2027, 3, 25));
});
