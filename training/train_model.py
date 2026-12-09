"""Lab 07 - Step 1: train the Lab 06 model and SAVE it with joblib.

Same data filter, features and split as Lab 06 (Task 4-6):
  features = Age, KM_k, CNG + one-hot Model (Alto = baseline)
  split    = 80/20, random_state=42
Run from the project root:  python training/train_model.py
"""
import json
from datetime import date
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "pakistan_used_cars_clean.csv"
OUT_DIR = ROOT / "saved-model"
REFERENCE_YEAR = 2020  # Lab 06 uses 2020 as reference year (Age = 2020 - Year)

MODEL_NAMES = ["Mehran VXR", "Alto", "Cultus VXR", "City IVTEC",
               "Civic VTi Oriel Prosmatec", "Corolla GLI"]

df = pd.read_csv(CSV_PATH)
df.columns = df.columns.str.strip()
for col in ["Year", "Price_lakh", "KMs Driven", "Age"]:
    df[col] = pd.to_numeric(df[col], errors="coerce")
df["Age"] = df["Age"].fillna(REFERENCE_YEAR - df["Year"])

cars = df[
    (df["Model"].astype(str).str.strip().isin(MODEL_NAMES))
    & (df["Transaction Type"].astype(str).str.strip().str.lower() == "cash")
    & (df["Year"].between(2005, 2018))
    & (df["Fuel"].astype(str).str.strip().str.lower().isin(["petrol", "cng"]))
    & (df["Price_lakh"].between(1, 40))
    & (df["KMs Driven"].between(1000, 300000))
].copy()
cars["Model"] = cars["Model"].replace({"Civic VTi Oriel Prosmatec": "Civic"})
cars["KM_k"] = cars["KMs Driven"] / 1000
cars["CNG"] = cars["Fuel"].astype(str).str.strip().str.lower().eq("cng").astype(int)
cars = cars.dropna(subset=["Age", "KM_k", "CNG", "Price_lakh"])
print("Training rows:", cars.shape)

FEATURES = ["Age", "KM_k", "CNG", "Model"]
X, y = cars[FEATURES], cars["Price_lakh"]
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42)

# Alto is the baseline (same as drop_first=True in Lab 06). The encoder is part of the
# pipeline, so the API only has to send plain values (model name, age, km, fuel).
prep = ColumnTransformer(
    [("model_onehot", OneHotEncoder(drop=["Alto"], handle_unknown="error", dtype=int), ["Model"])],
    remainder="passthrough",
)
pipeline = Pipeline([("prep", prep), ("lr", LinearRegression())])
pipeline.fit(X_train, y_train)

pred = pipeline.predict(X_test)
mae = mean_absolute_error(y_test, pred)
rmse = float(np.sqrt(mean_squared_error(y_test, pred)))
r2 = r2_score(y_test, pred)
print(f"Test MAE={mae:.4f} lakh | RMSE={rmse:.4f} lakh | R2={r2:.4f}")

# ---- save ---------------------------------------------------------------
OUT_DIR.mkdir(exist_ok=True)
joblib.dump(pipeline, OUT_DIR / "model.joblib")

models = sorted(cars["Model"].unique().tolist())
stats = {}
for m, g in cars.groupby("Model"):
    stats[m] = {
        "ads": int(len(g)),
        "year_min": int(g["Year"].min()), "year_max": int(g["Year"].max()),
        "km_max": int(g["KMs Driven"].max()),
        "price_min_lakh": float(g["Price_lakh"].min()),
        "price_max_lakh": float(g["Price_lakh"].max()),
        "has_cng": bool(g["CNG"].sum() > 0),
        "cng_ads": int(g["CNG"].sum()),
    }
(OUT_DIR / "input_schema.json").write_text(json.dumps({
    "fields": {"model": "one of models", "year": "2005-2018", "km": "1000-300000",
               "fuel": "Petrol or CNG"},
    "models": models, "fuels": ["Petrol", "CNG"],
    "year_min": 2005, "year_max": 2018, "km_min": 1000, "km_max": 300000,
    "reference_year": REFERENCE_YEAR, "model_stats": stats,
}, indent=2))
(OUT_DIR / "metadata.json").write_text(json.dumps({
    "name": "used-car-price-linear-regression",
    "saved_on": date.today().isoformat(),
    "source_data": "pakistan_used_cars_clean.csv (OLX Pakistan, cleaned)",
    "lab": "CS-3105 ML Lab 06 -> Lab 07",
    "features": FEATURES, "target": "Price_lakh (1 lakh = 100,000 PKR)",
    "rows_used": int(len(cars)), "split": "80/20, random_state=42",
    "versions": {"scikit-learn": sklearn.__version__, "pandas": pd.__version__},
}, indent=2))
(OUT_DIR / "metrics.json").write_text(json.dumps({
    "test_mae_lakh": round(mae, 4), "test_rmse_lakh": round(rmse, 4), "test_r2": round(r2, 4),
}, indent=2))
print("Saved to", OUT_DIR)
