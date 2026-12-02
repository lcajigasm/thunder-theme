// Thunder Theme: aspecto inspirado en Mimestream y vista de conversación.

import { normalize, chromePayload, fontStack } from "./shared/settings.js";

async function getSettings() {
  const stored = await browser.storage.local.get("settings");
  return normalize(stored.settings || {});
}

async function pushSettings() {
  try {
    const settings = await getSettings();
    await browser.ThunderTheme.setOptions(chromePayload(settings));
  } catch (e) {
    console.error("Thunder Theme: no se pudieron aplicar los ajustes", e);
  }
}

browser.storage.onChanged.addListener((changes) => {
  if (changes.settings) pushSettings();
});

/** Ajustes que necesita la vista de conversación dentro del mensaje. */
function displaySettings(s) {
  return { ...s, fontStack: fontStack(s) };
}

// ------------------------------------------------------------ Conversaciones

/** Texto de vista previa de un mensaje (sin citas ni firma). */
function snippetFrom(parts) {
  const plain = parts.find((p) => p.contentType === "text/plain")?.content;
  let text = "";
  if (plain) {
    const lines = [];
    for (const line of plain.split(/\r?\n/)) {
      if (/^-- ?$/.test(line)) break; // firma
      if (/^\s*>/.test(line)) continue; // cita
      if (/^(On|El|Le|Am) .+(wrote|escribió|a écrit|schrieb):\s*$/i.test(line.trim())) break;
      lines.push(line);
    }
    text = lines.join(" ");
  } else {
    const html = parts.find((p) => p.contentType === "text/html")?.content;
    if (html) {
      const doc = new DOMParser().parseFromString(html, "text/html");
      doc.querySelectorAll(
        "style, script, head, title, .gmail_quote, blockquote, .moz-cite-prefix, #divRplyFwdMsg, #appendonsend"
      ).forEach((el) => el.remove());
      text = doc.body?.textContent || "";
    }
  }
  return text.replace(/\s+/g, " ").trim().slice(0, 240);
}

const snippetCache = new Map();

async function snippetOf(id) {
  if (snippetCache.has(id)) return snippetCache.get(id);
  let snippet = "";
  try {
    snippet = (await bodyOf(id)).snippet;
  } catch {
    // No preview.
  }
  if (snippetCache.size > 2000) snippetCache.clear();
  snippetCache.set(id, snippet);
  return snippet;
}

async function bodyOf(id) {
  const parts = await browser.messages.listInlineTextParts(id);
  const html = parts.find((p) => p.contentType === "text/html")?.content;
  const text = parts.find((p) => p.contentType === "text/plain")?.content;
  return { html: html ?? null, text: text ?? null, snippet: snippetFrom(parts) };
}

