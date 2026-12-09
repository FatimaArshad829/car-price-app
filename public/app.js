// Talks to the FastAPI service: GET /options fills the form, POST /predict returns the estimate.
const $ = (id) => document.getElementById(id);
const form = $("car-form"), result = $("result"), submit = $("submit"), formError = $("form-error");
let opts = null;

const pkr = (n) => "PKR " + Number(n).toLocaleString("en-PK");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function loadOptions() {
  try {
    const res = await fetch("/options");
    if (!res.ok) throw new Error("options " + res.status);
    opts = await res.json();
    const sel = $("model");
    sel.innerHTML = opts.models.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join("");
    sel.disabled = false;
    $("year").min = opts.year_min; $("year").max = opts.year_max;
    $("km").min = opts.km_min; $("km").max = opts.km_max;
    $("year-hint").textContent = `${opts.year_min} to ${opts.year_max}`;
    $("km-hint").textContent = `${opts.km_min.toLocaleString()} to ${opts.km_max.toLocaleString()} km`;
    $("accuracy").textContent =
      `Typical error is about ±${opts.typical_error_lakh.toFixed(2)} lakh (test MAE), R² ${opts.test_r2}. ` +
      `Linear Regression model from ML Lab 06. Estimates are guides, not offers.`;
    submit.disabled = false;
  } catch (e) {
    formError.hidden = false;
    formError.textContent = "Could not load the car list. Check that the API is running, then reload this page.";
  }
}

function validate() {
  const year = Number($("year").value), km = Number($("km").value);
  if (!Number.isInteger(year) || year < opts.year_min || year > opts.year_max)
    return `Model year must be between ${opts.year_min} and ${opts.year_max}.`;
  if (!Number.isFinite(km) || km < opts.km_min || km > opts.km_max)
    return `Mileage must be between ${opts.km_min.toLocaleString()} and ${opts.km_max.toLocaleString()} km.`;
  return null;
}

function showResult(r) {
  const car = `${$("model").value} · ${$("year").value} · ${Number($("km").value).toLocaleString()} km · ${form.fuel.value}`;
  const span = r.range_high - r.range_low;
  result.innerHTML = `
    <div class="plate">
      <p class="label">${esc(car)}</p>
      <p class="price">${pkr(r.estimate)}</p>
      <p class="lakh">about ${r.estimate_lakh.toFixed(2)} lakh</p>
    </div>
    <div class="detail">
      <h2>Likely range</h2>
      <div class="range-bar" aria-hidden="true"><span></span></div>
      <div class="range-nums"><span>${pkr(r.range_low)}</span><span>${pkr(r.range_high)}</span></div>
      <p>Past predictions on unseen cars were off by about ${r.typical_error_lakh.toFixed(2)} lakh on average, so the real asking price can be higher or lower.</p>
    </div>
    ${r.warning ? `<div class="warning" role="note"><strong>Be careful with this one.</strong> ${esc(r.warning)}</div>` : ""}`;
}

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  formError.hidden = true;
  const problem = validate();
  if (problem) { formError.textContent = problem; formError.hidden = false; return; }

  submit.disabled = true;
  submit.innerHTML = '<span class="spinner"></span>Estimating…';
  try {
    const res = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: $("model").value,
        year: Number($("year").value),
        km: Number($("km").value),
        fuel: form.fuel.value,
      }),
    });
    if (res.status === 422) {
      const d = await res.json();
      const first = d.detail && d.detail[0];
      throw new Error(first ? `Please check "${first.loc[first.loc.length - 1]}": ${first.msg}.` : "Please check the car details.");
    }
    if (!res.ok) throw new Error("The estimate service had a problem. Please try again in a moment.");
    showResult(await res.json());
  } catch (e) {
    formError.textContent = e.message || "Could not reach the service. Check your connection and try again.";
    formError.hidden = false;
  } finally {
    submit.disabled = false;
    submit.textContent = "Get estimate";
  }
});

loadOptions();
