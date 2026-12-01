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
async function inlineImages(id, html) {
  if (!html || !/cid:/i.test(html)) return html;
  let attachments = [];
  try {
    attachments = await browser.messages.listAttachments(id);
  } catch {
    return html;
  }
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

function summarize(m) {
  return {
    id: m.id,
    author: m.author,
    recipients: m.recipients,
    ccList: m.ccList,
    date: new Date(m.date).getTime(),
    read: m.read,
    flagged: m.flagged,
    subject: m.subject,
    headersOnly: m.headersOnly,
    folder: m.folder?.name || "",
    folderType: m.folder?.specialUse?.[0] || m.folder?.type || "",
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

async function handle(msg, sender) {
  switch (msg?.cmd) {
    case "tt:conversation":
      return conversationFor(sender.tab);
    case "tt:snippets": {
      const out = {};
      await Promise.all((msg.ids || []).map(async (id) => (out[id] = await snippetOf(id))));
      return out;
    }
    case "tt:body": {
      const body = await bodyOf(msg.id);
      body.html = await inlineImages(msg.id, body.html);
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
    case "tt:openLink":
      if (/^(https?|mailto):/i.test(msg.url)) {
        if (/^mailto:/i.test(msg.url)) {
          const to = decodeURIComponent(msg.url.slice(7).split("?")[0]);
          return browser.compose.beginNew({ to });
        }
        return browser.windows.openDefaultBrowser(msg.url);
      }
      return null;
    case "tt:settings":
      return getSettings();
    case "tt:openOptions":
      return browser.runtime.openOptionsPage();
    default:
      return undefined;
  }
}

browser.runtime.onMessage.addListener((msg, sender) => {
  if (typeof msg?.cmd !== "string" || !msg.cmd.startsWith("tt:")) return undefined;
  return handle(msg, sender);
});

async function start() {
  // Automated tests only (pref extensions.thunder-theme.selftest).
  try {
    const test = await browser.ThunderTheme.getTestConfig();
    if (test?.settings) await browser.storage.local.set({ settings: test.settings });
    if (test?.openOptions) browser.runtime.openOptionsPage();
  } catch (e) {
    console.error("Thunder Theme: test", e);
  }
  await pushSettings();
}

start();