/** Sustituye las imágenes incrustadas (cid:) por data: URLs. */
async function inlineImages(id, html, attachments) {
  if (!html || !/cid:/i.test(html)) return html;
  const byCid = new Map();
  for (const a of attachments) {
    const cid = (a.headers?.["content-id"]?.[0] || "").replace(/^<|>$/g, "");
    if (cid) byCid.set(cid.toLowerCase(), a);
  }
  const wanted = [...new Set([...html.matchAll(/cid:([^"'\s)>]+)/gi)].map((m) => m[1]))];
  for (const cid of wanted) {
    const att = byCid.get(decodeURIComponent(cid).toLowerCase());
    if (!att) continue;
    try {
      const file = await browser.messages.getAttachmentFile(id, att.partName);
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      html = html.split(`cid:${cid}`).join(dataUrl);
    } catch {
      // Se deja la referencia rota.
    }
  }
  return html;
}

const cidOf = (a) => (a.headers?.["content-id"]?.[0] || "").replace(/^<|>$/g, "").toLowerCase();

/** Attachments shown as chips under a message of the thread (not inline images). */
function fileList(attachments, html) {
  const used = new Set(
    [...String(html || "").matchAll(/cid:([^"'\s)>]+)/gi)].map((m) => {
      try {
        return decodeURIComponent(m[1]).toLowerCase();
      } catch {
        return m[1].toLowerCase();
      }
    })
  );
  return attachments
    .filter((a) => !(cidOf(a) && used.has(cidOf(a))))
    .filter((a) => a.name || a.contentType !== "text/plain")
    .slice(0, 50)
    .map((a) => ({ name: a.name || "", size: a.size || 0, contentType: a.contentType || "", partName: a.partName }));
}

/**
 * Mailing-list unsubscribe target of a message (List-Unsubscribe header, as
 * Gmail and Apple Mail use it): a web page if there is one, else an email.
 */
async function unsubscribeOf(id) {
  let headers;
  try {
    headers = (await browser.messages.getFull(id)).headers || {};
  } catch {
    return null;
  }
  const raw = (headers["list-unsubscribe"] || []).join(",");
  const urls = [...raw.matchAll(/<\s*([^>\s]+)\s*>/g)].map((m) => m[1]);
  const web = urls.find((u) => /^https:\/\//i.test(u)) || urls.find((u) => /^http:\/\//i.test(u));
  const mail = urls.find((u) => /^mailto:[^@?]+@/i.test(u));
  const url = web || mail;
  if (!url) return null;
  // "Name <id>" → Name; a bare "<it.example.com>" → it.example.com.
  const listId = (headers["list-id"]?.[0] || "").trim();
  const list = (listId.replace(/<[^>]*>/g, "").replace(/^"|"$/g, "").trim() || (listId.match(/<([^>]+)>/)?.[1] ?? "")).trim();
  return { url, kind: web ? "web" : "mail", list: list.slice(0, 80) };
}

function summarize(m) {
  return {
    id: m.id,
    author: m.author,
    recipients: m.recipients,
    ccList: m.ccList,
    date: new Date(m.date).getTime(),
    read: m.read,
    flagged: m.flagged,
    hasAttachments: !!m.hasAttachments,
  };
}

async function conversationFor(tab) {
  const settings = displaySettings(await getSettings());
  // With a collapsed thread selected, messageDisplay reports every message in
  // it; the privileged part returns the one actually being shown.
  let current = null;
  try {
    current = await browser.ThunderTheme.getDisplayedMessage(tab.id);
  } catch (e) {
    console.error("Thunder Theme: mensaje mostrado", e);
  }
  if (!current) {
    const shown = await browser.messageDisplay.getDisplayedMessages(tab.id);
    const list = shown?.messages || shown || [];
    if (list.length !== 1) return { enabled: false, settings };
    current = list[0];
  }
  if (!settings.conversation) {
    await browser.ThunderTheme.setConversationMode(tab.id, false);
    return { enabled: false, settings, currentId: current.id };
  }

  let thread = [];
  try {
    thread = await browser.ThunderTheme.getThread(current.id);
  } catch (e) {
    console.error("Thunder Theme: hilo", e);
  }
  if (!thread.some((m) => m.id === current.id)) thread.push(current);
  const enabled = thread.length > 1;
  await browser.ThunderTheme.setConversationMode(tab.id, enabled);
  if (!enabled) return { enabled: false, settings, currentId: current.id };

  // Previews come in a separate request (tt:snippets) so the view is not held
  // back: here only the ones already cached.
  const messages = thread.map((m) => {
    const out = summarize(m);
    if (snippetCache.has(m.id)) out.snippet = snippetCache.get(m.id);
    return out;
  });
  return { enabled: true, settings, currentId: current.id, messages };
}

/** mailto: link → compose details (to, cc, bcc, subject, body). */
function mailtoDetails(url) {
  const [path, query = ""] = url.slice(7).split("?");
  const decode = (v) => {
    try {
      return decodeURIComponent(v.replace(/\+/g, " "));
    } catch {
      return v;
    }
  };
  const details = { to: decode(path) };
  for (const pair of query.split("&")) {
    const [rawKey, rawValue = ""] = pair.split("=");
    const key = rawKey.toLowerCase();
    if (["cc", "bcc", "subject", "body"].includes(key)) details[key] = decode(rawValue);
  }
  if (details.body) {
    const html = details.body.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    details.body = html.replace(/\r?\n/g, "<br>");
  }
  return details;
}

async function handle(msg, sender) {
  switch (msg?.cmd) {
    case "tt:conversation":
      return conversationFor(sender.tab);
    case "tt:avatars":
      return browser.ThunderTheme.getAvatars((msg.emails || []).map(String));
    case "tt:snippets": {
      const out = {};
      await Promise.all((msg.ids || []).map(async (id) => (out[id] = await snippetOf(id))));
      return out;
    }
    case "tt:body": {
      const body = await bodyOf(msg.id);
      let attachments = [];
      try {
        attachments = await browser.messages.listAttachments(msg.id);
      } catch {
        // Sin adjuntos.
      }
      body.attachments = fileList(attachments, body.html);
      body.html = await inlineImages(msg.id, body.html, attachments);
      if (msg.markRead) {
        browser.messages.update(msg.id, { read: true }).catch(() => {});
      }
      return body;
    }
    case "tt:action": {
      const id = msg.id;
      if (msg.action === "reply") return browser.compose.beginReply(id, "replyToSender");
      if (msg.action === "replyAll") return browser.compose.beginReply(id, "replyToAll");
      if (msg.action === "forward") return browser.compose.beginForward(id);
      if (msg.action === "open") return browser.messageDisplay.open({ messageId: id, location: "tab" });
      if (msg.action === "flag") return browser.messages.update(id, { flagged: !!msg.value });
      return null;
    }
    case "tt:openAttachment":
      return browser.messages.openAttachment(msg.id, String(msg.partName), sender.tab.id);
    case "tt:copy":
      return browser.ThunderTheme.copyText(String(msg.text || ""));
    case "tt:unsubscribe": {
      const settings = await getSettings();
      if (!settings.unsubscribe) return null;
      let current = null;
      try {
        current = await browser.ThunderTheme.getDisplayedMessage(sender.tab.id);
      } catch {
        return null;
      }
      return current ? unsubscribeOf(current.id) : null;
    }
    case "tt:openLink":
      if (/^mailto:/i.test(msg.url)) return browser.compose.beginNew(mailtoDetails(msg.url));
      if (/^https?:/i.test(msg.url)) return browser.windows.openDefaultBrowser(msg.url);
      return null;
    default:
      return undefined;
  }
}

browser.runtime.onMessage.addListener((msg, sender) => {
  if (typeof msg?.cmd !== "string" || !msg.cmd.startsWith("tt:")) return undefined;
  return handle(msg, sender);
});

browser.runtime.onInstalled.addListener(({ reason, temporary }) => {
  // First install: open the settings page, which explains the recommended
  // Thunderbird layout and lets the user apply it with one click.
  if (reason === "install" && !temporary) browser.runtime.openOptionsPage();
});

async function start() {
  // @dev-start: automated tests and screenshots only (pref
  // extensions.thunder-theme.selftest). Removed from the ATN package.
  try {
    const test = await browser.ThunderTheme.getTestConfig();
    if (test?.settings) await browser.storage.local.set({ settings: test.settings });
    if (test?.openOptions) browser.runtime.openOptionsPage();
  } catch (e) {
    console.error("Thunder Theme: test", e);
  }
  // @dev-end
  await pushSettings();
}

start();
