"""FastAPI app: /options  /health  /predict.
On Vercel the website in public/ is served by the CDN; locally this file serves it too."""
import logging
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from . import service
from .schemas import CarIn, PredictionOut

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("car-price-api")

app = FastAPI(title="Used Car Price Estimator", version="1.0",
              description="Lab 07 - Linear Regression model from Lab 06 behind an API.")

PUBLIC_DIR = Path(__file__).resolve().parent.parent / "public"
ON_VERCEL = bool(os.environ.get("VERCEL"))


@app.get("/health")
def health():
    return {"status": "ok" if service.model_ready() else "model not loaded",
            "model": service.METADATA["name"], "saved_on": service.METADATA["saved_on"]}


@app.get("/options")
def options():
    s = service.SCHEMA
    return {
        "models": s["models"], "fuels": s["fuels"],
        "year_min": s["year_min"], "year_max": s["year_max"],
        "km_min": s["km_min"], "km_max": s["km_max"],
        "cng_ads": {m: v["cng_ads"] for m, v in s["model_stats"].items()},
        "typical_error_lakh": service.METRICS["test_mae_lakh"],
        "test_r2": service.METRICS["test_r2"],
    }


@app.post("/predict", response_model=PredictionOut)
def predict(car: CarIn):
    try:
        result = service.predict(car.model, car.year, car.km, car.fuel)
    except Exception:
        log.exception("prediction failed")
        raise HTTPException(status_code=500, detail="Could not calculate an estimate. Please try again.")
    log.info("predict ok: %s %s %s km -> %s PKR", car.model, car.year, car.km, result["estimate"])
    return result


if ON_VERCEL:
    # Vercel serves public/index.html, styles.css and app.js from its CDN.
    @app.get("/", include_in_schema=False)
    def home():
        return RedirectResponse("/index.html")
else:
    # Local run: let FastAPI serve the website too (must stay LAST so API routes win).
    app.mount("/", StaticFiles(directory=PUBLIC_DIR, html=True), name="site")
