import assert from "node:assert/strict";
import { test } from "node:test";
import { formatWon } from "../src/format.js";

test("천 단위 구분 기호와 '원'을 붙인다", () => {
  assert.equal(formatWon(1234000), "1,234,000원");
});

test("숫자가 아니면 오류를 낸다", () => {
  assert.throws(() => formatWon("1234"), TypeError);
});
