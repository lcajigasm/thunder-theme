// Vista de conversación al estilo Mimestream.
//
// Se inyecta en cada mensaje mostrado. Si el mensaje forma parte de un hilo,
// pinta los mensajes anteriores encima del cuerpo y los posteriores debajo,
// contraídos en una línea (remitente, extracto, fecha) y desplegables. Los no
// leídos se despliegan solos. El cuerpo del mensaje mostrado es el nativo de
// Thunderbird, con su bloqueo de contenido remoto, adjuntos, etc.
//
// Toda la interfaz vive en shadow DOM para que el CSS del correo no la afecte.
(() => {
  if (window.__thunderThemeConversation) return;
  window.__thunderThemeConversation = true;

  const BEFORE_ID = "thunder-theme-before";
  const AFTER_ID = "thunder-theme-after";
  const HEADER_ID = "thunder-theme-header";
  const TOOLS_ID = "thunder-theme-tools";
  const QUOTE_SELECTOR = [
    ".gmail_quote",
    ".gmail_extra",
    "blockquote[type='cite']",
    ".moz-cite-prefix",
    "#divRplyFwdMsg",
    "#appendonsend",
    ".OutlookMessageHeader",
    ".yahoo_quoted",
    "div[id^='mail-editor-reference-message-container']",
  ].join(",");

  const t = (key, fallback, subs) => {
    try {
      return browser.i18n.getMessage(key, subs) || fallback;
    } catch {
      return fallback;
    }
  };
  const send = (msg) => browser.runtime.sendMessage(msg);
  /** Theme settings, received with the conversation. */
  let SETTINGS = {};

  // ------------------------------------------------------------ Utilidades

  function parseAddress(raw) {
    const s = String(raw || "").trim();
    const m = s.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
    if (m) return { name: m[1].trim() || m[2], email: m[2].trim() };
    return { name: s, email: s };
  }

  function shortName(raw) {
    const { name, email } = parseAddress(raw);
    if (name && name !== email) return name.replace(/^'+|'+$/g, "");
    return email.split("@")[0];
  }

  function initials(raw) {
    const { name, email } = parseAddress(raw);
    const base = name && name !== email ? name : email.split("@")[0];
    const words = base.replace(/[^\p{L}\p{N} ]+/gu, " ").trim().split(/\s+/).filter(Boolean);
    const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || "?").slice(0, 2);
    return letters.toUpperCase();
  }

  // Fotos remotas (ajuste opcional): las busca la parte privilegiada.
  const photoCache = new Map();
  function senderPhoto(email) {
    email = String(email || "").toLowerCase();
    if (!SETTINGS.remotePhotos || SETTINGS.remotePhotos === "off" || !email.includes("@")) return Promise.resolve(null);
    if (!photoCache.has(email)) {
      photoCache.set(
        email,
        send({ cmd: "tt:avatars", emails: [email] })
          .then((r) => (r && r[email]) || null)
          .catch(() => null)
      );
    }
    return photoCache.get(email);
  }

  // Paleta de avatares sobria, legible con texto blanco.
  const AVATAR_COLORS = ["#5e81f4", "#34a77d", "#e0773c", "#c25bd6", "#d8505f", "#3f9fbf", "#8a7cf0", "#b38a2e"];
  function avatarColor(raw) {
    const key = parseAddress(raw).email.toLowerCase();
    let h = 0;
    for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
  }

  const locale = (() => {
    try {
      return browser.i18n.getUILanguage();
    } catch {
      return undefined;
    }
  })();

  function formatDate(ms) {
    const d = new Date(ms);
    if (SETTINGS.dateStyle === "absolute") {
      return d.toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    const now = new Date();
    const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return time;
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return `${t("yesterday", "Ayer")}, ${time}`;
    const sameYear = d.getFullYear() === now.getFullYear();
    const day = d.toLocaleDateString(locale, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
    return `${day}, ${time}`;
  }

  function fullDate(ms) {
    return new Date(ms).toLocaleString(locale, { dateStyle: "full", timeStyle: "short" });
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) if (c != null) node.append(c);
    return node;
  }

  const ICONS = {
    reply: "M7 4 2 9l5 5M2.5 9H10a4 4 0 0 1 4 4v1",
    replyAll: "M7 4 2 9l5 5M11 4 6 9l5 5M6.5 9H11a4 4 0 0 1 4 4v1",
    forward: "M9 4l5 5-5 5M13.5 9H6a4 4 0 0 0-4 4v1",
    open: "M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5",
    star: "m8 1.8 1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6Z",
    clip: "M13 7.6 8.1 12.5a3.3 3.3 0 0 1-4.7-4.7l5.3-5.3a2.2 2.2 0 0 1 3.1 3.1L6.5 10.9a1.1 1.1 0 0 1-1.6-1.6l4.6-4.6",
    shield: "M8 1.8 13 3.6v3.9c0 3.1-2 5.5-5 6.7-3-1.2-5-3.6-5-6.7V3.6Z",
    copy: "M5.5 5.5V3a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-2.5M3 5.5h6.5a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z",
    check: "m3 8.5 3 3 7-7",
    unsubscribe: "M2 4.5h12v7.5H2ZM2.5 5l5.5 4 5.5-4",
    list: "M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01",
    expand: "m4.5 6 3.5-3.5L11.5 6M4.5 10l3.5 3.5 3.5-3.5",
    collapse: "m4.5 2.5 3.5 3.5 3.5-3.5M4.5 13.5 8 10l3.5 3.5",
  };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    return svg;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  const URL_RE = /\b(?:https?:\/\/|mailto:)[^\s<>"']+/g;

  /** Escapes a line of plain text and turns its URLs into links. */
  function linkify(text) {
    let out = "";
    let last = 0;
    for (const m of text.matchAll(URL_RE)) {
      let url = m[0];
      // Trailing punctuation and unbalanced closing brackets are not part of the URL.
      while (/[.,;:!?)\]]$/.test(url)) {
        const ch = url.at(-1);
        if (ch === ")" && (url.match(/\(/g) || []).length >= (url.match(/\)/g) || []).length) break;
        url = url.slice(0, -1);
      }
      out += escapeHtml(text.slice(last, m.index));
      out += `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`;
      last = m.index + url.length;
    }
    return out + escapeHtml(text.slice(last));
  }

  /** Texto plano → HTML con enlaces y citas como <blockquote>. */
  function plainToHtml(text) {
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let depth = 0;
    for (const line of lines) {
      const m = line.match(/^((?:\s*>)+)\s?(.*)$/);
      const level = m ? (m[1].match(/>/g) || []).length : 0;
      const content = m ? m[2] : line;
      while (depth < level) {
        html += "<blockquote type='cite'>";
        depth++;
      }
      while (depth > level) {
        html += "</blockquote>";
        depth--;
      }
      html += linkify(content) + "\n";
    }
    while (depth-- > 0) html += "</blockquote>";
    return `<div class="tt-plain">${html}</div>`;
  }

  function formatSize(bytes) {
    const n = Number(bytes) || 0;
    const fmt = (v, unit) => `${v.toLocaleString(locale, { maximumFractionDigits: v < 10 ? 1 : 0 })} ${unit}`;
    if (n < 1024) return fmt(n, "B");
    if (n < 1024 * 1024) return fmt(n / 1024, "KB");
    return fmt(n / 1024 / 1024, "MB");
  }

  // ------------------------------------------------------------ Códigos

  // One-time codes (Apple Mail, Gmail): a 4-8 character token close to a word
  // like "code" or "código". Postal codes, orders, phones and years are skipped.
  const CODE_WORDS = /(?:\b(?:pin|otp|2fa|tan)\b|code|c[oó]digo|codice|passcode|verif|v[ée]rif|bestätigung|sicherheits|authenti|autentica|one[- ]time|contrase[ñn]a|password|passwort|kennwort|mot de passe|senha|clave)/i;
  const NOT_CODE = /(?:postal|post ?code|zip|plz|cp\b|cep\b|phone|tel[ée]?fono|\btel\b|fax|order|pedido|commande|bestell|ordine|invoice|factura|facture|rechnung|fattura|ref(?:erence|erencia)?\b|account|cuenta|konto|iban|tracking|seguimiento|ticket|case|caso|n[ºo°]\.?\s*$|#\s*$)/i;
  const CODE_TOKEN = /(?<![\p{L}\p{N}#€$£@\/.:_-])(\d{3}[ -]\d{3}|\d{4,8}|(?=[A-Z0-9-]*\d)(?=[A-Z0-9-]*[A-Z])[A-Z0-9]{3,4}-?[A-Z0-9]{2,4})(?![\p{L}\p{N}%€$£@\/_]|[.,:-]\p{N})/gu;

  /** The one-time code in a message's text, or null. */
  function findCode(text) {
    text = String(text || "").slice(0, 4000);
    if (!CODE_WORDS.test(text)) return null;
    for (const m of text.matchAll(CODE_TOKEN)) {
      const token = m[1];
      const before = text.slice(Math.max(0, m.index - 70), m.index);
      const after = text.slice(m.index + token.length, m.index + token.length + 30);
      const near = text.slice(Math.max(0, m.index - 28), m.index);
      if (NOT_CODE.test(near)) continue;
      const digitsOnly = /^[\d -]+$/.test(token);
      if (digitsOnly && /^(19|20)\d\d$/.test(token)) continue; // a year
      // Alphanumeric codes only right after the word, to skip product names.
      if (!digitsOnly && !CODE_WORDS.test(before.slice(-40))) continue;
      if (!CODE_WORDS.test(before) && !CODE_WORDS.test(after)) continue;
      return digitsOnly ? token.replace(/[ -]/g, "") : token;
    }
    return null;
  }

  // ------------------------------------------------------------ Rastreadores

  // Tracking pixels (Apple Mail, Hey): tiny or hidden remote images, and the
  // open-tracking addresses of the usual mailing services.
  const TRACKER_URL = new RegExp(
    [
      "\\/(?:track|trk|tracking)\\/(?:open|o|view)\\b",
      "\\/wf\\/open",
      "\\/open\\.(?:php|aspx|gif|png)",
      "\\/e\\/o\\/",
      "\\/mpss\\/o\\/",
      "\\/o\\.gif",
      "\\/ss\\/o\\/",
      "[?&](?:open|trk|tracking)=",
      "[\\/._-](?:pixel|beacon)(?:\\.(?:gif|png)|[\\/?_-]|$)",
      "list-manage\\.com\\/track",
      "mailtrack\\.io",
      "sidekickopen",
      "hubspotemail\\.net",
      "t\\.hubspot",
      "mandrillapp\\.com\\/track",
      "sendgrid\\.net\\/(?:wf|mpss)",
      "superhuman\\.com",
      "mixmax\\.com\\/api\\/track",
      "yesware\\.com",
      "bananatag",
      "getnotify\\.com",
      "mailfoogae\\.appspot",
      "streak\\.com",
      "cirrusinsight",
      "emltrk",
      "mailstat\\.us",
      "pardot\\.com",
      "exct\\.net",
      "rs6\\.net\\/on\\.jsp",
      "mktotrk|mkto-",
      "awstrack\\.me",
    ].join("|"),
    "i"
  );

  function isTracker(img) {
    const src = img.getAttribute("src") || "";
    if (!REMOTE.test(src)) return false;
    if (TRACKER_URL.test(src)) return true;
    const dims = ["width", "height"].map((a) => parseFloat(img.getAttribute(a))).filter(Number.isFinite);
    if (dims.length && dims.every((d) => d <= 2)) return true;
    const style = (img.getAttribute("style") || "").toLowerCase().replace(/\s+/g, "");
    if (/display:none|visibility:hidden|opacity:0(?:[;!]|$)/.test(style)) return true;
    return /(?:^|;)width:[0-2](?:px)?(?:[;!]|$)/.test(style) && /(?:^|;)height:[0-2](?:px)?(?:[;!]|$)/.test(style);
  }

  // ------------------------------------------------------------ Citas

  /**
   * Oculta el texto citado de un documento tras un botón «•••». Solo se pliega
   * si antes de la cita hay texto propio (un reenvío sin comentario se deja).
   */
  function foldQuotes(body, makeToggle) {
    if (!body || body.dataset.ttFolded) return;
    const doc = body.ownerDocument;
    const skip = `#${BEFORE_ID}, #${AFTER_ID}, #${HEADER_ID}, #thunder-tags-bar`;
    const first = [...body.querySelectorAll(QUOTE_SELECTOR)].find(
      (n) => !n.parentElement?.closest(QUOTE_SELECTOR) && !n.closest(skip)
    );
    if (!first) return;

    // Texto propio antes de la cita (sin la franja de etiquetas ni la vista de
    // conversación). Sin texto propio, por ejemplo en un reenvío, no se pliega.
    let own = "";
    const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (first.contains(n) || first.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) break;
      if (!n.parentElement?.closest(skip)) own += n.nodeValue;
      if (own.replace(/\s+/g, "").length >= 2) break;
    }
    if (own.replace(/\s+/g, "").length < 2) return;

    // La cita y lo que le sigue en su mismo nivel: Outlook y Thunderbird ponen
    // la cabecera de la cita y el texto citado como hermanos. Nunca se oculta
    // un antepasado, que podría contener el texto de la respuesta.
    const hidden = [];
    for (let sib = first; sib; sib = sib.nextElementSibling) {
      if (!sib.matches(skip)) hidden.push(sib);
    }
    if (!hidden.length) return;
    body.dataset.ttFolded = "1";
    for (const n of hidden) {
      n.dataset.ttDisplay = n.style.display || "";
      n.style.setProperty("display", "none", "important");
    }
    const toggle = makeToggle(() => {
      const show = hidden[0].style.display === "none";
      for (const n of hidden) {
        if (show) n.style.display = n.dataset.ttDisplay;
        else n.style.setProperty("display", "none", "important");
      }
      return show;
    });
    hidden[0].before(toggle);
  }

  /** Botón «•••» aislado en shadow DOM para el cuerpo nativo. */
  function nativeToggle(onToggle) {
    const host = document.createElement("div");
    host.className = "thunder-theme-quote-toggle";
    host.style.setProperty("--tt-fg", pageColors().fg);
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = QUOTE_CSS;
    const btn = el("button", { class: "dots", title: t("showQuoted", "Show quoted text"), "aria-label": t("showQuoted", "Show quoted text"), "aria-expanded": "false", text: "•••" });
    btn.addEventListener("click", () => {
      const shown = onToggle();
      btn.title = shown ? t("hideQuoted", "Hide quoted text") : t("showQuoted", "Show quoted text");
      btn.setAttribute("aria-label", btn.title);
      btn.setAttribute("aria-expanded", String(shown));
      btn.classList.toggle("open", shown);
    });
    root.append(style, btn);
    return host;
  }

  const QUOTE_CSS = `
    :host { all: initial; display: block; margin: 10px 0; }
    .dots {
      font: 600 11px/1 var(--tt-font, -apple-system, system-ui, sans-serif);
      letter-spacing: 1px;
      color: color-mix(in srgb, var(--tt-fg, #232324) 60%, transparent);
      background: rgba(120, 120, 128, 0.16);
      border: 0;
      border-radius: 6px;
      padding: 3px 8px 4px;
      cursor: pointer;
    }
    .dots:hover { background: rgba(120, 120, 128, 0.28); color: var(--tt-fg, #232324); }
    .dots:focus-visible { outline: 2px solid var(--tt-accent, #187df6); outline-offset: 1px; }
  `;

  // ------------------------------------------------------------ Tarjetas

  const MAIL_CSS = `
    :host { display: block; }
    .tt-mail {
      font-size: var(--tt-body-size, 14px);
      line-height: var(--tt-line-height, 1.5);
      font-family: var(--tt-font, -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif);
      color: var(--tt-fg, #232324);
      word-wrap: break-word;
      overflow-x: auto;
    }
    :host(.html) .tt-mail { color: #232324; }
    :host(.html.asis) .tt-mail { color: inherit; }
    .tt-mail a { color: var(--tt-accent, #187df6); }
    :host(.html) .tt-mail img { max-width: 100%; height: auto; }
    .tt-mail table { max-width: 100%; }
    .tt-mail pre { white-space: pre-wrap; }
    /* Dark mode "Dark" option: the whole card is inverted, media flipped back. */
    :host(.invert) :is(img, video, picture, canvas, svg, [style*="background-image"]) {
      filter: invert(1) hue-rotate(180deg);
    }
    .tt-mail blockquote[type=cite], .tt-text blockquote {
      margin: 0; padding-inline-start: 10px;
      border-inline-start: 2px solid color-mix(in srgb, currentColor 25%, transparent);
      color: color-mix(in srgb, currentColor 65%, transparent);
    }
    .tt-plain { white-space: pre-wrap; }
    .tt-dots {
      display: block; margin: 10px 0;
      font: 600 11px/1 var(--tt-font, -apple-system, system-ui, sans-serif); letter-spacing: 1px;
      color: color-mix(in srgb, currentColor 60%, transparent);
      background: rgba(120, 120, 128, .16); border: 0; border-radius: 6px; padding: 3px 8px 4px; cursor: pointer;
    }
    .tt-dots:hover { background: rgba(120, 120, 128, .28); }
  `;

  const UI_CSS = `
    :host {
      all: initial;
      display: block;
      font: 13px/1.45 var(--tt-font, -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif);
      /* --tt-fg comes from the message's own text color (light or dark). */
      --fg: var(--tt-fg, #232324);
      --fg-2: color-mix(in srgb, var(--fg) 58%, transparent);
      --fg-3: color-mix(in srgb, var(--fg) 45%, transparent);
      --line: color-mix(in srgb, var(--fg) 11%, transparent);
      --hover: color-mix(in srgb, var(--fg) 5%, transparent);
      --accent: var(--tt-accent, #187df6);
      --btn: rgba(120, 120, 128, 0.14);
      --btn-hover: rgba(120, 120, 128, 0.26);
      color: var(--fg);
      -moz-osx-font-smoothing: grayscale;
    }
    * { box-sizing: border-box; }
    .list { display: flex; flex-direction: column; }
    :host(#${BEFORE_ID}) .list { margin-bottom: 4px; }
    :host(#${AFTER_ID}) .list { margin-top: 18px; border-top: 1px solid var(--line); }

    .msg { border-bottom: 1px solid var(--line); }
    :host(#${AFTER_ID}) .msg:last-child { border-bottom: 0; }
    .head {
      display: grid;
      grid-template-columns: 32px minmax(0, 1fr) auto;
      grid-template-rows: auto auto;
      column-gap: 10px;
      align-items: center;
      padding: 10px 6px;
      border-radius: 8px;
      cursor: default;
      user-select: none;
    }
    .msg.collapsed .head:hover { background: var(--hover); }
    .head:focus-visible, button:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: -2px;
    }
    .avatar {
      grid-row: 1 / span 2;
      align-self: start;
      box-sizing: border-box;
      width: 32px; height: 32px;
      min-width: 32px; max-width: 32px;
      aspect-ratio: 1;
      overflow: hidden;
      border-radius: 50%;
      color: #fff;
      font: 600 12px/32px var(--tt-font, -apple-system, system-ui, sans-serif);
      text-align: center;
      letter-spacing: 0.2px;
    }
    .from { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
    .name { flex: 0 1 auto; min-width: 4em; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* The address gives way first when space is short. */
    .email { flex: 0 1000 auto; min-width: 0; color: var(--fg-3); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .msg.collapsed .email, :host([data-hide-email]) .email { display: none; }
    .unread-dot {
      flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%;
      background: var(--accent); align-self: center;
    }
    .date { color: var(--fg-2); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .sub {
      grid-column: 2 / span 2;
      min-height: 1.45em;
      color: var(--fg-2);
      font-size: 12.5px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .actions { display: none; gap: 4px; align-items: center; }
    .msg:not(.collapsed) .actions, .current .actions { display: flex; }
    .msg:not(.collapsed) .head .date { margin-inline-end: 4px; }
    .right { display: flex; align-items: center; gap: 6px; }
    button.icon {
      appearance: none; border: 0; background: transparent; color: var(--fg-2);
      width: 26px; height: 24px; border-radius: 6px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
    }
    button.icon:hover { background: var(--btn); color: var(--fg); }
    button.icon svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
    button.icon.flagged { color: #f5a623; }
    button.icon.flagged svg { fill: currentColor; }

    .body { padding: 0 6px 16px 48px; }
    /* HTML mail keeps its usual dark-on-white look; plain text follows the theme. */
    .mail.html { background: #fff; color: #232324; }
    :host([data-dark]) .mail.html { border-radius: 8px; padding: 12px 14px; }
    :host([data-html-card="asis"]) .mail.html { background: transparent; color: inherit; padding: 0; }
    :host([data-dark][data-html-card="dark"]) .mail.html {
      background: #e1e1e1;
      filter: invert(1) hue-rotate(180deg);
    }
    .notice {
      display: flex; align-items: center; gap: 8px; margin: 0 0 10px;
      font-size: 12px; color: var(--fg-2);
    }
    .notice button, .more {
      appearance: none; border: 0; border-radius: 6px; cursor: pointer;
      background: var(--btn); color: var(--fg); font: 500 12px/1 var(--tt-font, -apple-system, system-ui, sans-serif);
      padding: 5px 9px;
    }
    .notice button:hover, .more:hover { background: var(--btn-hover); }
    .loading { color: var(--fg-3); font-size: 12px; padding: 4px 0 8px; }

    .tt-plain { white-space: pre-wrap; word-wrap: break-word; font-size: var(--tt-body-size, 14px); line-height: var(--tt-line-height, 1.5); }
    .tt-plain blockquote { margin: 0; padding-inline-start: 10px; border-inline-start: 2px solid var(--line); color: var(--fg-2); }
    .tt-plain a { color: var(--accent); }

    .group { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); }
    .group::before, .group::after { content: ""; flex: 1; height: 1px; background: var(--line); }
    .more { border-radius: 999px; padding: 5px 12px; }

    .current { padding-bottom: 2px; border-bottom: 0; }
    .current .head { padding-top: 14px; }
    .recipients-full { color: var(--fg-2); }

    /* Cards style (Apple Mail, Outlook): each message in its own card. */
    :host([data-style="cards"]) .list { gap: 8px; border-top: 0; }
    :host([data-style="cards"]#${BEFORE_ID}) .list { margin: 8px 0 6px; }
    :host([data-style="cards"]#${AFTER_ID}) .list { margin-top: 22px; }
    :host([data-style="cards"]) .list > .msg {
      border: 1px solid var(--line);
      border-radius: 12px;
      box-shadow: 0 1px 3px color-mix(in srgb, var(--fg) 7%, transparent);
      background: color-mix(in srgb, var(--fg) 1.5%, transparent);
      padding: 0 4px;
    }
    :host([data-style="cards"][data-dark]) .list > .msg { background: color-mix(in srgb, var(--fg) 4%, transparent); }
    :host([data-style="cards"]) .list > .msg .head { border-radius: 10px; }
    :host([data-style="cards"]) .list > .msg .body { padding-inline-end: 10px; }
    :host([data-style="cards"]) .group { border-bottom: 0; padding: 2px 0; }

    /* Paperclip on messages with attachments. */
    .clip { display: inline-flex; color: var(--fg-3); }
    .clip svg, .notice svg, .file svg, .bar svg {
      width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round;
    }
    .notice .shield { display: inline-flex; align-items: center; gap: 4px; }

    /* Attachments of a message in the thread (Gmail, Apple Mail). */
    .files { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
    .file {
      appearance: none; display: inline-flex; align-items: center; gap: 6px; max-width: 100%;
      border: 1px solid var(--line); border-radius: 8px; background: transparent; color: var(--fg);
      font: 12px/1.3 var(--tt-font, -apple-system, system-ui, sans-serif); padding: 5px 9px; cursor: pointer;
    }
    .file:hover { background: var(--hover); }
    .file .fname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 28ch; }
    .file .fsize { color: var(--fg-3); font-variant-numeric: tabular-nums; }

    /* Expand all / collapse all (Gmail). */
    .bar { display: flex; justify-content: flex-end; padding: 2px 0 4px; }
    .bar button {
      appearance: none; border: 0; background: transparent; color: var(--fg-2); cursor: pointer;
      display: inline-flex; align-items: center; gap: 5px; border-radius: 6px; padding: 3px 7px;
      font: 500 12px/1 var(--tt-font, -apple-system, system-ui, sans-serif);
    }
    .bar button:hover { background: var(--btn); color: var(--fg); }

    /* Smooth hover and focus. */
    .head, button { transition: background-color 120ms ease, color 120ms ease; }
    @media (prefers-reduced-motion: reduce) { .head, button { transition: none; } }
  `;

  /**
   * Notice above the shown message (Apple Mail's mailing-list banner): what
   * the message is on the left, its actions (copy code, unsubscribe) on the
   * right. A framed strip, so it reads as part of the viewer, not of the mail.
   */
  const TOOLS_CSS = `
    :host {
      all: initial; display: block; margin: 0 0 16px;
      font: 12px/1.35 var(--tt-font, -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif);
      --fg: var(--tt-fg, #232324);
      --fg-2: color-mix(in srgb, var(--fg) 62%, transparent);
      --line: color-mix(in srgb, var(--fg) 13%, transparent);
      --accent: var(--tt-accent, #187df6);
      color: var(--fg);
    }
    .tools {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px;
      padding: 6px 6px 6px 12px; min-height: 28px;
      border: 1px solid var(--line); border-radius: 10px;
      background: color-mix(in srgb, var(--fg) 4%, transparent);
    }
    .note { flex: 1 1 14em; min-width: 0; display: flex; align-items: center; gap: 7px; color: var(--fg-2); }
    .note:empty { display: none; }
    .note b { font-weight: 600; color: var(--fg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .note span { white-space: nowrap; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .note:not(:empty) + .actions { margin-inline-start: auto; }
    button {
      appearance: none; display: inline-flex; align-items: center; gap: 6px;
      border: 1px solid var(--line); border-radius: 7px;
      background: color-mix(in srgb, var(--fg) 3%, transparent); color: var(--fg);
      font: inherit; font-weight: 500; padding: 4px 10px 4px 8px; cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease;
    }
    button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    button.done { border-color: color-mix(in srgb, var(--accent) 50%, transparent); color: var(--accent); }
    svg { flex: none; width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
    .code { font: 600 13px/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: 1px; }
    @media (prefers-reduced-motion: reduce) { button { transition: none; } }
  `;

  // ------------------------------------------------------------ HTML seguro

  const REMOTE = /^\s*(?:https?:)?\/\//i;
  const REMOTE_URL = /url\(\s*(['"]?)\s*(?:https?:)?\/\/[^)]*\)/gi;

  /**
   * Limpia el HTML de un mensaje del hilo para pintarlo en shadow DOM: sin
   * scripts, formularios ni marcos, y sin contenido remoto salvo que se pida.
   * Devuelve { node, remote, trackers }: remote indica si se bloqueó algo y
   * trackers cuántas imágenes de seguimiento se quitaron (siempre, aunque se
   * permita el contenido remoto, si el ajuste blockTrackers está activo).
   */
  function sanitize(html, allowRemote) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    let remote = false;
    let trackers = 0;
    if (SETTINGS.blockTrackers !== false) {
      for (const img of doc.querySelectorAll("img")) {
        if (isTracker(img)) {
          img.remove();
          trackers++;
        }
      }
    }
    doc.querySelectorAll("script, noscript, iframe, frame, frameset, object, embed, applet, form, input, textarea, select, button, link, meta, base, title, svg script").forEach((n) => n.remove());
    const css = [...doc.querySelectorAll("style")].map((st) => {
      const text = st.textContent;
      st.remove();
      return text;
    });
    for (const node of doc.body.querySelectorAll("*")) {
      for (const attr of [...node.attributes]) {
        const name = attr.name.toLowerCase();
        const value = attr.value;
        if (name.startsWith("on") || /^\s*(javascript|vbscript|data:text\/html)/i.test(value) && /^(href|src|action|xlink:href|formaction)$/.test(name)) {
          node.removeAttribute(attr.name);
          continue;
        }
        if ((name === "src" || name === "background" || name === "poster") && REMOTE.test(value)) {
          remote = true;
          if (!allowRemote) node.removeAttribute(attr.name);
        } else if (name === "srcset" && /(?:https?:)?\/\//i.test(value)) {
          remote = true;
          if (!allowRemote) node.removeAttribute(attr.name);
        } else if (name === "style" && REMOTE_URL.test(value)) {
          remote = true;
          REMOTE_URL.lastIndex = 0;
          if (!allowRemote) node.setAttribute("style", value.replace(REMOTE_URL, "none"));
        }
        REMOTE_URL.lastIndex = 0;
      }
    }
    let styleText = css
      .join("\n")
      .replace(/@import[^;]+;/gi, "")
      // Los estilos del correo para html/body se aplican a su contenedor.
      .replace(/(^|[\s,}])(html|body)(?=[\s,{.:#\[>])/gi, "$1.tt-mail");
    if (REMOTE_URL.test(styleText)) {
      remote = true;
      if (!allowRemote) styleText = styleText.replace(REMOTE_URL, "none");
    }
    REMOTE_URL.lastIndex = 0;

    const wrap = document.createElement("div");
    wrap.className = "tt-mail";
    const bodyStyle = doc.body.getAttribute("style");
    if (bodyStyle) wrap.setAttribute("style", bodyStyle);
    if (doc.body.getAttribute("bgcolor")) wrap.style.backgroundColor = doc.body.getAttribute("bgcolor");
    if (styleText.trim()) {
      const st = document.createElement("style");
      st.textContent = styleText;
      wrap.append(st);
    }
    wrap.append(...[...doc.body.childNodes].map((n) => document.importNode(n, true)));
    return { node: wrap, remote, trackers };
  }

  /** Text and background color of the displayed message. */
  function pageColors() {
    const cs = getComputedStyle(document.body);
    const fg = cs.color || "#232324";
    let bg = cs.backgroundColor;
    if (!bg || bg === "transparent" || /rgba\(.*,\s*0\)$/.test(bg)) bg = getComputedStyle(document.documentElement).backgroundColor;
    const rgb = (fg.match(/\d+(\.\d+)?/g) || [35, 35, 36]).map(Number);
    const dark = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.6; // light text → dark page
    return { fg, bg, dark };
  }

  function themeHost(node) {
    const { fg, dark } = pageColors();
    node.style.setProperty("--tt-fg", fg);
    node.toggleAttribute("data-dark", dark);
    node.toggleAttribute("data-hide-email", SETTINGS.showEmail === false);
    node.setAttribute("data-html-card", SETTINGS.htmlCard || "card");
    node.setAttribute("data-style", SETTINGS.conversationStyle || "flat");
  }

  /** Settings that apply to the whole message document. */
  function applyDocumentSettings(s) {
    const root = document.documentElement;
    root.classList.add("thunder-theme");
    root.classList.toggle("thunder-theme-proportional", !!s.plainTextProportional);
    root.classList.toggle("thunder-theme-html-font", s.htmlFont !== false);
    if (s.fontStack) root.style.setProperty("--tt-font", s.fontStack);
    root.style.setProperty("--tt-accent", s.systemAccent ? "AccentColor" : s.accent || "#187df6");
    root.style.setProperty("--tt-body-size", `${s.bodySize || 14}px`);
    root.style.setProperty("--tt-line-height", String((s.lineHeight || 150) / 100));
    if (s.readingWidth > 0) root.style.setProperty("--tt-reading-width", `${s.readingWidth}px`);
    else root.style.removeProperty("--tt-reading-width");
    root.classList.toggle("thunder-theme-centered", s.readingWidth > 0);
  }

  class Conversation {
    constructor(data) {
      this.data = data;
      this.settings = data.settings;
      this.bodies = new Map();
      this.renderers = new Map();
      /** Every card's controls, and the "N more" groups not yet opened. */
      this.cards = [];
      this.groups = new Set();
    }

    /** Fills in the previews that the first response didn't include. */
    async loadSnippets() {
      const missing = this.data.messages.filter((m) => m.snippet == null && m.id !== this.data.currentId).map((m) => m.id);
      if (!missing.length) return;
      let out;
      try {
        out = await send({ cmd: "tt:snippets", ids: missing });
      } catch {
        return;
      }
      for (const m of this.data.messages) {
        if (out?.[m.id] == null) continue;
        m.snippet = out[m.id];
        this.renderers.get(m.id)?.();
      }
    }

    mount() {
      const msgs = this.data.messages;
      const idx = msgs.findIndex((m) => m.id === this.data.currentId);
      const older = msgs.slice(0, idx);
      const newer = msgs.slice(idx + 1);
      const current = msgs[idx];
      // Newest first (Apple Mail, Outlook): newer messages above the one shown,
      // older ones below, both lists from newest to oldest.
      const newestFirst = this.settings.conversationOrder === "newest";
      const above = newestFirst ? newer.slice().reverse() : older;
      const below = newestFirst ? older.slice().reverse() : newer;

      this.before = this.host(BEFORE_ID);
      this.after = this.host(AFTER_ID);
      this.header = this.host(HEADER_ID);

      // The older messages can be grouped; the newer ones are always listed.
      if (above.length + below.length >= 2) this.before.shadowRoot.append(this.bar());
      this.before.shadowRoot.append(this.list(above, !newestFirst));

      // Cabecera del mensaje mostrado (el cuerpo es el nativo).
      this.header.shadowRoot.append(this.currentHead(current));

      if (below.length) this.after.shadowRoot.append(this.list(below, newestFirst));
      else this.after.remove();

      this.place(below.length > 0);
      // Unread messages open in microtasks: the label follows them.
      queueMicrotask(() => this.updateBar());
      this.scroll();
      this.loadSnippets();
    }

    /**
     * A list of collapsed (or, if unread, expanded) messages. With grouping,
     * the first and the last two stay visible and the read ones in between
     * collapse into a "N more messages" button.
     */
    list(items, groupable) {
      const list = el("div", { class: "list" });
      const expand = (m) => this.settings.expandUnread && !m.read;
      const firstUnreadIdx = items.findIndex(expand);
      const collapsible = groupable && items.length > (this.settings.groupAfter || 4);
      let group = [];
      const flushGroup = () => {
        if (!group.length) return;
        if (group.length < 2) {
          for (const m of group) list.append(this.card(m, false));
        } else {
          const items = group;
          const btn = el("button", { class: "more", text: t("moreMessages", `${items.length} mensajes más`, [String(items.length)]) });
          const row = el("div", { class: "group" }, btn);
          const openGroup = () => {
            this.groups.delete(openGroup);
            row.replaceWith(...items.map((m) => this.card(m, false)));
            this.updateBar();
          };
          this.groups.add(openGroup);
          btn.addEventListener("click", openGroup);
          list.append(row);
        }
        group = [];
      };
      items.forEach((m, i) => {
        const auto = expand(m);
        const keep = !collapsible || i === 0 || i >= items.length - 2 || auto || i === firstUnreadIdx;
        if (keep) {
          flushGroup();
          list.append(this.card(m, auto));
        } else {
          group.push(m);
        }
      });
      flushGroup();
      return list;
    }

    /** "Expand all" / "Collapse all" button above the thread. */
    bar() {
      this.barButton = el("button", { type: "button" });
      this.barButton.addEventListener("click", () => {
        if (this.allOpen()) {
          for (const c of this.cards) c.close();
        } else {
          for (const open of [...this.groups]) open();
          for (const c of this.cards) c.open();
        }
        this.updateBar();
      });
      this.updateBar();
      return el("div", { class: "bar" }, this.barButton);
    }

    allOpen() {
      return !this.groups.size && this.cards.length > 0 && this.cards.every((c) => c.isOpen());
    }

    updateBar() {
      const b = this.barButton;
      if (!b) return;
      const open = this.allOpen();
      const label = open ? t("collapseAll", "Collapse all") : t("expandAll", "Expand all");
      b.replaceChildren(icon(open ? "collapse" : "expand"), document.createTextNode(label));
      b.setAttribute("aria-expanded", String(open));
    }

    host(id) {
      document.getElementById(id)?.remove();
      const node = document.createElement("div");
      node.id = id;
      themeHost(node);
      const root = node.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = UI_CSS;
      root.append(style);
      return node;
    }

    /** Coloca los bloques: antes del cuerpo (tras la franja de etiquetas) y al final. */
    place(hasAfter) {
      const body = document.body;
      const tags = document.getElementById("thunder-tags-bar");
      if (tags) tags.after(this.before, this.header);
      else body.prepend(this.before, this.header);
      if (hasAfter) body.append(this.after);
    }

    /** Deja a la vista el primer no leído desplegado o, si no hay, el mensaje mostrado. */
    scroll() {
      requestAnimationFrame(() => {
        const unread = this.before.shadowRoot.querySelector(".msg:not(.collapsed)");
        if (unread) {
          window.scrollTo(0, window.scrollY + unread.getBoundingClientRect().top - 4);
        } else if (this.before.shadowRoot.querySelector(".msg, .group")) {
          this.header.scrollIntoView({ block: "start" });
        }
      });
    }

    headParts(m, { collapsed, current }) {
      const from = parseAddress(m.author);
      const avatar = el("div", { class: "avatar", text: initials(m.author) });
      avatar.style.background = SETTINGS.avatarColors === "mono" ? "color-mix(in srgb, var(--fg) 45%, transparent)" : avatarColor(m.author);
      senderPhoto(from.email).then((url) => {
        if (!url) return;
        avatar.style.background = `#fff url("${url}") center / contain no-repeat`;
        avatar.style.color = "transparent";
      });
      const fromLine = el(
        "div",
        { class: "from" },
        !m.read && !current ? el("span", { class: "unread-dot", title: t("unread", "No leído") }) : null,
        el("span", { class: "name", text: shortName(m.author), title: m.author }),
        from.email !== from.name ? el("span", { class: "email", text: from.email }) : null
      );
      const flag = el("button", {
        class: `icon${m.flagged ? " flagged" : ""}`,
        title: t("star", "Star"),
        "aria-label": t("star", "Star"),
        "aria-pressed": String(!!m.flagged),
      });
      flag.append(icon("star"));
      flag.addEventListener("click", (e) => {
        e.stopPropagation();
        m.flagged = !m.flagged;
        flag.classList.toggle("flagged", m.flagged);
        flag.setAttribute("aria-pressed", String(m.flagged));
        send({ cmd: "tt:action", action: "flag", id: m.id, value: m.flagged });
      });
      const actions = el("div", { class: "actions" }, flag);
      for (const [action, label] of [
        ["reply", t("reply", "Responder")],
        ["replyAll", t("replyAll", "Responder a todos")],
        ["forward", t("forward", "Reenviar")],
        ...(current ? [] : [["open", t("openMessage", "Abrir en pestaña")]]),
      ]) {
        const b = el("button", { class: "icon", title: label, "aria-label": label });
        b.append(icon(action));
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          send({ cmd: "tt:action", action, id: m.id });
        });
        actions.append(b);
      }
      let clip = null;
      if (m.hasAttachments) {
        clip = el("span", { class: "clip", title: t("hasAttachments", "Has attachments") });
        clip.append(icon("clip"));
      }
      const right = el("div", { class: "right" }, clip, el("span", { class: "date", text: formatDate(m.date), title: fullDate(m.date) }), actions);
      const to = [...(m.recipients || []), ...(m.ccList || [])].map(shortName);
      const sub = el("div", {
        class: "sub",
        text: collapsed ? m.snippet || "" : to.length ? t("toList", `para ${to.join(", ")}`, [to.join(", ")]) : "",
        title: collapsed ? null : [...(m.recipients || []), ...(m.ccList || [])].join(", "),
      });
      return [avatar, fromLine, right, sub];
    }

    currentHead(m) {
      const wrap = el("div", { class: "msg current" });
      wrap.append(el("div", { class: "head" }, ...this.headParts(m, { collapsed: false, current: true })));
      return wrap;
    }

    card(m, expanded) {
      const wrap = el("div", { class: `msg${expanded ? "" : " collapsed"}` });
      const head = el("div", { class: "head", role: "button", tabindex: "0" });
      const render = () => {
        const collapsed = wrap.classList.contains("collapsed");
        head.setAttribute("aria-expanded", String(!collapsed));
        head.replaceChildren(...this.headParts(m, { collapsed, current: false }));
      };
      render();
      this.renderers.set(m.id, render);
      const body = el("div", { class: "body", hidden: !expanded });
      wrap.append(head, body);
      const open = async () => {
        wrap.classList.remove("collapsed");
        body.hidden = false;
        render();
        if (!body.dataset.loaded) {
          body.dataset.loaded = "1";
          const marksRead = this.settings.markReadOnExpand !== false;
          await this.fillBody(m, body, marksRead);
          if (!m.read && marksRead) {
            m.read = true;
            render();
          }
        }
      };
      const close = () => {
        if (wrap.classList.contains("collapsed")) return;
        wrap.classList.add("collapsed");
        body.hidden = true;
        render();
      };
      const toggle = () => {
        if (wrap.classList.contains("collapsed")) open();
        else close();
        this.updateBar();
      };
      this.cards.push({
        open: () => wrap.classList.contains("collapsed") && open(),
        close,
        isOpen: () => !wrap.classList.contains("collapsed"),
      });
      head.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        toggle();
      });
      head.addEventListener("keydown", (e) => {
        if (e.target !== head) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });
      head.addEventListener("dblclick", (e) => {
        if (e.target.closest("button")) return;
        send({ cmd: "tt:action", action: "open", id: m.id });
      });
      if (expanded) {
        wrap.classList.add("collapsed");
        queueMicrotask(open);
      }
      return wrap;
    }

    /** Chips for the attachments of a message of the thread. */
    files(m, attachments) {
      if (!attachments.length) return null;
      const wrap = el("div", { class: "files", role: "list", "aria-label": t("attachments", "Attachments") });
      for (const a of attachments) {
        const name = a.name || t("attachment", "Attachment");
        const b = el("button", { class: "file", type: "button", role: "listitem", title: t("openAttachment", `Open ${name}`, [name]) });
        b.append(icon("clip"), el("span", { class: "fname", text: name }), a.size ? el("span", { class: "fsize", text: formatSize(a.size) }) : null);
        b.addEventListener("click", () => {
          send({ cmd: "tt:openAttachment", id: m.id, partName: a.partName }).catch((e) => console.error("Thunder Theme:", e));
        });
        wrap.append(b);
      }
      return wrap;
    }

    async fillBody(m, container, marksRead = true) {
      container.replaceChildren(el("div", { class: "loading", text: t("loading", "Cargando…") }));
      let body;
      try {
        body = await send({ cmd: "tt:body", id: m.id, markRead: !m.read && marksRead });
      } catch (e) {
        console.error("Thunder Theme:", e);
        container.replaceChildren(el("div", { class: "loading", text: t("loadError", "No se pudo cargar el mensaje") }));
        return;
      }
      const isHtml = body.html != null;
      const files = this.files(m, body.attachments || []);
      const draw = (allowRemote) => {
        // Cada cuerpo en su propio shadow root: su CSS no sale de ahí.
        const invert = isHtml && SETTINGS.htmlCard === "dark" && pageColors().dark;
        const host = el("div", { class: `mail ${isHtml ? "html" : "plain"}${SETTINGS.htmlCard === "asis" ? " asis" : ""}${invert ? " invert" : ""}` });
        const root = host.attachShadow({ mode: "open" });
        const base = document.createElement("style");
        base.textContent = MAIL_CSS;
        root.append(base);
        let remote = false;
        let trackers = 0;
        if (isHtml) {
          const out = sanitize(body.html, allowRemote);
          remote = out.remote;
          trackers = out.trackers;
          root.append(out.node);
        } else {
          const wrap = document.createElement("div");
          wrap.className = "tt-mail tt-text";
          wrap.innerHTML = plainToHtml(body.text || "");
          root.append(wrap);
        }
        const mail = root.querySelector(".tt-mail");
        if (this.settings.foldQuotes) {
          foldQuotes(mail, (onToggle) => {
            const b = document.createElement("button");
            b.className = "tt-dots";
            b.textContent = "•••";
            b.title = t("showQuoted", "Show quoted text");
            b.setAttribute("aria-label", b.title);
            b.setAttribute("aria-expanded", "false");
            b.addEventListener("click", () => {
              const shown = onToggle();
              b.title = shown ? t("hideQuoted", "Hide quoted text") : t("showQuoted", "Show quoted text");
              b.setAttribute("aria-label", b.title);
              b.setAttribute("aria-expanded", String(shown));
            });
            return b;
          });
        }
        mail.addEventListener("click", (e) => {
          const a = e.target.closest?.("a[href]");
          if (!a) return;
          e.preventDefault();
          e.stopPropagation();
          send({ cmd: "tt:openLink", url: a.href });
        });
        const nodes = [];
        const notice = [];
        if (remote && !allowRemote) {
          const btn = el("button", { text: t("showImages", "Mostrar imágenes") });
          btn.addEventListener("click", () => draw(true));
          notice.push(el("span", { text: t("remoteBlocked", "Se ha bloqueado el contenido remoto.") }), btn);
        }
        if (trackers) {
          const label = trackers === 1 ? t("trackerBlocked", "1 tracker blocked") : t("trackersBlocked", `${trackers} trackers blocked`, [String(trackers)]);
          const shield = el("span", { class: "shield", title: t("trackersHint", "Invisible images that tell the sender when you open the message.") });
          shield.append(icon("shield"), document.createTextNode(label));
          notice.push(shield);
        }
        if (notice.length) nodes.push(el("div", { class: "notice" }, ...notice));
        nodes.push(host);
        if (files) nodes.push(files);
        container.replaceChildren(...nodes);
      };
      draw(false);
    }
  }

  // ------------------------------------------------------------ Herramientas

  /**
   * Bar above the shown message (Gmail, Apple Mail, Outlook): copy a one-time
   * code, and unsubscribe from a mailing list. Created only when needed.
   */
  class Tools {
    constructor() {
      this.host = null;
      this.row = null;
      this.note = null;
    }

    ensure() {
      if (this.host?.isConnected) return this.row;
      document.getElementById(TOOLS_ID)?.remove();
      const host = document.createElement("div");
      host.id = TOOLS_ID;
      host.style.setProperty("--tt-fg", pageColors().fg);
      const root = host.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = TOOLS_CSS;
      this.note = el("div", { class: "note" });
      this.row = el("div", { class: "actions" });
      root.append(style, el("div", { class: "tools" }, this.note, this.row));
      // After the conversation header or the labels, else at the top.
      const anchor = document.getElementById(HEADER_ID) || document.getElementById("thunder-tags-bar");
      if (anchor) anchor.after(host);
      else document.body.prepend(host);
      this.host = host;
      return this.row;
    }

    code(code) {
      const label = el("span", { text: t("copyCode", "Copy code") });
      const b = el("button", { type: "button", title: t("copyCodeHint", "Copy the one-time code to the clipboard") });
      b.append(icon("copy"), label, el("span", { class: "code", text: code }));
      b.addEventListener("click", async () => {
        try {
          await send({ cmd: "tt:copy", text: code });
        } catch {
          try {
            await navigator.clipboard.writeText(code);
          } catch (e) {
            console.error("Thunder Theme:", e);
            return;
          }
        }
        b.classList.add("done");
        b.firstChild.replaceWith(icon("check"));
        label.textContent = t("copied", "Copied");
        clearTimeout(b._t);
        b._t = setTimeout(() => {
          b.classList.remove("done");
          b.firstChild.replaceWith(icon("copy"));
          label.textContent = t("copyCode", "Copy code");
        }, 2000);
      });
      this.ensure().prepend(b);
    }

    unsubscribe(info) {
      const hint = info.kind === "web" ? t("unsubscribeWeb", "Opens the sender's unsubscribe page in your browser") : t("unsubscribeMail", "Writes the unsubscribe email for you to send");
      const b = el("button", { type: "button", title: info.list ? `${info.list} · ${hint}` : hint });
      b.append(icon("unsubscribe"), el("span", { text: t("unsubscribe", "Unsubscribe") }));
      b.addEventListener("click", () => {
        send({ cmd: "tt:openLink", url: info.url }).catch((e) => console.error("Thunder Theme:", e));
      });
      const row = this.ensure();
      this.note.replaceChildren(
        icon("list"),
        info.list
          ? el("span", { text: t("mailingListNamed", "Mailing list") })
          : el("span", { text: t("mailingList", "This message is from a mailing list") }),
        info.list ? el("b", { text: info.list, title: info.list }) : null
      );
      row.append(b);
    }
  }

  // ------------------------------------------------------------ Arranque

  /** El cuerpo se oculta hasta montar la vista para evitar saltos (ver message.css). */
  const reveal = () => document.documentElement.classList.add("thunder-theme-ready");

  // At document_start: the request goes out while the message is still parsing.
  const dataPromise = send({ cmd: "tt:conversation" }).catch(() => null);
  const unsubscribePromise = send({ cmd: "tt:unsubscribe" }).catch(() => null);
  const domReady = new Promise((resolve) => {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", resolve, { once: true });
    else resolve();
  });

  async function start() {
    const [data] = await Promise.all([dataPromise, domReady]);
    if (!data || !document.body) return reveal();
    SETTINGS = data.settings || {};
    applyDocumentSettings(SETTINGS);

    if (data.enabled && data.messages?.length > 1) {
      try {
        new Conversation(data).mount();
      } catch (e) {
        console.error("Thunder Theme:", e);
      }
    }
    if (data.settings?.foldQuotes) {
      try {
        foldQuotes(document.body, nativeToggle);
      } catch (e) {
        console.error("Thunder Theme:", e);
      }
    }
    const tools = new Tools();
    if (SETTINGS.copyCodes) {
      try {
        // innerText leaves out the folded quotes and the theme's own blocks.
        const code = findCode(document.body.innerText);
        if (code) tools.code(code);
      } catch (e) {
        console.error("Thunder Theme:", e);
      }
    }
    reveal();
    if (SETTINGS.unsubscribe) {
      const info = await unsubscribePromise;
      if (info?.url) tools.unsubscribe(info);
    }
  }

  start();
})();
