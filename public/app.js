// Website <-> FastAPI: GET /options fills the form, POST /predict returns the estimate.
const $ = (id) => document.getElementById(id);
const form = $("car-form"), result = $("result"), submit = $("submit"), formError = $("form-error");
let opts = null;

const pkr = (n) => "PKR " + Number(n).toLocaleString("en-PK");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SEDAN = '<svg viewBox="0 0 44 22" fill="currentColor" aria-hidden="true"><path d="M2 15c0-3 1-4 4-5l6-5c1-1 3-2 5-2h10c2 0 4 1 5 2l5 5c3 1 5 2 5 4v2H2z"/><circle cx="12" cy="17" r="4" fill="#fff" stroke="currentColor" stroke-width="2.5"/><circle cx="34" cy="17" r="4" fill="#fff" stroke="currentColor" stroke-width="2.5"/></svg>';
const HATCH = '<svg viewBox="0 0 44 22" fill="currentColor" aria-hidden="true"><path d="M3 15c0-3 1-4 4-5l5-5c1-1 3-2 5-2h8c3 0 5 1 6 3l5 5c2 1 4 2 4 4v2H3z"/><circle cx="13" cy="17" r="4" fill="#fff" stroke="currentColor" stroke-width="2.5"/><circle cx="33" cy="17" r="4" fill="#fff" stroke="currentColor" stroke-width="2.5"/></svg>';
const KIND = { "Alto": ["Hatchback", HATCH], "Mehran VXR": ["Hatchback", HATCH], "Cultus VXR": ["Hatchback", HATCH],
               "City IVTEC": ["Sedan", SEDAN], "Civic": ["Sedan", SEDAN], "Corolla GLI": ["Sedan", SEDAN] };

function syncOutputs() {
  $("year-out").textContent = $("year").value;
  $("km-out").textContent = Number($("km").value).toLocaleString("en-PK") + " km";
}

async function loadOptions() {
  try {
    const res = await fetch("/options");
    if (!res.ok) throw new Error("options " + res.status);
    opts = await res.json();
    $("cars").innerHTML = opts.models.map((m, i) => {
      const [kind, icon] = KIND[m] || ["Car", HATCH];
      return `<div class="car"><input type="radio" name="model" id="m${i}" value="${esc(m)}"${i === 0 ? " checked" : ""}>
        <label for="m${i}">${icon}<b>${esc(m)}</b><small>${kind}</small></label></div>`;
    }).join("");
    $("year").min = opts.year_min; $("year").max = opts.year_max;
    $("km").min = opts.km_min; $("km").max = opts.km_max;
    syncOutputs();
    $("accuracy").textContent =
      `Aam taur par andaza taqreeban ±${opts.typical_error_lakh.toFixed(2)} lakh ghalat ho sakta hai (test MAE), R² ${opts.test_r2}. ` +
      `Yeh sirf rehnumai hai, asli qeemat nahi.`;
    submit.disabled = false;
  } catch (e) {
    $("cars").innerHTML = "";
    formError.hidden = false;
    formError.textContent = "Cars ki list load nahi hui. Page reload karo; agar phir bhi na ho to API chal nahi rahi.";
  }
}

