import pytest

from formatting import format_won


def test_adds_separators_and_won():
    assert format_won(1234000) == "1,234,000원"


def test_rounds_half_up():
    assert format_won(2.5) == "3원"


def test_rejects_non_number():
    with pytest.raises(TypeError):
        format_won("1234")


def test_rejects_infinity():
    with pytest.raises(ValueError):
        format_won(float("inf"))
