import { DEFAULTS, normalize, fontStack } from "../shared/settings.js";

const SWATCHES = ["#187df6", "#8e5cf7", "#e34d9c", "#ef4444", "#f08a24", "#eab308", "#22a35a", "#14a3b8", "#6b7280"];
const msg = (key, fallback = "") => {
  try {
    return browser.i18n.getMessage(key) || fallback;
  } catch {
    return fallback;
  }
};

for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = msg(el.dataset.i18n, el.textContent);
for (const el of document.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = msg(el.dataset.i18nPlaceholder);
for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", msg(el.dataset.i18nAria));
document.documentElement.lang = browser.i18n.getUILanguage?.() || "en";
document.getElementById("version").textContent = browser.runtime.getManifest().version;

let current = { ...DEFAULTS };
let saveTimer = 0;

async function load() {
  try {
    const { settings = {} } = await browser.storage.local.get("settings");
    current = normalize(settings);
  } catch {
    current = { ...DEFAULTS };
  }
  render();
}

function flash(text) {
  const saved = document.getElementById("saved");
  saved.textContent = text;
  clearTimeout(saved._t);
  saved._t = setTimeout(() => (saved.textContent = ""), 1600);
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    current = normalize(current);
    try {
      await browser.storage.local.set({ settings: current });
      flash(msg("optSaved", "Saved"));
    } catch (e) {
      console.error(e);
    }
  }, 150);
}

function set(key, value) {
  current[key] = value;
  render();
  save();
}

function formatOutput(key, value) {
  if (key === "bodySize") return `${value} px`;
  if (key === "readingWidth") return Number(value) ? `${value} px` : msg("valFull", "Full");
  return String(value);
}

function render() {
  const accent = current.systemAccent ? "AccentColor" : current.accent;
  document.documentElement.style.setProperty("--accent", accent);

  for (const input of document.querySelectorAll("input[data-key]")) {
    const key = input.dataset.key;
    if (input.type === "checkbox") input.checked = !!current[key];
    else if (document.activeElement !== input) input.value = current[key];
  }
  for (const out of document.querySelectorAll("output[data-for]")) {
    out.textContent = formatOutput(out.dataset.for, current[out.dataset.for]);
  }
  for (const seg of document.querySelectorAll(".segmented[data-key]")) {
    for (const btn of seg.querySelectorAll("button")) {
      btn.setAttribute("aria-pressed", String(btn.value === current[seg.dataset.key]));
    }
  }
  for (const btn of document.querySelectorAll("#swatches button")) {
    btn.setAttribute("aria-pressed", String(!current.systemAccent && btn.dataset.color === current.accent.toLowerCase()));
  }
  document.getElementById("swatches").classList.toggle("disabled", current.systemAccent);

  // Options that only matter when another one is on.
  for (const row of document.querySelectorAll("[data-depends]")) {
    const off = !current[row.dataset.depends];
    row.classList.toggle("disabled", off);
    for (const control of row.querySelectorAll("input, button")) control.disabled = off;
  }

  // Live preview
  for (const pv of document.querySelectorAll(".preview")) {
    pv.style.setProperty("--pv-accent", accent);
    pv.style.setProperty("--pv-font", fontStack(current));
    pv.dataset.avatars = current.avatars ? "on" : "off";
    pv.dataset.avatarShape = current.avatarShape;
    pv.dataset.avatarColors = current.avatarColors;
    pv.dataset.selection = current.selection;
    pv.dataset.unread = current.unread;
    pv.dataset.separators = current.separators ? "on" : "off";
    pv.dataset.chipShape = current.chipShape;
    pv.dataset.showEmail = current.showEmail ? "on" : "off";
    pv.dataset.foldQuotes = current.foldQuotes ? "on" : "off";
  }
  for (const date of document.querySelectorAll("#preview-conv .pv-date")) {
    date.textContent = msg(current.dateStyle === "absolute" ? date.dataset.abs : date.dataset.rel);
  }
  document.getElementById("preview-conv").style.setProperty("--pv-body-size", `${current.bodySize}px`);
}

// Accent swatches
const swatches = document.getElementById("swatches");
const picker = swatches.querySelector("input[type=color]");
for (const color of SWATCHES) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.color = color;
  b.style.setProperty("--c", color);
  b.title = color;
  b.setAttribute("aria-label", color);
  b.addEventListener("click", () => {
    current.systemAccent = false;
    set("accent", color);
  });
  swatches.insertBefore(b, picker);
}

for (const input of document.querySelectorAll("input[data-key]")) {
  const key = input.dataset.key;
  input.addEventListener(input.type === "checkbox" ? "change" : "input", () => {
    if (input.type === "checkbox") set(key, input.checked);
    else if (input.type === "range") set(key, Number(input.value));
    else if (input.type === "color") {
      current.systemAccent = false;
      set(key, input.value);
    } else set(key, input.value);
  });
}

for (const seg of document.querySelectorAll(".segmented[data-key]")) {
  seg.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn && !btn.disabled) set(seg.dataset.key, btn.value);
  });
}

document.getElementById("reset").addEventListener("click", () => {
  current = { ...DEFAULTS };
  render();
  save();
});

// Recommended Thunderbird settings (cards view, 3 rows, name only, threaded).
const recommend = document.getElementById("recommend");
function showRecommended(state) {
  if (!Array.isArray(state)) return;
  const missing = state.filter((p) => !p.ok).map((p) => p.name);
  for (const li of document.querySelectorAll("#recommend-list li")) li.hidden = !missing.includes(li.dataset.pref);
  recommend.hidden = missing.length === 0;
}
document.getElementById("apply-recommended").addEventListener("click", async () => {
  try {
    showRecommended(await browser.ThunderTheme.applyRecommendedSettings());
    flash(msg("optApplied", "Applied"));
  } catch (e) {
    console.error(e);
  }
});
browser.ThunderTheme?.getRecommendedSettings?.().then(showRecommended, (e) => console.error(e));

load();
