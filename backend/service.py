"""Opens the saved model once and turns car details into an estimate."""
import json
from pathlib import Path

import joblib
import pandas as pd

MODEL_DIR = Path(__file__).resolve().parent.parent / "saved-model"

_pipeline = joblib.load(MODEL_DIR / "model.joblib")          # load ONCE at startup
SCHEMA = json.loads((MODEL_DIR / "input_schema.json").read_text())
METRICS = json.loads((MODEL_DIR / "metrics.json").read_text())
METADATA = json.loads((MODEL_DIR / "metadata.json").read_text())

LAKH = 100_000
REF_YEAR = SCHEMA["reference_year"]      # Age = 2020 - Year, exactly as in Lab 06


def model_ready() -> bool:
    return _pipeline is not None


def _warning(model: str, fuel: str, year: int, km: int, est_lakh: float):
    s = SCHEMA["model_stats"][model]
    notes = []
    if fuel == "CNG" and s["cng_ads"] < 30:
        notes.append(f"Only {s['cng_ads']} CNG ads for {model} in the data, so treat this estimate with extra care.")
    if not (s["year_min"] <= year <= s["year_max"]):
        notes.append(f"The data has few {model} ads from {year}.")
    if km > s["km_max"]:
        notes.append(f"{km:,} km is higher than any {model} the model saw.")
    if not (s["price_min_lakh"] <= est_lakh <= s["price_max_lakh"]):
        notes.append("This estimate falls outside the prices the model saw for this car, so it may be unreliable.")
    return " ".join(notes) or None


def predict(model: str, year: int, km: int, fuel: str) -> dict:
    row = pd.DataFrame([{
        "Age": REF_YEAR - year,
        "KM_k": km / 1000,
        "CNG": 1 if fuel == "CNG" else 0,
        "Model": model,
    }])
    raw = float(_pipeline.predict(row)[0])
    est = max(raw, 0.0)
    mae = METRICS["test_mae_lakh"]
    warn = _warning(model, fuel, year, km, raw)
    return {
        "estimate": round(est * LAKH),
        "estimate_lakh": round(est, 2),
        "currency": "PKR",
        "range_low": round(max(est - mae, 0) * LAKH),
        "range_high": round((est + mae) * LAKH),
        "typical_error_lakh": mae,
        "warning": warn,
    }
