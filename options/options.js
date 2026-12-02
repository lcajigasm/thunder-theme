import { DEFAULTS, PRESETS, normalize, fontStack, presetSettings, matchingPreset } from "../shared/settings.js";

const SWATCHES = ["#187df6", "#0f6cbd", "#8e5cf7", "#e34d9c", "#ef4444", "#f08a24", "#eab308", "#22a35a", "#14a3b8", "#6b7280"];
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

/** The experiment API (missing if the page is opened outside Thunderbird). */
const api = browser.ThunderTheme;

let current = { ...DEFAULTS };
/** Thunderbird's window layout (preferences), or null if unavailable. */
let layout = null;
let saveTimer = 0;
/** Last settings this page wrote, to tell its own changes from others. */
let lastSaved = "";

async function load() {
  try {
    const { settings = {} } = await browser.storage.local.get("settings");
    current = normalize(settings);
  } catch {
    current = { ...DEFAULTS };
  }
  try {
    layout = (await api?.getLayout?.()) || null;
  } catch (e) {
    console.error(e);
  }
  render();
}

// ------------------------------------------------------------ Status line

/** Short message under the preview, with an optional action (Undo). */
function flash(text, action) {
  const saved = document.getElementById("saved");
  saved.replaceChildren(document.createTextNode(text));
  if (action) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "link";
    b.textContent = action.label;
    b.addEventListener("click", () => {
      saved.textContent = "";
      action.run();
    });
    saved.append(" ", b);
  }
  clearTimeout(saved._t);
  saved._t = setTimeout(() => (saved.textContent = ""), action ? 8000 : 1600);
}

function save(text = msg("optSaved", "Saved"), action) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    current = normalize(current);
    try {
      lastSaved = JSON.stringify(current);
      await browser.storage.local.set({ settings: current });
      flash(text, action);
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

async function setLayout(values) {
  if (!api?.setLayout) return;
  try {
    layout = await api.setLayout(values);
  } catch (e) {
    console.error(e);
  }
  render();
  refreshRecommended();
}

// ------------------------------------------------------------ Rendering

function formatOutput(key, value) {
  if (key === "bodySize") return `${value} px`;
  if (key === "readingWidth") return Number(value) ? `${value} px` : msg("valFull", "Full");
  if (key === "lineHeight") return (Number(value) / 100).toFixed(2);
  return String(value);
}

const PREVIEW_KEYS = [
  "avatarShape", "avatarColors", "selection", "unread", "chipShape", "corners", "darkPalette",
  "flagColor", "sidebarIcons", "sidebarStyle", "folderSelection", "folderCounts", "conversationOrder",
  "conversationStyle",
];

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

  // Thunderbird layout (hidden when the page runs without the experiment).
  document.getElementById("layout-section").hidden = !layout;
  document.querySelector('#nav a[href="#h-layout"]').hidden = !layout;
  for (const row of document.querySelectorAll(".tb-only")) row.hidden = !layout;
  for (const input of document.querySelectorAll("input[type=checkbox][data-layout]")) {
  input.addEventListener("change", () => {
    const value = input.checked ? input.dataset.on ?? 1 : input.dataset.off ?? 0;
    setLayout({ [input.dataset.layout]: Number(value) });
  });
}

for (const seg of document.querySelectorAll(".segmented[data-layout]")) {
    for (const btn of seg.querySelectorAll("button")) {
      btn.setAttribute("aria-pressed", String(Number(btn.value) === layout?.[seg.dataset.layout]));
    }
  }
  for (const input of document.querySelectorAll("input[type=checkbox][data-layout]")) {
    input.checked = layout?.[input.dataset.layout] === Number(input.dataset.on ?? 1);
  }

  // Options that only matter when another one is on.
  for (const row of document.querySelectorAll("[data-depends], [data-depends-layout]")) {
    let off = false;
    if (row.dataset.depends) off = !current[row.dataset.depends];
    if (row.dataset.dependsLayout) {
      const [key, value] = row.dataset.dependsLayout.split(":");
      off = layout?.[key] !== Number(value);
    }
    row.classList.toggle("disabled", off);
    for (const control of row.querySelectorAll("input, button")) control.disabled = off;
  }

  // Style gallery: the preset the settings match, if any.
  const preset = matchingPreset(current);
  for (const look of document.querySelectorAll(".look")) {
    look.setAttribute("aria-pressed", String(look.dataset.preset === preset));
  }
  document.getElementById("custom-badge").hidden = !!preset;

  // Live preview
  for (const pv of document.querySelectorAll(".preview")) {
    pv.style.setProperty("--pv-accent", accent);
    pv.style.setProperty("--pv-font", fontStack(current));
    pv.dataset.avatars = current.avatars ? "on" : "off";
    pv.dataset.separators = current.separators ? "on" : "off";
    pv.dataset.showEmail = current.showEmail ? "on" : "off";
    pv.dataset.foldQuotes = current.foldQuotes ? "on" : "off";
    pv.dataset.unreadAccent = current.unreadAccent ? "on" : "off";
    for (const key of PREVIEW_KEYS) pv.dataset[key] = current[key];
  }
  document.documentElement.dataset.darkPalette = current.darkPalette;
  for (const date of document.querySelectorAll("#preview-conv .pv-date")) {
    date.textContent = msg(current.dateStyle === "absolute" ? date.dataset.abs : date.dataset.rel);
  }
  const conv = document.getElementById("preview-conv");
  conv.style.setProperty("--pv-body-size", `${current.bodySize}px`);
  conv.style.setProperty("--pv-line-height", String(current.lineHeight / 100));
}

