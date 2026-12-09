from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)
GOOD = {"model": "Civic", "year": 2016, "km": 60000, "fuel": "Petrol"}


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_options_lists_models():
    r = client.get("/options")
    assert r.status_code == 200
    assert "Civic" in r.json()["models"] and r.json()["fuels"] == ["Petrol", "CNG"]


def test_predict_good_request():
    r = client.post("/predict", json=GOOD)
    assert r.status_code == 200
    body = r.json()
    assert body["currency"] == "PKR" and body["estimate"] > 0
    assert body["range_low"] <= body["estimate"] <= body["range_high"]


def test_older_car_is_cheaper():
    new = client.post("/predict", json={**GOOD, "year": 2018}).json()["estimate"]
    old = client.post("/predict", json={**GOOD, "year": 2008}).json()["estimate"]
    assert old < new


def test_bad_model_rejected():
    assert client.post("/predict", json={**GOOD, "model": "Ferrari"}).status_code == 422


def test_bad_year_rejected():
    assert client.post("/predict", json={**GOOD, "year": 1990}).status_code == 422


def test_negative_km_rejected():
    assert client.post("/predict", json={**GOOD, "km": -5}).status_code == 422


def test_missing_field_rejected():
    assert client.post("/predict", json={"model": "Civic"}).status_code == 422
