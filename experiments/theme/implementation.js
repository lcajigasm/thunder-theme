/* global ChromeUtils, Services, Ci */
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
var { setTimeout } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
var { NetUtil } = ChromeUtils.importESModule("resource://gre/modules/NetUtil.sys.mjs");

const STYLE_ID = "thunder-theme-style";
const ROOT_ATTR = "thunder-theme";
const CONV_ATTR = "thunder-theme-conversation";

/** Tipo de documento → selector de URL. */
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
let options = { conversation: true };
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
  if (kind === "pane") {
    patchPane(doc.defaultView);
    watchList(doc.defaultView);
    selfTest(doc.defaultView);
  }
}

function cleanDocument(doc) {
  doc.getElementById(STYLE_ID)?.remove();
  doc.documentElement?.removeAttribute(ROOT_ATTR);
  doc.documentElement?.removeAttribute(CONV_ATTR);
  if (kindOf(doc) === "pane") {
    unpatchPane(doc.defaultView);
    unwatchList(doc.defaultView);
  }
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
          // Compact header straight away, before the message loads, to avoid a jump.
          win.messageBrowser?.contentDocument?.documentElement?.setAttribute(CONV_ATTR, "true");
          return this.displayMessage(latest.folder.getUriForMsg(latest));
        }
      }
    } catch (e) {
      console.error("Thunder Theme:", e);
    }
    return original.call(this, hdrs, ...rest);
  };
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
  if (avatar.dataset.sender === sender) return;
  avatar.dataset.sender = sender;
  const { name, key } = senderParts(sender);
  avatar.textContent = initialsOf(name);
  avatar.style.setProperty("--mt-avatar-color", colorOf(key));
}

/** Automated test: select the first row of the list as a click would (pref extensions.thunder-theme.selftest). */
function selfTest(win) {
  if (!Services.prefs.getBoolPref("extensions.thunder-theme.selftest", false) || win.__ttSelfTest) return;
  win.__ttSelfTest = true;
  setTimeout(() => {
    try {
      win.threadTree.selectedIndex = 0;
      win.threadTree.focus();
      trace("selftest selected row 0; selected", win.gDBView?.numSelected);
    } catch (e) {
      trace("selftest error", e);
    }
  }, 6000);
}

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
    setTimeout(() => finish(null), 1500);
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
                  if (h) hdrs.push(h);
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
        async setStyles(value) {
          styles = value || {};
          startObserving();
          applyAll();
          // Por si algún documento interno aún se estaba creando.
          setTimeout(applyAll, 1000);
          setTimeout(applyAll, 4000);
        },
        async setOptions(value) {
          options = { ...options, ...(value || {}) };
          trace("options", JSON.stringify(options));
        },
        async getThread(messageId) {
          const hdr = messages.get(messageId);
          if (!hdr) return [];
          const hdrs = await threadFor(hdr);
          trace("thread", messageId, hdr.messageId, hdrs.length);
          return hdrs.map((h) => messages.convert(h)).filter(Boolean);
        },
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
