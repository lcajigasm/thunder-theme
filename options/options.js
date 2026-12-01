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

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    current = normalize(current);
    try {
      await browser.storage.local.set({ settings: current });
      const saved = document.getElementById("saved");
      saved.hidden = false;
      clearTimeout(saved._t);
      saved._t = setTimeout(() => (saved.hidden = true), 1500);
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
  if (key === "readingWidth") return Number(value) ? `${value} px` : msg("valFull", "Completo");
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

  // Live preview
  const pv = document.getElementById("preview");
  pv.style.setProperty("--pv-accent", accent);
  pv.style.setProperty("--pv-font", fontStack(current));
  pv.dataset.avatars = current.avatars ? "on" : "off";
  pv.dataset.avatarShape = current.avatarShape;
  pv.dataset.selection = current.selection;
  pv.dataset.unread = current.unread;
  pv.dataset.separators = current.separators ? "on" : "off";
  pv.dataset.chipShape = current.chipShape;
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
    if (btn) set(seg.dataset.key, btn.value);
  });
}

document.getElementById("reset").addEventListener("click", () => {
  current = { ...DEFAULTS };
  render();
  save();
});

load();
