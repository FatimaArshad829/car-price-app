# Used Car Price Estimator (ML Lab 07)

Student: Fatima Arshad (2024-SE-24) | Course: CS-3105 Machine Learning Lab | Instructor: Engr. Muhammad Awais

Linear Regression model from **Lab 06** (age, mileage, fuel, car model -> price in lakh PKR) saved with joblib,
served by **FastAPI**, used from a small **HTML/CSS/JS** website.

Test results (same 80/20 split, random_state=42 as Lab 06): MAE 1.2432 lakh, RMSE 1.8309 lakh, R2 0.8972.

## Project layout
```
training/train_model.py   trains the Lab 06 model and saves it with joblib
saved-model/              model.joblib + metadata.json + input_schema.json + metrics.json
backend/main.py               routes: GET /options, GET /health, POST /predict (and serves the website)
backend/schemas.py            request/response checks (Pydantic)
backend/service.py            loads the model once, makes the estimate, adds cautions
backend/tests/test_api.py     good and bad request tests
public/index.html, styles.css, app.js   the website
data/pakistan_used_cars_clean.csv   training data
```

## Run locally
```
pip install -r requirements-dev.txt
python training/train_model.py        # optional: re-creates saved-model/
pytest backend/tests -q                   # 8 tests
uvicorn backend.main:app --reload         # open http://127.0.0.1:8000  (API docs: /docs)
```

## API
`POST /predict`
```json
{"model": "Civic", "year": 2014, "km": 85000, "fuel": "Petrol"}
```
returns
```json
{"estimate": 1836015, "estimate_lakh": 18.36, "currency": "PKR",
 "range_low": 1711695, "range_high": 1960335, "typical_error_lakh": 1.2432, "warning": null}
```
Allowed: model in Alto, City IVTEC, Civic, Corolla GLI, Cultus VXR, Mehran VXR; year 2005-2018; km 1,000-300,000; fuel Petrol or CNG.

## Deploy on Vercel
1. Push this folder to a GitHub repo.
2. vercel.com -> Add New -> Project -> import the repo. Vercel detects FastAPI from `app.py`; click Deploy.
   (CLI alternative: `npm i -g vercel` then `vercel --prod` inside this folder.)
3. Open the URL Vercel gives you. Check `/health`, `/options`, `/docs` and make a prediction on the page.

`app.py` is the Vercel entrypoint, `vercel.json` removes training data/tests from the bundle, `public/` holds the website.

Deployed URL: _paste here after deploying_
