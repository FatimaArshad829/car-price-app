<div align="center">

# 🚗 Used Car Price Estimator

**A machine learning web app that estimates the asking price of popular used cars in Pakistan.**

Linear Regression model (Lab 06) → saved with `joblib` → served by **FastAPI** → used from a clean **HTML/CSS/JS** website → deployed on **Vercel**.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?logo=vercel&logoColor=white)
![Tests](https://img.shields.io/badge/tests-8%20passing-2ea44f)

### 🔗 [Live demo → YOUR-VERCEL-LINK-HERE](https://car-price-app-dusky.vercel.app/)

</div>

---

## ✨ Features

- **Instant estimates** in PKR for six popular cars: Alto, Mehran VXR, Cultus VXR, City IVTEC, Civic and Corolla GLI
- **Simple inputs:** car, fuel (Petrol / CNG), model year and mileage
- **Honest results:** shows a likely price range based on the model's real test error, not just one number
- **Smart cautions:** warns when a car/fuel combination has very little training data (for example Civic on CNG)
- **Validated API:** wrong or out-of-range input gets a clear `422` error instead of a wrong answer
- **Responsive UI** that works on phones and laptops
- **Automated tests** for good and bad requests

## ✅ Lab 07 requirements

| Lab task | Where it is done |
|---|---|
| Save the model created in Lab 06 | `training/train_model.py` → `saved-model/model.joblib` (+ metadata, input schema, metrics) |
| Create a small front end | `public/index.html`, `styles.css`, `app.js` |
| Create a FastAPI service | `backend/main.py` with `/health`, `/options`, `/predict` |
| Use the model to return predictions on the front end | `app.js` calls `POST /predict` and shows the price |
| Deploy application and model on a server | Vercel (see the Deployment section below) |
| Submit the URL and all code | This repository + the live link above |

## 🖼️ Screenshots

<div align="center">
<img src="screenshot.png" alt="Desktop view" width="640">
&nbsp;
<img src="screenshot-mobile.png" alt="Mobile view" width="190">
<br><sub>Desktop and mobile views of the estimator</sub>
</div>

## 🧠 The model

| | |
|---|---|
| **Algorithm** | Multiple Linear Regression (`scikit-learn`) |
| **Target** | `Price_lakh` (1 lakh = 100,000 PKR) |
| **Features** | `Age` (2020 − year), `KM_k` (mileage in thousands), `CNG` (0/1), car model (one-hot, Alto as baseline) |
| **Training data** | 3,828 cleaned OLX Pakistan ads |
| **Split** | 80 % train / 20 % test, `random_state=42` |

**Test-set performance**

| MAE | RMSE | R² |
|---|---|---|
| 1.24 lakh | 1.83 lakh | 0.897 |

In plain words: on cars the model had never seen, its estimate was off by about **1.24 lakh (PKR 124,000)** on average, and it explains about **90 %** of the variation in prices.

The one-hot encoder and the regression are bundled in a single scikit-learn `Pipeline`, so the API only needs plain values (car name, year, km, fuel) and never repeats the encoding code.

## 🏗️ System architecture

```mermaid
flowchart LR
    U([User]) --> W["Website<br/>public/ · HTML · CSS · JS"]
    W -- "GET /options<br/>POST /predict" --> F["FastAPI<br/>backend/main.py"]
    F --> V["Validation<br/>Pydantic schemas"]
    V --> S["Prediction service<br/>backend/service.py"]
    S --> M[("sklearn Pipeline<br/>model.joblib")]
    M --> S --> F --> W
```

**What happens on one click of "Get estimate"**

```mermaid
sequenceDiagram
    participant B as Browser (app.js)
    participant A as FastAPI
    participant P as Pydantic
    participant S as service.py
    participant M as Pipeline (joblib)
    B->>A: POST /predict {model, year, km, fuel}
    A->>P: validate types and ranges
    P-->>A: ok (or 422 error)
    A->>S: predict(model, year, km, fuel)
    S->>S: Age = 2020 − year, KM_k = km / 1000, CNG = 0/1
    S->>M: predict(features)
    M-->>S: price in lakh
    S-->>A: estimate, range, optional warning
    A-->>B: JSON response
    B->>B: show PKR price, range and notes
```

**Design decisions**
- The model is loaded **once** at server start, not on every request.
- The one-hot encoder is **inside** the saved pipeline, so training and serving cannot drift apart.
- Input is validated before it reaches the model, so a bad request returns a clear `422`, never a wrong price.
- The website gets its car list from `/options`, so the form always matches what the model knows.

## 🔌 API

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/health` | Is the service and model up? |
| `GET` | `/options` | Cars, fuels, allowed year/km range, model accuracy (used to build the form) |
| `POST` | `/predict` | Returns the price estimate |
| `GET` | `/docs` | Interactive Swagger documentation |

**Request**
```json
POST /predict
{ "model": "Civic", "year": 2014, "km": 85000, "fuel": "Petrol" }
```

**Response**
```json
{
  "estimate": 1836015,
  "estimate_lakh": 18.36,
  "currency": "PKR",
  "range_low": 1711695,
  "range_high": 1960335,
  "typical_error_lakh": 1.2432,
  "warning": null
}
```

**Allowed values:** `model` ∈ Alto, City IVTEC, Civic, Corolla GLI, Cultus VXR, Mehran VXR · `year` 2005–2018 · `km` 1,000–300,000 · `fuel` ∈ Petrol, CNG

### 🧪 API playground

**Option 1: Swagger UI (no code, easiest).** Open `https://YOUR-VERCEL-LINK-HERE/docs`, click **POST /predict → Try it out**, edit the JSON and press **Execute**. A second view is at `/redoc`.

**Option 2: curl**
```bash
curl -X POST https://YOUR-VERCEL-LINK-HERE/predict \
  -H "Content-Type: application/json" \
  -d '{"model":"Civic","year":2014,"km":85000,"fuel":"Petrol"}'
```

**Option 3: PowerShell (Windows)**
```powershell
Invoke-RestMethod -Method Post -Uri "https://YOUR-VERCEL-LINK-HERE/predict" `
  -ContentType "application/json" `
  -Body '{"model":"Civic","year":2014,"km":85000,"fuel":"Petrol"}'
```

**Option 4: Python**
```python
import requests

r = requests.post("https://YOUR-VERCEL-LINK-HERE/predict",
                  json={"model": "Alto", "year": 2014, "km": 85000, "fuel": "Petrol"})
print(r.json()["estimate"])   # 942704
```

**Option 5: JavaScript**
```javascript
const res = await fetch("/predict", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ model: "Alto", year: 2014, km: 85000, fuel: "Petrol" }),
});
console.log((await res.json()).estimate);
```

**Sample inputs to try**

| Car | Year | Mileage | Fuel | Estimate (PKR) |
|---|---|---|---|---|
| Alto | 2014 | 85,000 km | Petrol | 942,704 |
| Civic | 2014 | 85,000 km | Petrol | 1,836,015 |
| Civic | 2016 | 60,000 km | Petrol | 2,001,147 |
| Cultus VXR | 2017 | 30,000 km | Petrol | 1,236,785 |
| Mehran VXR | 2012 | 90,000 km | CNG | 493,310 |

**What a bad request looks like** (year outside 2005–2018 → HTTP `422`, shortened):
```json
{ "detail": [ { "loc": ["body", "year"], "msg": "Input should be greater than or equal to 2005" } ] }
```

## 📁 Project structure

```
├── app.py                  # Vercel entrypoint (imports the FastAPI app)
├── vercel.json             # keeps data/tests out of the deployed bundle
├── backend/
│   ├── main.py             # routes: /health  /options  /predict
│   ├── schemas.py          # request and response models (Pydantic)
│   ├── service.py          # loads the model once, predicts, adds cautions
│   └── tests/test_api.py   # 8 API tests
├── public/                 # the website: index.html, styles.css, app.js
├── saved-model/            # model.joblib, metadata.json, input_schema.json, metrics.json
├── training/train_model.py # trains the Lab 06 model and saves it
├── data/                   # pakistan_used_cars_clean.csv
├── requirements.txt        # runtime dependencies
├── requirements-dev.txt    # + pytest, httpx
├── screenshot.png          # images used in this README
└── screenshot-mobile.png
```

## 🚀 Run it locally

```bash
git clone https://github.com/FatimaArshad829/car-price-app.git
cd car-price-app
python -m venv .venv && .venv\Scripts\activate      # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

python training/train_model.py       # optional: retrain and re-save the model
pytest backend/tests -q              # run the 8 tests
uvicorn backend.main:app --reload    # open http://127.0.0.1:8000
```

## ☁️ Deployment (Vercel)

1. Push the repository to GitHub.
2. On [vercel.com](https://vercel.com) choose **Add New → Project** and import the repo.
3. Vercel detects FastAPI from `app.py`. Click **Deploy**.

The website in `public/` is served from Vercel's CDN, and the API runs as a Python serverless function.

## ⚠️ Limitations

- **The data is from 2020-era OLX ads.** Used-car prices in Pakistan have risen since then, so today's real prices are likely **higher** than the estimates. Treat results as a guide, not a quote.
- Only six car models and the year range 2005–2018 are supported.
- Linear Regression assumes a straight-line relationship, so very unusual cars (rare variants, accident history, unusual condition) will be estimated less accurately.
- Fuel/model combinations with few ads (e.g. Civic CNG) are less reliable. The app shows a warning for these.

## 🔭 Ideas for the future

- Retrain on fresh, dated data to correct for price inflation
- Try Ridge/Lasso or Random Forest and compare against the linear baseline
- Add more cars, cities and a body-condition input

## 👩‍💻 Author

**Fatima Arshad** · Software Engineering student (Roll No. 2024-SE-24)
Built for **CS-3105 Machine Learning Lab, Lab 07: Making a Model Useable**.

Data source: OLX Pakistan used-car ads (cleaned dataset provided for the lab).
