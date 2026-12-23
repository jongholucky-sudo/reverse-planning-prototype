/** 금액을 "1,234,000원" 형식으로 표시합니다. */
export function formatWon(amount) {
  if (!Number.isFinite(amount)) {
    throw new TypeError("amount는 유한한 숫자여야 합니다.");
  }
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}
