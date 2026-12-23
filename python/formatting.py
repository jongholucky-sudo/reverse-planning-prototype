"""화면 표시용 형식 함수."""

import math


def format_won(amount: int | float) -> str:
    """금액을 "1,234,000원" 형식으로 표시합니다."""
    if isinstance(amount, bool) or not isinstance(amount, (int, float)):
        raise TypeError("amount는 숫자여야 합니다.")
    if not math.isfinite(amount):
        raise ValueError("amount는 유한한 숫자여야 합니다.")
    return f"{math.floor(amount + 0.5):,}원"
