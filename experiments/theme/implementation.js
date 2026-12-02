/* global ChromeUtils, Services, Ci, Cc */
// Parte privilegiada de Thunder Theme.
//
// 1. Inyecta las hojas de estilo del tema en los documentos internos de
//    Thunderbird (ventana principal, lista de mensajes, cabecera del mensaje,
//    resumen de varios mensajes). La extensión le pasa el CSS ya leído.
// 2. Al seleccionar un hilo contraído muestra su último mensaje en vez del
//    resumen nativo, para que la vista de conversación se abra sola.
// 3. Devuelve todos los mensajes de una conversación (Gloda, con el hilo de la
//    carpeta como alternativa), incluidos los enviados.
// 4. Marca la cabecera nativa del mensaje cuando se está mostrando una
//    conversación, para compactarla.
//
// Depende de la estructura interna de Thunderbird (about:3pane, about:message).
// Si cambia, los estilos simplemente no casan y todo sigue funcionando.

"use strict";

var { ExtensionCommon } = ChromeUtils.importESModule(
  "resource://gre/modules/ExtensionCommon.sys.mjs"
);
var { setTimeout, clearTimeout } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
var { NetUtil } = ChromeUtils.importESModule("resource://gre/modules/NetUtil.sys.mjs");
// A privileged fetch: a window's fetch would apply CORS, which icon and DNS
// services don't allow.
Cu.importGlobalProperties(["fetch"]);

const STYLE_ID = "thunder-theme-style";
const ROOT_ATTR = "thunder-theme";
const CONV_ATTR = "thunder-theme-conversation";

/** Hojas de cada tipo de documento, dentro del paquete. */
const STYLE_FILES = {
  window: ["chrome/tokens.css", "chrome/window.css"],
  pane: ["chrome/tokens.css", "chrome/pane.css"],
  message: ["chrome/tokens.css", "chrome/message.css"],
  multi: ["chrome/tokens.css", "chrome/multi.css"],
};

function readPackaged(extension, path) {
  const channel = NetUtil.newChannel({
    uri: extension.rootURI.resolve(path),
    loadUsingSystemPrincipal: true,
  });
  const stream = channel.open();
  try {
    return NetUtil.readInputStreamToString(stream, stream.available(), { charset: "UTF-8" });
  } finally {
    stream.close();
  }
}

function loadStyles(extension) {
  const out = {};
  for (const [kind, files] of Object.entries(STYLE_FILES)) {
    out[kind] = files.map((f) => readPackaged(extension, f)).join("\n");
  }
  return out;
}

const TARGETS = {
  window: (url) =>
    url === "chrome://messenger/content/messenger.xhtml" ||
    url === "chrome://messenger/content/messageWindow.xhtml",
  pane: (url) => url === "about:3pane",
  message: (url) => url === "about:message",
  multi: (url) => url === "chrome://messenger/content/multimessageview.xhtml",
};

const DEBUG = Services.prefs.getBoolPref("extensions.thunder-theme.debug", false);
const trace = (...a) => DEBUG && dump(`THUNDER-THEME: ${a.join(" ")}\n`);

let styles = {};
let options = { conversation: true, avatars: true, remotePhotos: "off", vars: {}, attrs: {} };
/** Variables and attributes set on each document, to clean them up. */
let appliedVars = new Set();
let appliedAttrs = new Set();

function applyOptions(doc) {
  const root = doc.documentElement;
  for (const name of appliedVars) if (!(name in (options.vars || {}))) root.style.removeProperty(name);
  for (const name of appliedAttrs) if (!(name in (options.attrs || {}))) root.removeAttribute(name);
  for (const [name, value] of Object.entries(options.vars || {})) {
    if (/^--mt-[\w-]+$/.test(name)) root.style.setProperty(name, String(value));
  }
  for (const [name, value] of Object.entries(options.attrs || {})) {
    if (/^tt-[\w-]+$/.test(name)) root.setAttribute(name, String(value));
  }
}

function clearOptions(doc) {
  const root = doc.documentElement;
  for (const name of appliedVars) root?.style.removeProperty(name);
  for (const name of appliedAttrs) root?.removeAttribute(name);
}
let observing = false;

