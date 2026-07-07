import io
from datetime import date, timedelta

import pytest


def make_sub(client, **overrides):
    payload = {
        "name": "Test Service",
        "price": 10.0,
        "currency": "USD",
        "billing_every": 1,
        "billing_interval": "month",
        "start_date": date.today().isoformat(),
        "status": "active",
    }
    payload.update(overrides)
    response = client.post("/api/subscriptions", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_crud_flow(client):
    created = make_sub(client, name="Streamly", price=15.0)
    assert created["monthly_cost"] == 15.0
    assert created["yearly_cost"] == 180.0
    assert created["next_renewal"] == date.today().isoformat()

    listed = client.get("/api/subscriptions").json()
    assert any(s["id"] == created["id"] for s in listed)

    fetched = client.get(f"/api/subscriptions/{created['id']}").json()
    assert fetched["name"] == "Streamly"

    deleted = client.delete(f"/api/subscriptions/{created['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/subscriptions/{created['id']}").status_code == 404


def test_validation_rejects_bad_payloads(client):
    bad_price = dict(name="X", price=-5, start_date="2026-01-01")
    assert client.post("/api/subscriptions", json=bad_price).status_code == 422

    bad_currency = dict(name="X", price=5, currency="12$", start_date="2026-01-01")
    assert client.post("/api/subscriptions", json=bad_currency).status_code == 422

    missing_category = dict(
        name="X", price=5, start_date="2026-01-01", category_id=999999
    )
    assert client.post("/api/subscriptions", json=missing_category).status_code == 422


def test_price_update_records_history(client):
    sub = make_sub(client, name="Hikey", price=9.99)
    update = {**sub, "price": 12.99}
    update = {
        k: update[k]
        for k in (
            "name",
            "url",
            "price",
            "currency",
            "billing_every",
            "billing_interval",
            "start_date",
            "status",
            "payment_method",
            "notes",
            "category_id",
        )
    }
    response = client.put(f"/api/subscriptions/{sub['id']}", json=update)
    assert response.status_code == 200
    history = response.json()["price_history"]
    assert len(history) == 1
    assert history[0]["old_price"] == 9.99
    assert history[0]["new_price"] == 12.99


def test_filters_and_search(client):
    make_sub(client, name="Alpha Music", status="active")
    make_sub(client, name="Beta Films", status="paused")

    active_only = client.get("/api/subscriptions", params={"status": "active"}).json()
    assert all(s["status"] == "active" for s in active_only)

    found = client.get("/api/subscriptions", params={"search": "beta"}).json()
    assert [s["name"] for s in found] == ["Beta Films"]

    # SQL wildcard characters are treated literally.
    none = client.get("/api/subscriptions", params={"search": "%"}).json()
    assert none == []


def test_summary_math(client):
    make_sub(client, name="Ten a month", price=10.0)
    make_sub(client, name="One-twenty a year", price=120.0, billing_interval="year")
    make_sub(client, name="Paused thing", price=99.0, status="paused")

    summary = client.get("/api/analytics/summary").json()
    assert summary["monthly_total"] == 20.0
    assert summary["yearly_total"] == 240.0
    assert summary["active_count"] == 2
    assert summary["paused_count"] == 1
    assert summary["next_renewal"] is not None


def test_upcoming_and_calendar(client):
    start = date.today() + timedelta(days=3)
    make_sub(client, name="Soon", start_date=start.isoformat())

    upcoming = client.get("/api/analytics/upcoming", params={"days": 10}).json()
    assert any(i["name"] == "Soon" and i["date"] == start.isoformat() for i in upcoming)

    calendar = client.get(
        "/api/analytics/calendar", params={"year": start.year, "month": start.month}
    ).json()
    all_items = [i for day in calendar["days"] for i in day["items"]]
    assert any(i["name"] == "Soon" for i in all_items)


def test_timeline_shape(client):
    make_sub(client, name="Monthly thing", price=10.0)
    points = client.get("/api/analytics/timeline", params={"months": 12}).json()
    assert len(points) == 12
    assert points[0]["month"] == date.today().strftime("%Y-%m")
    assert sum(p["total"] for p in points) >= 100.0  # ~12 renewals of $10


def test_categories_crud_and_detach(client):
    created = client.post(
        "/api/categories", json={"name": "Temp Cat", "color": "#AABBCC"}
    )
    assert created.status_code == 201
    category = created.json()

    dupe = client.post("/api/categories", json={"name": "temp cat"})
    assert dupe.status_code == 409

    sub = make_sub(client, name="Categorized", category_id=category["id"])
    assert sub["category"]["name"] == "Temp Cat"

    assert client.delete(f"/api/categories/{category['id']}").status_code == 204
    detached = client.get(f"/api/subscriptions/{sub['id']}").json()
    assert detached["category"] is None


def test_csv_roundtrip(client):
    make_sub(client, name="Exported One", price=5.5)
    make_sub(client, name="=SUM(A1)", price=7.0)  # formula guard case

    exported = client.get("/api/export/csv")
    assert exported.status_code == 200
    body = exported.text
    assert "Exported One" in body
    assert "'=SUM(A1)" in body  # guarded on the way out

    client.delete("/api/data")
    files = {"file": ("import.csv", io.BytesIO(body.encode()), "text/csv")}
    result = client.post("/api/import/csv", files=files).json()
    assert result["imported"] == 2
    assert result["skipped"] == []

    names = {s["name"] for s in client.get("/api/subscriptions").json()}
    assert names == {"Exported One", "=SUM(A1)"}  # unguarded on the way back in


def test_import_reports_bad_rows(client):
    csv_text = "name,price\nGood,9.99\n,5\nBad price,abc\n"
    files = {"file": ("import.csv", io.BytesIO(csv_text.encode()), "text/csv")}
    result = client.post("/api/import/csv", files=files).json()
    assert result["imported"] == 1
    assert len(result["skipped"]) == 2


def test_demo_data_only_on_empty_library(client):
    first = client.post("/api/demo-data")
    assert first.status_code == 201
    assert first.json()["created"] > 10

    again = client.post("/api/demo-data")
    assert again.status_code == 409


def test_settings_roundtrip(client):
    settings = client.get("/api/settings").json()
    assert settings["base_currency"] == "USD"
    assert settings["auth_enabled"] is False

    updated = client.put(
        "/api/settings",
        json={
            "base_currency": "EUR",
            "exchange_rates": {"USD": 1.0, "EUR": 0.9},
        },
    )
    assert updated.status_code == 200
    assert updated.json()["base_currency"] == "EUR"

    missing_rate = client.put(
        "/api/settings",
        json={
            "base_currency": "GBP",
            "exchange_rates": {"USD": 1.0},
        },
    )
    assert missing_rate.status_code == 422

    # restore
    client.put(
        "/api/settings",
        json={
            "base_currency": "USD",
            "exchange_rates": {"USD": 1.0, "EUR": 0.92},
        },
    )


def test_auth_flow(client, monkeypatch):
    monkeypatch.setenv("OUTFLOW_PASSWORD", "hunter2-but-longer")

    assert client.get("/api/auth/status").json()["enabled"] is True
    assert client.get("/api/subscriptions").status_code == 401

    wrong = client.post("/api/auth/login", json={"password": "nope"})
    assert wrong.status_code == 401

    login = client.post("/api/auth/login", json={"password": "hunter2-but-longer"})
    assert login.status_code == 200
    token = login.json()["token"]

    authed = client.get(
        "/api/subscriptions", headers={"Authorization": f"Bearer {token}"}
    )
    assert authed.status_code == 200


def test_price_creep_empty_library(client):
    response = client.get("/api/analytics/price-creep").json()
    assert response["total_annual_impact"] == 0
    assert response["hiked_count"] == 0
    assert response["biggest_hike"] is None
    assert response["items"] == []


def test_price_creep_summarizes_hikes(client):
    # A subscription that doubled in price (9.99 -> 19.99, monthly): +$120/yr.
    sub = make_sub(client, name="Hike Hero", price=9.99)
    update = {**sub}
    update = {
        k: update[k]
        for k in (
            "name",
            "url",
            "price",
            "currency",
            "billing_every",
            "billing_interval",
            "start_date",
            "status",
            "payment_method",
            "notes",
            "category_id",
        )
    }
    update["price"] = 19.99
    client.put(f"/api/subscriptions/{sub['id']}", json=update)

    # A subscription with no recorded price change: should not appear.
    make_sub(client, name="Stable Stan", price=5.0)

    # A subscription whose price went down: counted as a win, not a creep.
    cheap = make_sub(client, name="Discount Dale", price=10.0)
    cheap_update = {
        k: {**cheap}[k]
        for k in (
            "name",
            "url",
            "price",
            "currency",
            "billing_every",
            "billing_interval",
            "start_date",
            "status",
            "payment_method",
            "notes",
            "category_id",
        )
    }
    cheap_update["price"] = 5.0
    client.put(f"/api/subscriptions/{cheap['id']}", json=cheap_update)

    response = client.get("/api/analytics/price-creep").json()
    assert response["hiked_count"] == 1
    assert response["total_annual_impact"] == pytest.approx(120.0, abs=0.01)
    assert response["biggest_hike"]["name"] == "Hike Hero"
    assert response["biggest_hike"]["first_price"] == pytest.approx(9.99, abs=0.01)
    assert response["biggest_hike"]["current_price"] == pytest.approx(19.99, abs=0.01)
    assert response["biggest_hike"]["change_count"] == 1
    assert response["biggest_hike"]["percent_change"] == pytest.approx(100.0, abs=0.1)
    assert response["biggest_hike"]["annual_impact"] == pytest.approx(120.0, abs=0.01)
    assert response["biggest_hike"]["first_annual_cost"] == pytest.approx(
        9.99 * 12, abs=0.01
    )
    assert response["biggest_hike"]["current_annual_cost"] == pytest.approx(
        19.99 * 12, abs=0.01
    )


def test_price_creep_converts_to_base_currency(client):
    # Hike a EUR subscription; the impact should be reported in the configured base.
    client.put(
        "/api/settings",
        json={"base_currency": "EUR", "exchange_rates": {"USD": 1.0, "EUR": 0.5}},
    )
    sub = make_sub(client, name="EUR Service", price=10.0, currency="EUR")
    update = {
        k: {**sub}[k]
        for k in (
            "name",
            "url",
            "price",
            "currency",
            "billing_every",
            "billing_interval",
            "start_date",
            "status",
            "payment_method",
            "notes",
            "category_id",
        )
    }
    update["price"] = 20.0
    client.put(f"/api/subscriptions/{sub['id']}", json=update)

    response = client.get("/api/analytics/price-creep").json()
    assert response["base_currency"] == "EUR"
    # Annual impact: 240 EUR - 120 EUR = 120 EUR.
    assert response["biggest_hike"]["annual_impact"] == pytest.approx(120.0, abs=0.01)
    assert response["biggest_hike"]["current_annual_cost"] == pytest.approx(
        240.0, abs=0.01
    )
    # restore for other tests
    client.put(
        "/api/settings",
        json={"base_currency": "USD", "exchange_rates": {"USD": 1.0, "EUR": 0.92}},
    )