function countUp(el, to) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = pkr(to); return; }
  const t0 = performance.now(), dur = 700;
  (function step(t) {
    const p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
    el.textContent = pkr(Math.round(to * e));
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

function showResult(r) {
  const car = `${form.model.value} · ${$("year").value} · ${Number($("km").value).toLocaleString("en-PK")} km · ${form.fuel.value}`;
  result.innerHTML = `
    <div class="plate"><p class="label">${esc(car)}</p><p class="price" id="price">${pkr(r.estimate)}</p>
      <p class="lakh">taqreeban ${r.estimate_lakh.toFixed(2)} lakh · 2020 ke data ke hisab se</p></div>
    <p class="era">ⓘ 2020 ke OLX ads par based andaza. Aaj ki asli qeemat is se zyada ho sakti hai.</p>
    <div class="today">
      <h3>Aaj ke bazar ke hisab se <span class="approx">andaza</span></h3>
      <p class="today-price" id="today-price"></p>
      <div class="slider">
        <div class="slider-top"><label for="infl">2020 se ab tak qeemat mein izafa</label><output id="infl-out">50%</output></div>
        <input id="infl" type="range" min="0" max="100" step="5" value="50">
      </div>
      <p class="today-note">Yeh model ka hissa nahi, mehngai ka alag se lagaya gaya andaza hai. Kai reports mein alag alag gaariyon ki used qeemat 2020 ke baad taqreeban 25% se 75% tak barhi batayi gayi hai, isliye slider apne hisab se badal sakte ho.</p>
    </div>
    <div class="detail"><h3>Mumkin range</h3>
      <div class="bar" aria-hidden="true"><span></span><i></i></div>
      <div class="nums"><span>${pkr(r.range_low)}</span><span>${pkr(r.range_high)}</span></div>
      <p>Pehle na dekhi gayi gaariyon par model ka andaza average ${r.typical_error_lakh.toFixed(2)} lakh se ghalat nikla, isliye asli qeemat is se oopar neeche ho sakti hai.</p></div>
    ${r.warning ? `<div class="warning" role="note"><strong>Ehtiyat:</strong> ${esc(r.warning)}</div>` : ""}`;
  countUp($("price"), r.estimate);
  const infl = $("infl");
  const showToday = () => {
    const pct = Number(infl.value);
    $("infl-out").textContent = pct + "%";
    const v = Math.round(r.estimate * (1 + pct / 100));
    $("today-price").textContent = pkr(v) + "  (taqreeban " + (v / 100000).toFixed(2) + " lakh)";
  };
  infl.addEventListener("input", showToday);
  showToday();
}

form.addEventListener("input", (e) => { if (e.target.type === "range") syncOutputs(); });

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  formError.hidden = true;
  submit.disabled = true;
  submit.innerHTML = '<span class="spinner"></span>Hisab ho raha hai…';
  try {
    const res = await fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: form.model.value, year: Number($("year").value), km: Number($("km").value), fuel: form.fuel.value }),
    });
    if (res.status === 422) throw new Error("Car ki details check karo (year 2005-2018, mileage 1,000-300,000 km).");
    if (!res.ok) throw new Error("Service mein masla aaya. Thori der baad dobara try karo.");
    showResult(await res.json());
  } catch (e) {
    formError.textContent = e.message || "Service tak pahunch nahi paye. Internet check karo.";
    formError.hidden = false;
  } finally {
    submit.disabled = false;
    submit.textContent = "Qeemat maloom karo";
  }
});

loadOptions();

// ---- HORN: the yellow car honks (sound is made in the browser, no audio file) ----
// Browsers block sound until the visitor clicks/taps/presses a key once, so the horn starts after that.
let audioCtx = null, soundUnlocked = false;
function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}
function honk() {
  const ctx = getCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 1600;
  filter.connect(ctx.destination);
  [0, 0.3].forEach((offset) => {                 // two short beeps: pip-pip
    [440, 554].forEach((freq) => {               // two notes together, like a real car horn
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sawtooth"; osc.frequency.value = freq;
      const s = t0 + offset;
      gain.gain.setValueAtTime(0.0001, s);
      gain.gain.exponentialRampToValueAtTime(0.09, s + 0.02);
      gain.gain.setValueAtTime(0.09, s + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.24);
      osc.connect(gain); gain.connect(filter);
      osc.start(s); osc.stop(s + 0.26);
    });
  });
}
function unlockSound() { soundUnlocked = true; getCtx(); }
["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, unlockSound, { once: true }));

const roadCar = document.querySelector(".road .car");
if (roadCar) {
  roadCar.addEventListener("click", honk);                                   // click the car to honk
  roadCar.addEventListener("animationiteration", () => { if (soundUnlocked) honk(); });  // honk each time it drives in
}