// ------------------------------------------------------------ Controls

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

for (const input of document.querySelectorAll("input[type=checkbox][data-layout]")) {
  input.addEventListener("change", () => {
    const value = input.checked ? input.dataset.on ?? 1 : input.dataset.off ?? 0;
    setLayout({ [input.dataset.layout]: Number(value) });
  });
}

for (const seg of document.querySelectorAll(".segmented[data-layout]")) {
  seg.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn && !btn.disabled) setLayout({ [seg.dataset.layout]: Number(btn.value) });
  });
}

/** Restores a snapshot of the settings and the layout (Undo). */
function restore(snapshot) {
  current = normalize(snapshot.settings);
  render();
  save();
  if (snapshot.layout) setLayout(snapshot.layout);
}

const snapshot = () => ({ settings: { ...current }, layout: layout && { ...layout } });

// Style gallery
for (const look of document.querySelectorAll(".look")) {
  look.addEventListener("click", () => {
    const name = look.dataset.preset;
    const before = snapshot();
    current = presetSettings(name, current);
    render();
    save(msg("lookApplied", "Style applied"), { label: msg("optUndo", "Undo"), run: () => restore(before) });
    if (layout && PRESETS[name].layout) setLayout(PRESETS[name].layout);
  });
}

document.getElementById("reset").addEventListener("click", () => {
  const before = snapshot();
  current = { ...DEFAULTS };
  render();
  save(msg("optResetDone", "Defaults restored"), { label: msg("optUndo", "Undo"), run: () => restore(before) });
});

// ------------------------------------------------------------ Backup

document.getElementById("export").addEventListener("click", () => {
  const data = {
    app: "thunder-theme",
    version: browser.runtime.getManifest().version,
    settings: normalize(current),
    ...(layout ? { layout } : {}),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "thunder-theme-settings.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const importFile = document.getElementById("import-file");
document.getElementById("import").addEventListener("click", () => importFile.click());
importFile.addEventListener("change", async () => {
  const file = importFile.files?.[0];
  importFile.value = "";
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    data = null;
  }
  if (data?.app !== "thunder-theme" || typeof data.settings !== "object" || !data.settings) {
    flash(msg("optImportError", "That file doesn't contain Thunder Theme settings"));
    return;
  }
  const before = snapshot();
  current = normalize(data.settings);
  render();
  save(msg("optImported", "Settings imported"), { label: msg("optUndo", "Undo"), run: () => restore(before) });
  if (layout && data.layout && typeof data.layout === "object") setLayout(data.layout);
});

// ------------------------------------------------------------ Search and navigation

const search = document.getElementById("search");
search.addEventListener("input", () => {
  const q = search.value.trim().toLocaleLowerCase();
  let any = false;
  for (const section of document.querySelectorAll(".settings > section:not([data-search-skip])")) {
    if (section.hidden && section.id === "layout-section" && !layout) continue;
    const title = section.querySelector("h2")?.textContent.toLocaleLowerCase() || "";
    const rows = [...section.querySelectorAll(".row, .look")];
    let visible = 0;
    for (const row of rows) {
      const match = !q || title.includes(q) || row.textContent.toLocaleLowerCase().includes(q);
      row.classList.toggle("filtered", !match);
      if (match) visible++;
    }
    section.classList.toggle("filtered", visible === 0);
    if (visible) any = true;
  }
  document.getElementById("no-results").hidden = any;
});

// Highlights the section in view in the navigation chips.
const navLinks = [...document.querySelectorAll("#nav a")];
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const id = entry.target.querySelector("h2")?.id;
      for (const a of navLinks) a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
    }
  },
  { rootMargin: "-20% 0px -70% 0px" }
);
for (const section of document.querySelectorAll(".settings > section")) observer.observe(section);
for (const a of navLinks) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelector(a.getAttribute("href"))?.closest("section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

// ------------------------------------------------------------ Recommended settings

// Recommended Thunderbird settings (cards view, 3 rows, name only, threaded).
const recommend = document.getElementById("recommend");
function showRecommended(state) {
  if (!Array.isArray(state)) return;
  const missing = state.filter((p) => !p.ok).map((p) => p.name);
  for (const li of document.querySelectorAll("#recommend-list li")) li.hidden = !missing.includes(li.dataset.pref);
  recommend.hidden = missing.length === 0;
}
function refreshRecommended() {
  api?.getRecommendedSettings?.().then(showRecommended, (e) => console.error(e));
}
document.getElementById("apply-recommended").addEventListener("click", async () => {
  try {
    showRecommended(await api.applyRecommendedSettings());
    layout = (await api.getLayout?.()) || layout;
    render();
    flash(msg("optApplied", "Applied"));
  } catch (e) {
    console.error(e);
  }
});
refreshRecommended();

// Keeps the page in sync if the settings change elsewhere (another window).
browser.storage.onChanged.addListener((changes) => {
  if (!changes.settings?.newValue) return;
  const next = normalize(changes.settings.newValue);
  if (JSON.stringify(next) === lastSaved) return;
  if (JSON.stringify(next) !== JSON.stringify(normalize(current))) {
    current = next;
    render();
  }
});

load();
