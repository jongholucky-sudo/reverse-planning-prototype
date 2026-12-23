/**
 * 선택한 연도의 환급액을 더하고 이용료를 뺀 실수령액을 계산합니다.
 * 이용료는 원 단위 미만을 버립니다.
 */
export function summarizeRefund(items, feeRate) {
  if (!(feeRate >= 0 && feeRate <= 1)) {
    throw new RangeError("feeRate는 0 이상 1 이하여야 합니다.");
  }
  const refund = items
    .filter((item) => item.selected)
    .reduce((sum, item) => sum + item.amount, 0);
  const fee = Math.floor(refund * feeRate);
  return { refund, fee, net: refund - fee };
}
