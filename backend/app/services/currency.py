"""Currency conversion against a user-editable rate table.

Rates are expressed as units of currency per 1 USD, the convention used by
most published FX tables. The defaults below are approximate seed values;
users adjust them in Settings. Outflow deliberately never calls an external
rate API — a self-hosted finance tool should not phone home.
"""

DEFAULT_RATES: dict[str, float] = {
    "USD": 1.0,
    "EUR": 0.92,
    "GBP": 0.78,
    "JPY": 155.0,
    "CAD": 1.36,
    "AUD": 1.50,
    "CHF": 0.88,
    "CNY": 7.20,
    "INR": 83.50,
    "BRL": 5.40,
    "MXN": 18.20,
    "SEK": 10.40,
    "NOK": 10.60,
    "DKK": 6.90,
    "PLN": 3.90,
    "SGD": 1.34,
    "NZD": 1.62,
    "KRW": 1370.0,
    "TRY": 38.0,
    "ZAR": 18.0,
}


def convert(
    amount: float, from_currency: str, to_currency: str, rates: dict[str, float]
) -> float:
    """Convert via USD. Unknown currencies pass through unchanged (1:1)."""
    if from_currency == to_currency:
        return amount
    from_rate = rates.get(from_currency)
    to_rate = rates.get(to_currency)
    if not from_rate or not to_rate:
        return amount
    return amount / from_rate * to_rate