function kindOf(doc) {
  const url = doc?.documentURI?.replace(/[?#].*$/, "");
  if (!url) return null;
  for (const [kind, test] of Object.entries(TARGETS)) if (test(url)) return kind;
  return null;
}

function applyToDocument(doc) {
  const kind = kindOf(doc);
  if (!kind || !doc.documentElement) return;
  const css = styles[kind];
  trace("apply", kind, doc.documentURI, css ? css.length : 0);
  let style = doc.getElementById(STYLE_ID);
  if (!css) {
    style?.remove();
    doc.documentElement.removeAttribute(ROOT_ATTR);
    return;
  }
  if (!style) {
    style = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
    style.id = STYLE_ID;
  }
  if (style.textContent !== css) style.textContent = css;
  // Al final del documento para ganar a las hojas propias de Thunderbird.
  const parent = doc.head || doc.documentElement;
  if (style.parentNode !== parent || parent.lastElementChild !== style) parent.append(style);
  doc.documentElement.setAttribute(ROOT_ATTR, "true");
  applyOptions(doc);
  if (kind === "message") hookHeader(doc.defaultView);
  if (kind === "pane") {
    patchPane(doc.defaultView);
    if (options.avatars) {
      watchList(doc.defaultView);
      doc.querySelectorAll("#threadTree .card-layout").forEach(decorateRow);
    } else unwatchList(doc.defaultView);
    // @dev-start
    selfTest(doc.defaultView);
    // @dev-end
  }
}

function cleanDocument(doc) {
  clearOptions(doc);
  doc.getElementById(STYLE_ID)?.remove();
  doc.documentElement?.removeAttribute(ROOT_ATTR);
  doc.documentElement?.removeAttribute(CONV_ATTR);
  if (kindOf(doc) === "pane") {
    unpatchPane(doc.defaultView);
    unwatchList(doc.defaultView);
  }
  if (kindOf(doc) === "message") unhookHeader(doc.defaultView);
}

/** Recorre recursivamente las ventanas y sus navegadores internos. */
function* allDocuments() {
  const seen = new Set();
  function* walk(win) {
    if (!win || seen.has(win)) return;
    seen.add(win);
    let doc;
    try {
      doc = win.document;
    } catch {
      return;
    }
    if (!doc) return;
    yield doc;
    for (const browser of doc.querySelectorAll("browser, iframe")) {
      try {
        if (browser.isRemoteBrowser) continue;
        yield* walk(browser.contentWindow);
      } catch {
        // Navegador todavía no listo.
      }
    }
  }
  for (const win of Services.wm.getEnumerator(null)) yield* walk(win);
}

function applyAll() {
  for (const doc of allDocuments()) {
    try {
      applyToDocument(doc);
    } catch (e) {
      console.error("Thunder Theme:", e);
    }
  }
}

const docObserver = {
  observe(doc) {
    try {
      if (!kindOf(doc)) return;
      const win = doc.defaultView;
      const apply = () => {
        try {
          applyToDocument(doc);
        } catch (e) {
          console.error("Thunder Theme:", e);
        }
      };
      // Se aplica en cuanto existe el elemento raíz y otra vez al cargar, por
      // si Thunderbird añade hojas propias después.
      apply();
      win?.addEventListener("DOMContentLoaded", apply, { once: true });
      win?.addEventListener("load", apply, { once: true });
    } catch (e) {
      console.error("Thunder Theme:", e);
    }
  },
};

function startObserving() {
  if (observing) return;
  Services.obs.addObserver(docObserver, "document-element-inserted");
  observing = true;
}

function stopObserving() {
  if (!observing) return;
  Services.obs.removeObserver(docObserver, "document-element-inserted");
  observing = false;
}

// ------------------------------------------------- Selección de hilos

/**
 * Con un hilo contraído seleccionado, Thunderbird muestra un resumen. Aquí se
 * muestra el mensaje más reciente del hilo y la vista de conversación pinta
 * el resto. Las acciones (archivar, borrar…) siguen actuando sobre todo el
 * hilo porque la selección no cambia.
 */
function patchPane(win) {
  const pane = win?.messagePane;
  if (!pane || pane.__thunderThemeOriginal) return;
  const original = pane.displayMessages;
  if (typeof original !== "function") return;
  pane.__thunderThemeOriginal = original;
  pane.displayMessages = function (hdrs = [], ...rest) {
    try {
      if (options.conversation && hdrs.length > 1 && win.threadTree?.selectedIndices?.length === 1) {
        const threadIds = new Set(hdrs.map((h) => `${h.folder?.URI}|${h.threadId}`));
        if (threadIds.size === 1) {
          const latest = hdrs.reduce((a, b) => (b.date > a.date ? b : a));
          return this.displayMessage(latest.folder.getUriForMsg(latest));
        }
      }
    } catch (e) {
      console.error("Thunder Theme:", e);
    }
    return original.call(this, hdrs, ...rest);
  };
}

// ------------------------------------------------- Native header

/** Message ids (Message-ID) known to belong to a multi-message conversation. */
const knownConversations = new Map();

function threadSizeInFolder(hdr) {
  try {
    return hdr.folder.msgDatabase.getThreadContainingMsgHdr(hdr).numChildren;
  } catch {
    return 1;
  }
}

/**
 * Switches the header to conversation mode right when Thunderbird paints the
 * new message's header (onBeforeShowHeaderPane), not before: that way the
 * previous message never changes shape while the next one loads.
 */
function hookHeader(win) {
  if (!win?.gMessageListeners || win.__thunderThemeListener) return;
  const listener = {
    onStartHeaders() {},
    onEndHeaders() {},
    onEndAttachments() {},
    onBeforeShowHeaderPane() {
      try {
        const hdr = win.gMessage;
        const root = win.document.documentElement;
        let on = false;
        if (options.conversation && hdr?.folder) {
          on = knownConversations.get(hdr.messageId) ?? threadSizeInFolder(hdr) > 1;
        }
        root.toggleAttribute(CONV_ATTR, on);
        // Sender colour for the header avatar, the same as in the list.
        const author = hdr?.mime2DecodedAuthor || hdr?.author || "";
        const email = senderParts(author).key;
        if (author) root.style.setProperty("--mt-sender-color", colorOf(email));
        else root.style.removeProperty("--mt-sender-color");
        root.style.removeProperty("--mt-sender-photo");
        root.removeAttribute("tt-sender-photo");
        if (options.remotePhotos !== "off" && email.includes("@")) {
          remoteAvatar(win, email).then((url) => {
            if (!url || win.gMessage !== hdr) return;
            root.style.setProperty("--mt-sender-photo", `url("${url}")`);
            root.setAttribute("tt-sender-photo", "");
          });
        }
      } catch (e) {
        console.error("Thunder Theme:", e);
      }
    },
  };
  win.gMessageListeners.push(listener);
  win.__thunderThemeListener = listener;
}

function unhookHeader(win) {
  win?.document?.documentElement?.style.removeProperty("--mt-sender-color");
  win?.document?.documentElement?.style.removeProperty("--mt-sender-photo");
  win?.document?.documentElement?.removeAttribute("tt-sender-photo");
  const listener = win?.__thunderThemeListener;
  if (!listener) return;
  const i = win.gMessageListeners?.indexOf(listener) ?? -1;
  if (i >= 0) win.gMessageListeners.splice(i, 1);
  delete win.__thunderThemeListener;
}

// ------------------------------------------------- List avatars

const AVATAR_COLORS = ["#5e81f4", "#34a77d", "#e0773c", "#c25bd6", "#d8505f", "#3f9fbf", "#8a7cf0", "#b38a2e"];
const listObservers = new WeakMap();

function senderParts(text) {
  const s = String(text || "").trim();
  const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || m[2], key: m[2].trim().toLowerCase() };
  return { name: s, key: s.toLowerCase() };
}

function initialsOf(name) {
  const base = name.includes("@") ? name.split("@")[0] : name;
  const words = base.replace(/[^\p{L}\p{N} ]+/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

function colorOf(key) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/** Sender address of a list row, from the message (the row may show only the name). */
function rowEmail(row) {
  try {
    const win = row.ownerDocument.defaultView;
    const raw = row.wrappedJSObject || row;
    const index = raw.index ?? row.index;
    const view = win.gDBView || win.wrappedJSObject?.gDBView;
    if (!view || !(index >= 0)) return "";
    const hdr = view.getMsgHdrAt(index);
    const author = hdr?.mime2DecodedAuthor || hdr?.author || "";
    const m = author.match(/<([^>]+)>/) || author.match(/([^\s<>"]+@[^\s<>"]+)/);
    return m ? m[1].trim().toLowerCase() : "";
  } catch {
    return "";
  }
}

function decorateRow(row) {
  if (row?.nodeType !== 1 || !row.classList.contains("card-layout")) return;
  const container = row.querySelector(".card-container");
  if (!container) return;
  let avatar = container.querySelector(":scope > .mt-avatar");
  if ((row.dataset.properties || "").split(" ").includes("dummy")) {
    avatar?.remove();
    return;
  }
  const sender = row.querySelector(".sender")?.textContent || "";
  if (!avatar) {
    avatar = row.ownerDocument.createElement("div");
    avatar.className = "mt-avatar";
    avatar.setAttribute("aria-hidden", "true");
    const status = container.querySelector(":scope > .read-status-column");
    if (status) status.after(avatar);
    else container.prepend(avatar);
  }
  const email = rowEmail(row);
  const state = `${sender}|${email}|${options.remotePhotos}`;
  if (avatar.dataset.state === state) return;
  avatar.dataset.state = state;
  const { name, key } = senderParts(sender);
  avatar.textContent = initialsOf(name);
  // The colour follows the address, as in the header and the conversation.
  avatar.style.setProperty("--mt-avatar-color", colorOf(email || key));
  showPhoto(avatar, null);
  if (options.remotePhotos !== "off" && email) {
    remoteAvatar(row.ownerDocument.defaultView, email).then((url) => {
      if (avatar.dataset.state === state) showPhoto(avatar, url);
    });
  }
}

function showPhoto(avatar, url) {
  if (url) {
    avatar.style.backgroundImage = `url("${url}")`;
    avatar.classList.add("mt-has-photo");
  } else {
    avatar.style.removeProperty("background-image");
    avatar.classList.remove("mt-has-photo");
  }
}

// ------------------------------------------------- Remote avatars (opt-in)

/**
 * Sender pictures from the internet, only when the user turns them on.
 *  - "gravatar": the person's Gravatar (WordPress.com accounts have one
 *    too). Gravatar gets the SHA-256 hash of the address,
 *    never the address itself, and answers 404 when there is no picture.
 *  - "all": also the company logo for mail from organisations: the BIMI logo
 *    the domain publishes in DNS (the verified logo Gmail, Apple Mail and
 *    Yahoo show), or else the site's icon. Only the domain is sent, and never
 *    for personal mail services (gmail.com, outlook.com…).
 * Google and Microsoft account photos need the user to sign in to those
 * services with an app registered there, so they are not available here.
 * Results, including "none", are kept for the session as data: URLs.
 */
const avatarCache = new Map();
const logoCache = new Map();
const avatarQueue = [];
let avatarActive = 0;
const AVATAR_PARALLEL = 4;

const PERSONAL_DOMAINS = new Set(
  (
    "gmail.com googlemail.com outlook.com outlook.es hotmail.com hotmail.es hotmail.co.uk hotmail.fr live.com " +
    "live.com.mx msn.com yahoo.com yahoo.es yahoo.co.uk yahoo.fr ymail.com icloud.com me.com mac.com aol.com " +
    "proton.me protonmail.com pm.me gmx.com gmx.de gmx.net gmx.es web.de mail.com zoho.com yandex.com yandex.ru " +
    "mail.ru fastmail.com hey.com tutanota.com tuta.io orange.fr free.fr laposte.net libero.it qq.com 163.com"
  ).split(" ")
);

// Example and private names (RFC 2606, RFC 6761 and common internal ones).
const RESERVED_DOMAIN = /(^|\.)(example(\.(com|net|org))?|test|invalid|localhost|local|internal|lan|home\.arpa)$/;

function remoteAvatar(win, email) {
  email = String(email || "").trim().toLowerCase();
  if (!email.includes("@") || RESERVED_DOMAIN.test(email.split("@").pop())) return Promise.resolve(null);
  const mode = options.remotePhotos;
  const key = `${mode}|${email}`;
  if (avatarCache.has(key)) return avatarCache.get(key);
  if (avatarCache.size > 3000) avatarCache.clear();
  const promise = queued(() => gravatar(win, email)).then((url) =>
    url || mode !== "all" ? url : companyLogo(win, email.split("@").pop())
  );
  avatarCache.set(key, promise);
  promise.then((url) => trace("photo", email, url ? url.slice(0, 24) : "none"));
  return promise;
}

function queued(task) {
  return new Promise((resolve) => {
    avatarQueue.push({ task, resolve });
    pumpAvatars();
  });
}

function pumpAvatars() {
  while (avatarActive < AVATAR_PARALLEL && avatarQueue.length) {
    const job = avatarQueue.shift();
    avatarActive++;
    Promise.resolve()
      .then(job.task)
      .catch((e) => (trace("photo lookup failed", e), null))
      .then((url) => {
        avatarActive--;
        job.resolve(url || null);
        pumpAvatars();
      });
  }
}

function liveWindow(win) {
  return win && !win.closed ? win : Services.wm.getMostRecentWindow("mail:3pane");
}

async function gravatar(win, email) {
  win = liveWindow(win);
  const digest = await win.crypto.subtle.digest("SHA-256", new win.TextEncoder().encode(email));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return fetchImage(win, `https://gravatar.com/avatar/${hash}?s=96&d=404`);
}

/** Organisational domain: "mail.github.com" → "github.com" (good enough without the PSL). */
function baseDomain(domain) {
  const parts = domain.split(".");
  const two = parts.slice(-2).join(".");
  const short = /^(co|com|org|net|gov|edu|ac|gob)\.[a-z]{2}$/.test(two);
  return parts.slice(short ? -3 : -2).join(".");
}

function companyLogo(win, domain) {
  domain = domain.replace(/[^a-z0-9.-]/g, "");
  if (!domain.includes(".")) return Promise.resolve(null);
  const base = baseDomain(domain);
  if (PERSONAL_DOMAINS.has(domain) || PERSONAL_DOMAINS.has(base) || RESERVED_DOMAIN.test(domain)) {
    return Promise.resolve(null);
  }
  if (logoCache.has(domain)) return logoCache.get(domain);
  const promise = queued(async () => {
    const domains = domain === base ? [domain] : [domain, base];
    for (const d of domains) {
      const url = await bimiLogo(win, d);
      if (url) return url;
    }
    return siteIcon(win, base);
  });
  logoCache.set(domain, promise);
  return promise;
}

async function bimiLogo(win, domain) {
  win = liveWindow(win);
  const txt = await resolveTxt(win, `default._bimi.${domain}`);
  const m = /(?:^|;)\s*l=([^;\s]+)/i.exec(txt || "");
  if (!/^v=BIMI1/i.test((txt || "").trim()) || !m || !/^https:\/\//i.test(m[1])) return null;
  return fetchImage(win, m[1], /^image\/svg\+xml/);
}

function siteIcon(win, domain) {
  // Google's icon service (the one Gmail uses) answers 404 for sites without an icon.
  const site = encodeURIComponent(`https://${domain}`);
  return fetchImage(
    liveWindow(win),
    `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${site}&size=128`
  );
}

/** TXT record through DNS over HTTPS (Thunderbird's own resolver can't read TXT records). */
async function resolveTxt(win, name) {
  const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=TXT`, {
    headers: { accept: "application/dns-json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!res.ok) return "";
  const data = await res.json();
  const txt = (data.Answer || []).filter((a) => a.type === 16).map((a) => String(a.data).replace(/"\s*"/g, "").replace(/"/g, ""));
  return txt.find((t) => /^v=BIMI1/i.test(t.trim())) || "";
}

async function fetchImage(win, url, type = /^image\//) {
  const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!res.ok) return null;
  const blob = await res.blob();
  if (!type.test(blob.type) || blob.size < 100 || blob.size > 512 * 1024) return null;
  return new Promise((resolve) => {
    const reader = new win.FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

// @dev-start
/**
 * Automated test (pref extensions.thunder-theme.selftest): opens a single
 * message, then selects the first row (a thread) as a click would, recording
 * window frames to measure flicker. Frames go to the folder in the pref
 * extensions.thunder-theme.selftest.dir and per-frame metrics to stdout.
 */
function selfTest(win) {
  if (!Services.prefs.getBoolPref("extensions.thunder-theme.selftest", false) || win.__ttSelfTest) return;
  if (Services.prefs.getStringPref("extensions.thunder-theme.selftest.shot", "")) return;
  win.__ttSelfTest = true;
  const dir = Services.prefs.getStringPref("extensions.thunder-theme.selftest.dir", "");
  const select = (i) => {
    win.threadTree.selectedIndex = i;
    win.threadTree.focus();
  };
  setTimeout(() => {
    try {
      select(win.threadTree.view.rowCount - 1);
      trace("selftest warm-up selection");
    } catch (e) {
      trace("selftest error", e);
    }
  }, 6000);
  setTimeout(() => record(win, dir, () => select(0)).catch((e) => trace("selftest record error", e)), 9000);
}

async function record(win, dir, action) {
  const top = win.browsingContext.top.embedderElement?.ownerGlobal || win.top;
  const wg = top.browsingContext.currentWindowGlobal;
  const doc = top.document;
  const frameEl = win.frameElement;
  const fr = frameEl.getBoundingClientRect();
  const pr = win.document.getElementById("messageBrowser")?.getBoundingClientRect() || win.messagePane.getBoundingClientRect();
  const lr = win.document.getElementById("threadTree").getBoundingClientRect();
  const scale = 0.5;
  const region = (r) => [Math.round((fr.x + r.x) * scale), Math.round((fr.y + r.y) * scale), Math.round(r.width * scale), Math.round(r.height * scale)];
  const pane = region(pr);
  const list = region(lr);
  const canvas = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const lum = ([x, y, w, h]) => {
    const d = ctx.getImageData(x, y, Math.max(1, w), Math.max(1, h)).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 16) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    return (sum / (d.length / 16)).toFixed(1);
  };
  const start = top.performance.now();
  let actionDone = false;
  let n = 0;
  while (top.performance.now() - start < 2200) {
    const t = Math.round(top.performance.now() - start);
    if (!actionDone && t >= 150) {
      action();
      actionDone = true;
      trace(`selftest frame-action t=${t}`);
    }
    const bmp = await wg.drawSnapshot(null, scale, "rgb(255,0,255)");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    ctx.drawImage(bmp, 0, 0);
    trace(`selftest frame ${n} t=${t} pane=${lum(pane)} list=${lum(list)}`);
    if (dir) {
      const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
      const buf = new Uint8Array(await blob.arrayBuffer());
      await IOUtils.write(PathUtils.join(dir, `f${String(n).padStart(3, "0")}-${t}.png`), buf);
    }
    n++;
  }
  trace("selftest record done", n);
}

/**
 * Screenshot mode (pref extensions.thunder-theme.selftest.shot = PNG path):
 * resizes the main window, optionally selects a row of the message list
 * (selftest.select), waits, saves a snapshot of the whole window and quits.
 * Used by scripts/screenshots.mjs to produce the add-on listing images.
 */
function screenshotMode(extension) {
  const prefs = Services.prefs;
  if (!prefs.getBoolPref("extensions.thunder-theme.selftest", false)) return;
  const path = prefs.getStringPref("extensions.thunder-theme.selftest.shot", "");
  if (!path) return;
  const [width, height] = prefs.getStringPref("extensions.thunder-theme.selftest.size", "1280x800").split("x").map(Number);
  const row = prefs.getIntPref("extensions.thunder-theme.selftest.select", -1);
  const delay = prefs.getIntPref("extensions.thunder-theme.selftest.delay", 4000);
  const quit = () => Services.startup.quit(Ci.nsIAppStartup.eForceQuit);
  setTimeout(async () => {
    try {
      const top = Services.wm.getMostRecentWindow("mail:3pane");
      top.focus();
      top.resizeTo(width, height);
      await new Promise((r) => setTimeout(r, 300));
      top.resizeBy(width - top.innerWidth, height - top.innerHeight);
      const tabmail = top.document.getElementById("tabmail");
      const about3Pane = tabmail?.tabInfo[0]?.chromeBrowser?.contentWindow;
      const folder = prefs.getStringPref("extensions.thunder-theme.selftest.folder", "");
      if (folder && about3Pane?.displayFolder) {
        about3Pane.displayFolder(folder);
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (prefs.getBoolPref("extensions.thunder-theme.selftest.options", false)) {
        const url = extension.baseURI.resolve("options/options.html") + prefs.getStringPref("extensions.thunder-theme.selftest.optionsHash", "");
        const open = tabmail.tabInfo.find((t) => t.browser?.currentURI?.spec === url);
        if (open) tabmail.switchToTab(open);
        else tabmail.openTab("contentTab", { url });
      } else if (row >= 0 && about3Pane?.threadTree) {
        about3Pane.threadTree.selectedIndex = row;
        (about3Pane.threadTree.table?.body || about3Pane.threadTree).focus();
      }
      await new Promise((r) => setTimeout(r, delay));
      const scale = top.devicePixelRatio || 1;
      const bmp = await top.browsingContext.currentWindowGlobal.drawSnapshot(null, scale, "rgb(255,255,255)");
      const canvas = top.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      canvas.getContext("2d").drawImage(bmp, 0, 0);
      const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
      await IOUtils.write(path, new Uint8Array(await blob.arrayBuffer()));
      trace("screenshot", path, bmp.width, bmp.height);
    } catch (e) {
      dump(`THUNDER-THEME: screenshot error ${e}\n${e.stack}\n`);
    }
    quit();
  }, 6000);
}
// @dev-end

function watchList(win) {
  const doc = win.document;
  const tree = doc.getElementById("threadTree");
  if (!tree || listObservers.has(win)) return;
  const observer = new win.MutationObserver((mutations) => {
    try {
      for (const m of mutations) {
        if (m.type === "attributes") {
          decorateRow(m.target);
          continue;
        }
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.classList.contains("card-layout")) decorateRow(node);
          else node.querySelectorAll?.(".card-layout").forEach(decorateRow);
        }
      }
    } catch (e) {
      console.error("Thunder Theme (avatares):", e);
    }
  });
  observer.observe(tree, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-properties"] });
  listObservers.set(win, observer);
  tree.querySelectorAll(".card-layout").forEach(decorateRow);
}

function unwatchList(win) {
  listObservers.get(win)?.disconnect();
  listObservers.delete(win);
  win.document?.querySelectorAll(".mt-avatar").forEach((n) => n.remove());
}

function unpatchPane(win) {
  const pane = win?.messagePane;
  if (!pane?.__thunderThemeOriginal) return;
  pane.displayMessages = pane.__thunderThemeOriginal;
  delete pane.__thunderThemeOriginal;
}

// ------------------------------------------------- Conversaciones

const F = Ci.nsMsgFolderFlags;
const M = Ci.nsMsgMessageFlags;

function isDeleted(hdr) {
  return !!(hdr.flags & (M.IMAPDeleted | M.Expunged));
}

function folderRank(hdr, origin) {
  const folder = hdr.folder;
  if (!folder) return 9;
  if (folder === origin.folder) return 0;
  if (folder.getFlag(F.Inbox)) return 1;
  if (folder.getFlag(F.SentMail)) return 2;
  if (folder.getFlag(F.Archive)) return 4; // [Gmail]/Todos, con copias de todo
  return 3;
}

function folderThread(hdr) {
  try {
    const thread = hdr.folder.msgDatabase.getThreadContainingMsgHdr(hdr);
    const out = [];
    for (let i = 0; i < thread.numChildren; i++) {
      const child = thread.getChildHdrAt(i);
      if (child) out.push(child);
    }
    return out;
  } catch {
    return [hdr];
  }
}

function glodaThread(hdr) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    // Gloda puede estar desactivado o tardar: se usa el hilo de la carpeta.
    if (!Services.prefs.getBoolPref("mailnews.database.global.indexer.enabled", true)) {
      finish(null);
      return;
    }
    setTimeout(() => finish(null), 600);
    try {
      const { Gloda } = ChromeUtils.importESModule("resource:///modules/gloda/GlodaPublic.sys.mjs");
      const noop = () => {};
      Gloda.getMessageCollectionForHeader(hdr, {
        onItemsAdded: noop,
        onItemsModified: noop,
        onItemsRemoved: noop,
        onQueryCompleted(collection) {
          const glodaMsg = collection.items[0];
          if (!glodaMsg?.conversation) return finish(null);
          glodaMsg.conversation.getMessagesCollection({
            onItemsAdded: noop,
            onItemsModified: noop,
            onItemsRemoved: noop,
            onQueryCompleted(conv) {
              const hdrs = [];
              for (const m of conv.items) {
                try {
                  const h = m.folderMessage;
                  // A stale index can point to another message: check the Message-ID.
                  if (h && (!m.headerMessageID || h.messageId === m.headerMessageID)) hdrs.push(h);
                } catch {
                  // Mensaje ya no disponible.
                }
              }
              finish(hdrs.length ? hdrs : null);
            },
          });
        },
      });
    } catch {
      finish(null);
    }
  });
}

async function threadFor(hdr) {
  let hdrs = await glodaThread(hdr);
  // Gloda puede no tener indexado aún el propio mensaje o los últimos.
  const local = folderThread(hdr);
  hdrs = [...(hdrs || []), ...local];

  const originInTrash = hdr.folder?.getFlag(F.Trash) || hdr.folder?.getFlag(F.Junk);
  const byId = new Map();
  for (const h of hdrs) {
    if (!h || isDeleted(h)) continue;
    const folder = h.folder;
    if (!originInTrash && folder && (folder.getFlag(F.Trash) || folder.getFlag(F.Junk)) && h !== hdr) continue;
    const key = h.messageId || `${folder?.URI}#${h.messageKey}`;
    const prev = byId.get(key);
    if (!prev || folderRank(h, hdr) < folderRank(prev, hdr)) byId.set(key, h);
  }
  // El mensaje mostrado siempre gana a sus copias.
  if (hdr.messageId) byId.set(hdr.messageId, hdr);
  return [...byId.values()].sort((a, b) => a.date - b.date);
}

// ------------------------------------------------- Recommended settings

/**
 * Thunderbird preferences the theme is designed around. Only these, and only
 * when the user presses "Apply" on the settings page.
 */
const RECOMMENDED_PREFS = {
  // Message list layout: cards.
  "mail.threadpane.listview": 0,
  // Three rows per card (sender, subject, thread count and labels).
  "mail.threadpane.cardsview.rowcount": 3,
  // Addresses shown as the name only ("Ana García", not "Ana García <ana@…>").
  "mail.addressDisplayFormat": 2,
  // New folders open threaded.
  "mailnews.default_view_flags": 1,
};

/** Values also accepted as "recommended" (the user's own choice). */
const RECOMMENDED_ALSO = {
  // Two-row cards are a supported variant (compact look).
  "mail.threadpane.cardsview.rowcount": [2],
};

function recommendedState() {
  return Object.entries(RECOMMENDED_PREFS).map(([name, value]) => {
    const current = Services.prefs.getIntPref(name, -1);
    return { name, ok: current === value || (RECOMMENDED_ALSO[name] || []).includes(current) };
  });
}

/**
 * Window layout preferences the settings page can change, with the values
 * Thunderbird accepts for each. Thunderbird watches all of them and updates
 * open windows right away.
 */
const LAYOUT_PREFS = {
  paneLayout: { pref: "mail.pane_config.dynamic", values: [0, 1, 2], fallback: 2 },
  listView: { pref: "mail.threadpane.listview", values: [0, 1], fallback: 0 },
  cardRows: { pref: "mail.threadpane.cardsview.rowcount", values: [2, 3], fallback: 3 },
  density: { pref: "mail.uidensity", values: [0, 1, 2], fallback: 1 },
  // Message header: normal (1) or all headers (2).
  allHeaders: { pref: "mail.show_headers", values: [1, 2], fallback: 1 },
};

/** Boolean preferences, as 0/1. */
const LAYOUT_BOOL_PREFS = {
  // Thunderbird's dark message mode (darkens HTML mail in dark mode).
  darkReader: { pref: "mail.dark-reader.enabled", fallback: true },
  // The switch for it in the message header.
  darkToggle: { pref: "mail.dark-reader.show-toggle", fallback: true },
};

/**
 * Message header customization (Thunderbird's "Customize" panel in the
 * header), stored by Thunderbird in the xulStore as JSON.
 */
const HEADER_STORE = ["chrome://messenger/content/messenger.xhtml", "messageHeader", "layout"];
/** Thunderbird's layout when nothing was customized. */
const HEADER_DEFAULT = { subjectLarge: true, showAvatar: true, showFullAddress: true, hideLabels: true };
const HEADER_BUTTONS = ["default", "only-icons", "only-text"];

function headerData() {
  try {
    if (Services.xulStore.hasValue(...HEADER_STORE)) {
      const data = JSON.parse(Services.xulStore.getValue(...HEADER_STORE));
      if (data && typeof data === "object" && Object.keys(data).length) return data;
    }
  } catch {
    // Unreadable: Thunderbird's defaults.
  }
  return { ...HEADER_DEFAULT };
}

function setHeaderData(data) {
  Services.xulStore.setValue(...HEADER_STORE, JSON.stringify(data));
  // Open message panes pick it up at once.
  for (const doc of allDocuments()) {
    if (kindOf(doc) !== "message") continue;
    const custom = doc.defaultView?.gHeaderCustomize;
    if (!custom?.updateLayout) continue;
    try {
      custom.customizeData = { ...data };
      custom.updateLayout();
    } catch (e) {
      console.error("Thunder Theme:", e);
    }
  }
}

function layoutState() {
  const out = {};
  for (const [key, { pref, values, fallback }] of Object.entries(LAYOUT_PREFS)) {
    const value = Services.prefs.getIntPref(pref, fallback);
    out[key] = values.includes(value) ? value : fallback;
  }
  for (const [key, { pref, fallback }] of Object.entries(LAYOUT_BOOL_PREFS)) {
    out[key] = Services.prefs.getBoolPref(pref, fallback) ? 1 : 0;
  }
  const header = headerData();
  out.headerAvatar = header.showAvatar ? (header.showBigAvatar ? 2 : 1) : 0;
  out.headerLabels = header.hideLabels ? 0 : 1;
  out.headerButtons = Math.max(0, HEADER_BUTTONS.indexOf(header.buttonStyle || "default"));
  return out;
}

function setLayoutValues(value) {
  const header = headerData();
  let headerChanged = false;
  for (const [key, raw] of Object.entries(value || {})) {
    const n = Number(raw);
    const spec = LAYOUT_PREFS[key];
    if (spec) {
      if (spec.values.includes(n)) Services.prefs.setIntPref(spec.pref, n);
    } else if (LAYOUT_BOOL_PREFS[key]) {
      if (n === 0 || n === 1) Services.prefs.setBoolPref(LAYOUT_BOOL_PREFS[key].pref, n === 1);
    } else if (key === "headerAvatar" && [0, 1, 2].includes(n)) {
      header.showAvatar = n > 0;
      header.showBigAvatar = n === 2;
      headerChanged = true;
    } else if (key === "headerLabels" && [0, 1].includes(n)) {
      header.hideLabels = n === 0;
      headerChanged = true;
    } else if (key === "headerButtons" && [0, 1, 2].includes(n)) {
      header.buttonStyle = HEADER_BUTTONS[n];
      headerChanged = true;
    }
  }
  if (headerChanged) setHeaderData(header);
}

// ------------------------------------------------- Pestañas

function aboutMessageFor(context, tabId) {
  const tab = context.extension.tabManager.get(tabId);
  const native = tab?.nativeTab;
  if (!native) return null;
  const candidates = [];
  const inner = native.chromeBrowser?.contentWindow;
  if (inner) {
    candidates.push(inner);
    if (inner.messageBrowser) candidates.push(inner.messageBrowser.contentWindow);
  }
  if (native.messageBrowser) candidates.push(native.messageBrowser.contentWindow);
  if (native.document) {
    const browser = native.document.getElementById("messageBrowser");
    if (browser) candidates.push(browser.contentWindow);
  }
  for (const win of candidates) {
    if (win?.document?.documentURI?.startsWith("about:message")) return win.document;
  }
  return null;
}

var ThunderTheme = class extends ExtensionCommon.ExtensionAPI {
  onStartup() {
    try {
      styles = loadStyles(this.extension);
    } catch (e) {
      console.error("Thunder Theme: no se pudieron leer los estilos", e);
    }
    startObserving();
    applyAll();
    setTimeout(applyAll, 1000);
    setTimeout(applyAll, 4000);
    // @dev-start
    screenshotMode(this.extension);
    // @dev-end
  }

  onShutdown(isAppShutdown) {
    if (isAppShutdown) return;
    stopObserving();
    for (const doc of [...allDocuments()]) {
      try {
        if (kindOf(doc)) cleanDocument(doc);
      } catch {
        // Ventana cerrándose.
      }
    }
    Services.obs.notifyObservers(null, "startupcache-invalidate");
  }

  getAPI(context) {
    const messages = context.extension.messageManager;
    return {
      ThunderTheme: {
        async setOptions(value) {
          options = { ...options, ...(value || {}) };
          appliedVars = new Set([...appliedVars, ...Object.keys(options.vars || {})]);
          appliedAttrs = new Set([...appliedAttrs, ...Object.keys(options.attrs || {})]);
          trace("options", JSON.stringify(options));
          applyAll();
        },
        async getThread(messageId) {
          const hdr = messages.get(messageId);
          if (!hdr) return [];
          const hdrs = await threadFor(hdr);
          trace("thread", messageId, hdr.messageId, hdrs.length);
          if (hdr.messageId) knownConversations.set(hdr.messageId, hdrs.length > 1);
          if (knownConversations.size > 5000) knownConversations.clear();
          return hdrs
            .map((h) => {
              const m = messages.convert(h);
              // Paperclip on collapsed messages, without parsing every one.
              if (m) m.hasAttachments = !!(h.flags & M.Attachment);
              return m;
            })
            .filter(Boolean);
        },
        async copyText(text) {
          Cc["@mozilla.org/widget/clipboardhelper;1"]
            .getService(Ci.nsIClipboardHelper)
            .copyString(String(text || "").slice(0, 200));
          return true;
        },
        async getRecommendedSettings() {
          return recommendedState();
        },
        async getAvatars(emails) {
          const out = {};
          if (options.remotePhotos === "off") return out;
          const win = Services.wm.getMostRecentWindow("mail:3pane");
          if (!win) return out;
          await Promise.all(
            (emails || []).slice(0, 100).map(async (email) => {
              const url = await remoteAvatar(win, email);
              if (url) out[String(email).toLowerCase()] = url;
            })
          );
          return out;
        },
        async getLayout() {
          return layoutState();
        },
        async setLayout(value) {
          setLayoutValues(value);
          return layoutState();
        },
        async applyRecommendedSettings() {
          for (const [name, value] of Object.entries(RECOMMENDED_PREFS)) Services.prefs.setIntPref(name, value);
          return recommendedState();
        },
        // @dev-start
        async getTestConfig() {
          if (!Services.prefs.getBoolPref("extensions.thunder-theme.selftest", false)) return null;
          const raw = Services.prefs.getStringPref("extensions.thunder-theme.selftest.settings", "");
          return {
            settings: raw ? JSON.parse(raw) : null,
            openOptions: Services.prefs.getBoolPref("extensions.thunder-theme.selftest.options", false),
          };
        },
        // @dev-end
        async getDisplayedMessage(tabId) {
          const doc = aboutMessageFor(context, tabId);
          const hdr = doc?.defaultView?.gMessage;
          if (!hdr || !hdr.folder) return null;
          return messages.convert(hdr);
        },
        async setConversationMode(tabId, on) {
          const doc = aboutMessageFor(context, tabId);
          if (!doc?.documentElement) return false;
          if (on) doc.documentElement.setAttribute(CONV_ATTR, "true");
          else doc.documentElement.removeAttribute(CONV_ATTR);
          return true;
        },
      },
    };
  }
};
