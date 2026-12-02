#!/usr/bin/env node
// Generates the listing screenshots (docs/screenshots/*.png, 1280×800) with a
// throw-away Thunderbird profile: a Local Folders account filled with sample
// mail, the development build of the extension installed, and the theme's
// screenshot mode (extensions.thunder-theme.selftest.shot) capturing the
// window and quitting.
//
// Usage: node scripts/screenshots.mjs [--lang en|es] [--langpack file.xpi] [--out dir] [shot ...]
//
// --lang picks the language of the sample mail and of Thunderbird's interface.
// A Thunderbird build only ships its own language complete: to capture an
// English interface with a localized build, pass that version's en-US
// language pack with --langpack.
// Needs Thunderbird (THUNDERBIRD=/path/to/thunderbird to override) and
// ImageMagick (`magick`) to scale the captures to 1280×800.
// Your own Thunderbird profile is never touched.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let outDir = path.join(root, "docs", "screenshots");
const THUNDERBIRD =
  process.env.THUNDERBIRD ||
  (process.platform === "darwin" ? "/Applications/Thunderbird.app/Contents/MacOS/thunderbird" : "thunderbird");
const { PRESETS } = await import(path.join(root, "shared", "settings.js"));
const ID = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8")).browser_specific_settings.gecko.id;

/** Each screenshot: theme settings, colour scheme and what to show. */
const SHOTS = [
  { name: "1-conversation-light", dark: false, select: 0, settings: {} },
  { name: "2-conversation-dark", dark: true, select: 0, settings: {} },
  {
    name: "3-customized",
    dark: false,
    select: 3,
    settings: { accent: "#8e5cf7", sidebarStyle: "tinted", avatarShape: "rounded", folderCounts: "badge", selection: "tinted" },
  },
  { name: "4-settings", dark: true, options: true, settings: {} },
  { name: "4b-settings-layout", dark: false, options: "#h-layout", settings: {}, extra: true },
  { name: "4c-settings-conversation", dark: false, options: "#h-conversation", settings: {}, extra: true },
  // Ready-made styles from the settings page (run them by name).
  { name: "5-style-apple", dark: false, select: 0, preset: "apple", extra: true },
  { name: "6-style-outlook", dark: false, select: 0, preset: "outlook", extra: true },
  { name: "7-style-gmail", dark: false, select: 0, preset: "gmail", extra: true },
  { name: "8-style-compact", dark: true, select: 0, preset: "compact", extra: true },
  { name: "10-dark-html-sheet", dark: true, select: 4, settings: {}, extra: true, prefs: { "mail.dark-reader.enabled": false } },
  { name: "11-dark-html-darkened", dark: true, select: 4, settings: {}, extra: true, prefs: { "mail.dark-reader.enabled": true } },
  { name: "9-dark-midnight", dark: true, select: 0, settings: { darkPalette: "midnight", conversationStyle: "cards" }, extra: true },
];

/** Thunderbird preferences for a preset's window layout. */
const LAYOUT_PREFS = {
  paneLayout: "mail.pane_config.dynamic",
  listView: "mail.threadpane.listview",
  cardRows: "mail.threadpane.cardsview.rowcount",
  density: "mail.uidensity",
};
for (const shot of SHOTS) {
  if (!shot.preset) continue;
  const { settings, layout } = PRESETS[shot.preset];
  shot.settings = settings;
  // Header customization lives in Thunderbird's xulStore, not in preferences.
  shot.prefs = Object.fromEntries(Object.entries(layout).filter(([k]) => LAYOUT_PREFS[k]).map(([k, v]) => [LAYOUT_PREFS[k], v]));
}

// ------------------------------------------------------------ Options

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const LANG = option("--lang") || "en";
const LANGPACK = option("--langpack");
const OUT = option("--out");
const only = args;

/** Spanish version of the sample mail (English is the source). */
const ES = {
  "IT Support": "Soporte IT",
  "The Morning Brief": "El Resumen Matinal",
  "Acme Cloud Billing": "Acme Cloud Facturación",
  "Q1 launch plan": "Plan de lanzamiento del T1",
  "Re: Q1 launch plan": "Re: Plan de lanzamiento del T1",
  "Hi Alex,\n\nHere's the draft launch plan for Q1. The main open points are the pricing page and the onboarding emails.\n\nCould we review it together this week?\n\nThanks,\nAna":
    "Hola, Alex:\n\nTe paso el borrador del plan de lanzamiento del T1. Lo principal pendiente es la página de precios y los correos de bienvenida.\n\n¿Lo revisamos juntos esta semana?\n\nGracias,\nAna",
  "Thanks Ana, it looks solid. Thursday at 10:00 works for me.\n\nMarta, could you take a look at the onboarding emails before then?\n\nAlex\n\nOn the previous day, Ana García wrote:\n> Here's the draft launch plan for Q1.":
    "Gracias, Ana, tiene muy buena pinta. El jueves a las 10:00 me va bien.\n\nMarta, ¿puedes echar un vistazo a los correos de bienvenida antes?\n\nAlex\n\nAna García escribió:\n> Te paso el borrador del plan de lanzamiento del T1.",
  "Done! I've left comments on the onboarding sequence: the second email feels too long, and I'd move the pricing link to the top.\n\nSee you on Thursday.\nMarta\n\nAlex Morgan wrote:\n> Marta, could you take a look at the onboarding emails before then?":
    "¡Hecho! He dejado comentarios en la secuencia de bienvenida: el segundo correo se hace largo y subiría el enlace a precios arriba del todo.\n\nNos vemos el jueves.\nMarta\n\nAlex Morgan escribió:\n> Marta, ¿puedes echar un vistazo a los correos de bienvenida antes?",
  "Perfect, thank you both. I've booked the meeting room for Thursday at 10:00 and I'll bring the updated pricing mock-ups.\n\nAna\n\n-- \nAna García\nProduct Design\n\nMarta Ruiz wrote:\n> Done! I've left comments on the onboarding sequence.":
    "Perfecto, gracias a los dos. He reservado la sala para el jueves a las 10:00 y llevaré los nuevos diseños de precios.\n\nAna\n\n-- \nAna García\nDiseño de producto\n\nMarta Ruiz escribió:\n> ¡Hecho! He dejado comentarios en la secuencia de bienvenida.",
  "Build passed: thunder-theme main #128": "Compilación correcta: thunder-theme main #128",
  "All checks passed for commit 3f2a9c1 on main.\n\nDuration: 1m 42s": "Todas las comprobaciones han pasado en el commit 3f2a9c1 de main.\n\nDuración: 1 min 42 s",
  "Release notes draft": "Borrador de las notas de versión",
  "Hi Alex,\n\nThe release notes draft is ready for review. I kept it short and moved the technical details to the changelog.\n\nHugo":
    "Hola, Alex:\n\nEl borrador de las notas de versión está listo para revisar. Lo he dejado corto y he pasado los detalles técnicos al registro de cambios.\n\nHugo",
  "Dinner on Friday? 🍝": "¿Cenamos el viernes? 🍝",
  "Hey! A few of us are going to the new Italian place on Friday at 8. Want to join?\n\nLucía":
    "¡Hola! Unos cuantos vamos al italiano nuevo el viernes a las 8. ¿Te apuntas?\n\nLucía",
  "Contract renewal": "Renovación del contrato",
  "Re: Contract renewal": "Re: Renovación del contrato",
  "Hello Alex,\n\nAttached you'll find the renewal terms for next year. Let me know if you have any questions.\n\nBest regards,\nSofía":
    "Hola, Alex:\n\nTe adjunto las condiciones de renovación para el año que viene. Dime si tienes cualquier duda.\n\nUn saludo,\nSofía",
  "Hi Alex,\n\nJust following up: could you confirm the start date before Friday?\n\nThanks,\nSofía\n\nSofía Navarro wrote:\n> Attached you'll find the renewal terms for next year.":
    "Hola, Alex:\n\nTe escribo para recordártelo: ¿puedes confirmarme la fecha de inicio antes del viernes?\n\nGracias,\nSofía\n\nSofía Navarro escribió:\n> Te adjunto las condiciones de renovación para el año que viene.",
  "Your receipt for December": "Tu recibo de diciembre",
  "Five ideas for a calmer inbox": "Cinco ideas para una bandeja de entrada más tranquila",
  "Office move — new desk plan": "Mudanza de oficina: nuevo plano de puestos",
  "Hi all,\n\nThe new desk plan for the second floor is attached. Moving day is the 15th.\n\nCarlos":
    "Hola a todos:\n\nOs adjunto el nuevo plano de puestos de la segunda planta. La mudanza es el día 15.\n\nCarlos",
  "Scheduled maintenance this weekend": "Mantenimiento programado este fin de semana",
  "The VPN will be unavailable on Saturday from 22:00 to 02:00 while we upgrade the gateways.":
    "La VPN no estará disponible el sábado de 22:00 a 02:00 mientras actualizamos las pasarelas.",
  "Team offsite photos": "Fotos de la jornada de equipo",
  "Here they are!": "¡Aquí están!",
  "Thanks for your payment. Here's your receipt.": "Gracias por tu pago. Aquí tienes tu recibo.",
  "Team plan · 5 seats": "Plan Equipo · 5 usuarios",
  "VAT": "IVA",
  "Batch your email, turn off badges, and let conversations — not single messages — be the unit of work.":
    "Agrupa el correo, quita los contadores y trabaja por conversaciones, no por mensajes sueltos.",
  "Read in threads": "Lee por hilos",
  "Archive, don't file": "Archiva, no clasifiques",
  "Use labels sparingly": "Usa pocas etiquetas",
  "Unsubscribe weekly": "Date de baja cada semana",
  "Close the app": "Cierra la aplicación",
  Projects: "Proyectos",
  Receipts: "Recibos",
};
const tr = (text) => (LANG === "es" ? text.replace(/[^<>]+/g, (part) => ES[part.trim()] ? part.replace(part.trim(), ES[part.trim()]) : part) : text);

// ------------------------------------------------------------ Sample mail

const ME = { name: "Alex Morgan", email: "alex@example.com" };
const P = {
  ana: { name: "Ana García", email: "ana@example.com" },
  marta: { name: "Marta Ruiz", email: "marta@example.com" },
  hugo: { name: "Hugo Meana", email: "hugo@example.com" },
  lucia: { name: "Lucía Fernández", email: "lucia@example.org" },
  sofia: { name: "Sofía Navarro", email: "sofia@example.net" },
  carlos: { name: "Carlos Vidal", email: "carlos@example.com" },
  ci: { name: "Nimbus CI", email: "builds@nimbus.example" },
  billing: { name: "Acme Cloud Billing", email: "billing@acme.example" },
  brief: { name: "The Morning Brief", email: "hello@brief.example" },
  it: { name: "IT Support", email: "it@example.com" },
};

/** Date relative to now: days ago, at a fixed time of day. */
function at(daysAgo, hh, mm) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hh, mm, 0, 0);
  return d;
}

const addr = (p) => `${p.name.normalize("NFC")} <${p.email}>`;
// RFC 2047 for non-ASCII display names and subjects.
const enc = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);
const encAddr = (p) => `${enc(tr(p.name))} <${p.email}>`;

let seq = 0;
function message({ from, to = [ME], cc = [], subject, date, body, html, id, refs = [], read = true, flagged = false, keys = "" }) {
  subject = tr(subject);
  body = body && (ES[body] && LANG === "es" ? ES[body] : body);
  html = html && tr(html);
  const messageId = id || `<sample-${++seq}@thunder-theme.example>`;
  const status = (read ? 0x1 : 0) | (flagged ? 0x4 : 0);
  const headers = [
    `From: ${encAddr(from)}`,
    `To: ${to.map(encAddr).join(", ")}`,
    ...(cc.length ? [`Cc: ${cc.map(encAddr).join(", ")}`] : []),
    `Subject: ${enc(subject)}`,
    `Date: ${date.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: ${messageId}`,
    ...(refs.length ? [`In-Reply-To: ${refs.at(-1)}`, `References: ${refs.join(" ")}`] : []),
    "MIME-Version: 1.0",
    html ? "Content-Type: text/html; charset=UTF-8" : "Content-Type: text/plain; charset=UTF-8; format=flowed",
    "Content-Transfer-Encoding: 8bit",
    `X-Mozilla-Status: ${status.toString(16).padStart(4, "0")}`,
    "X-Mozilla-Status2: 00000000",
    `X-Mozilla-Keys: ${keys.padEnd(80)}`,
  ];
  const text = (html || body).replace(/\r?\n/g, "\n").replace(/^(>*From )/gm, ">$1");
  const envelope = `From - ${date.toUTCString().replace(/,/, "").replace(" GMT", "")}`;
  return { messageId, mbox: `${envelope}\n${headers.join("\n")}\n\n${text}\n\n`, date };
}

function sampleMail() {
  const inbox = [];
  // Conversation shown in the screenshots.
  const t1 = message({
    from: P.ana,
    cc: [P.marta],
    subject: "Q1 launch plan",
    date: at(2, 10, 12),
    body: "Hi Alex,\n\nHere's the draft launch plan for Q1. The main open points are the pricing page and the onboarding emails.\n\nCould we review it together this week?\n\nThanks,\nAna",
  });
  const t2 = message({
    from: ME,
    to: [P.ana],
    cc: [P.marta],
    subject: "Re: Q1 launch plan",
    date: at(1, 9, 30),
    refs: [t1.messageId],
    body: "Thanks Ana, it looks solid. Thursday at 10:00 works for me.\n\nMarta, could you take a look at the onboarding emails before then?\n\nAlex\n\nOn the previous day, Ana García wrote:\n> Here's the draft launch plan for Q1.",
  });
  const t3 = message({
    from: P.marta,
    to: [ME, P.ana],
    subject: "Re: Q1 launch plan",
    date: at(1, 17, 48),
    refs: [t1.messageId, t2.messageId],
    read: false,
    body: "Done! I've left comments on the onboarding sequence: the second email feels too long, and I'd move the pricing link to the top.\n\nSee you on Thursday.\nMarta\n\nAlex Morgan wrote:\n> Marta, could you take a look at the onboarding emails before then?",
  });
  const t4 = message({
    from: P.ana,
    to: [ME, P.marta],
    subject: "Re: Q1 launch plan",
    date: at(0, 9, 41),
    refs: [t1.messageId, t2.messageId, t3.messageId],
    read: false,
    keys: "$label2",
    body: "Perfect, thank you both. I've booked the meeting room for Thursday at 10:00 and I'll bring the updated pricing mock-ups.\n\nAna\n\n-- \nAna García\nProduct Design\n\nMarta Ruiz wrote:\n> Done! I've left comments on the onboarding sequence.",
  });
  inbox.push(t1, t2, t3, t4);

  inbox.push(
    message({
      from: P.ci,
      subject: "Build passed: thunder-theme main #128",
      date: at(0, 8, 32),
      read: false,
      body: "All checks passed for commit 3f2a9c1 on main.\n\nDuration: 1m 42s",
    }),
    message({
      from: P.hugo,
      subject: "Release notes draft",
      date: at(1, 16, 5),
      flagged: true,
      keys: "$label1",
      body: "Hi Alex,\n\nThe release notes draft is ready for review. I kept it short and moved the technical details to the changelog.\n\nHugo",
    }),
    message({
      from: P.lucia,
      subject: "Dinner on Friday? 🍝",
      date: at(1, 13, 20),
      read: false,
      keys: "$label3",
      body: "Hey! A few of us are going to the new Italian place on Friday at 8. Want to join?\n\nLucía",
    })
  );

  const s1 = message({
    from: P.sofia,
    subject: "Contract renewal",
    date: at(5, 11, 0),
    body: "Hello Alex,\n\nAttached you'll find the renewal terms for next year. Let me know if you have any questions.\n\nBest regards,\nSofía",
  });
  inbox.push(
    s1,
    message({
      from: P.sofia,
      subject: "Re: Contract renewal",
      date: at(3, 15, 22),
      refs: [s1.messageId],
      body: "Hi Alex,\n\nJust following up: could you confirm the start date before Friday?\n\nThanks,\nSofía\n\nSofía Navarro wrote:\n> Attached you'll find the renewal terms for next year.",
    }),
    message({
      from: P.billing,
      subject: "Your receipt for December",
      date: at(2, 7, 2),
      keys: "$label4",
      html: `<html><body style="font-family: -apple-system, Helvetica, sans-serif; color:#1d1d1f">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:16px 0;font-size:20px;font-weight:700">Acme Cloud</td></tr>
<tr><td style="padding:8px 0">Thanks for your payment. Here's your receipt.</td></tr>
<tr><td style="padding:12px;background:#f5f5f7;border-radius:8px">
<table width="100%"><tr><td>Team plan · 5 seats</td><td align="right"><b>€45.00</b></td></tr>
<tr><td>VAT</td><td align="right">€9.45</td></tr>
<tr><td><b>Total</b></td><td align="right"><b>€54.45</b></td></tr></table></td></tr>
</table></body></html>`,
    }),
    message({
      from: P.brief,
      subject: "Five ideas for a calmer inbox",
      date: at(3, 6, 30),
      html: `<html><body style="font-family: Georgia, serif; color:#222">
<h1 style="font-size:24px">Five ideas for a calmer inbox</h1>
<p>Batch your email, turn off badges, and let conversations — not single messages — be the unit of work.</p>
<ol><li>Read in threads</li><li>Archive, don't file</li><li>Use labels sparingly</li><li>Unsubscribe weekly</li><li>Close the app</li></ol>
</body></html>`,
    }),
    message({
      from: P.carlos,
      subject: "Office move — new desk plan",
      date: at(4, 12, 10),
      body: "Hi all,\n\nThe new desk plan for the second floor is attached. Moving day is the 15th.\n\nCarlos",
    }),
    message({
      from: P.it,
      subject: "Scheduled maintenance this weekend",
      date: at(6, 9, 0),
      body: "The VPN will be unavailable on Saturday from 22:00 to 02:00 while we upgrade the gateways.",
    })
  );

  const sent = [t2.mbox];
  const archives = [
    message({ from: P.hugo, subject: "Team offsite photos", date: at(20, 10, 0), body: "Here they are!" }).mbox,
  ];
  return {
    Inbox: inbox.sort((a, b) => a.date - b.date).map((m) => m.mbox),
    Sent: sent,
    Drafts: [],
    Archives: archives,
    Trash: [],
    [tr("Projects")]: [],
    [tr("Receipts")]: [],
  };
}

// ------------------------------------------------------------ Profile

function userPrefs(profile, shot, file) {
  const prefs = {
    "intl.locale.requested": LANG === "es" ? "es-ES" : "en-US",
    "intl.regional_prefs.use_os_locales": false,
    "mail.provider.suppress_dialog_on_startup": true,
    "mailnews.start_page.enabled": false,
    "mail.shell.checkDefaultClient": false,
    "mail.rights.override": true,
    "mail.spotlight.firstRunDone": true,
    "mail.winsearch.firstRunDone": true,
    "app.update.auto": false,
    "app.update.checkInstallTime": false,
    "app.donation.eoy.version.viewed": 999,
    "datareporting.policy.dataSubmissionEnabled": false,
    "datareporting.healthreport.uploadEnabled": false,
    "toolkit.telemetry.reportingpolicy.firstRun": false,
    "mailnews.database.global.indexer.enabled": false,
    "mail.biff.show_alert": false,
    "mail.biff.play_sound": false,
    "xpinstall.signatures.required": false,
    "extensions.autoDisableScopes": 0,
    "extensions.enabledScopes": 15,
    // Thunderbird layout the theme is designed for.
    "mail.threadpane.listview": 0,
    "mail.threadpane.cardsview.rowcount": 3,
    "mail.addressDisplayFormat": 2,
    "mailnews.default_view_flags": 1,
    "mailnews.default_sort_type": 18,
    "mailnews.default_sort_order": 2,
    "ui.systemUsesDarkTheme": shot.dark ? 1 : 0,
    // Accounts: Local Folders with an identity, so it is not a first run.
    "mail.accountmanager.accounts": "account1",
    "mail.accountmanager.defaultaccount": "account1",
    "mail.accountmanager.localfoldersserver": "server1",
    "mail.account.account1.server": "server1",
    "mail.account.account1.identities": "id1",
    "mail.server.server1.directory-rel": "[ProfD]Mail/Local Folders",
    "mail.server.server1.hostname": "Local Folders",
    "mail.server.server1.name": "Local Folders",
    "mail.server.server1.type": "none",
    "mail.server.server1.userName": "nobody",
    "mail.identity.id1.fullName": ME.name,
    "mail.identity.id1.useremail": ME.email,
    "mail.identity.id1.valid": true,
    "mail.identity.id1.fcc_folder": "mailbox://nobody@Local%20Folders/Sent",
    "mail.identity.id1.draft_folder": "mailbox://nobody@Local%20Folders/Drafts",
    "mail.identity.id1.archive_folder": "mailbox://nobody@Local%20Folders/Archives",
    // Theme screenshot mode.
    "extensions.thunder-theme.selftest": true,
    "extensions.thunder-theme.selftest.shot": file,
    "extensions.thunder-theme.selftest.size": "1280x800",
    "extensions.thunder-theme.selftest.folder": "mailbox://nobody@Local%20Folders/Inbox",
    "extensions.thunder-theme.selftest.select": shot.select ?? -1,
    "extensions.thunder-theme.selftest.options": !!shot.options,
    "extensions.thunder-theme.selftest.optionsHash": typeof shot.options === "string" ? shot.options : "",
    "extensions.thunder-theme.selftest.settings": JSON.stringify(shot.settings || {}),
    ...(shot.prefs || {}),
  };
  const line = ([k, v]) => `user_pref(${JSON.stringify(k)}, ${typeof v === "string" ? JSON.stringify(v) : v});`;
  fs.writeFileSync(path.join(profile, "user.js"), Object.entries(prefs).map(line).join("\n") + "\n");
}

function createProfile(xpi) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "thunder-theme-shots-"));
  const mail = path.join(profile, "Mail", "Local Folders");
  fs.mkdirSync(mail, { recursive: true });
  for (const [folder, msgs] of Object.entries(sampleMail())) fs.writeFileSync(path.join(mail, folder), msgs.join(""));
  fs.mkdirSync(path.join(profile, "extensions"));
  fs.copyFileSync(xpi, path.join(profile, "extensions", `${ID}.xpi`));
  if (LANGPACK) fs.copyFileSync(LANGPACK, path.join(profile, "extensions", `langpack-${LANG === "es" ? "es-ES" : "en-US"}@thunderbird.mozilla.org.xpi`));
  return profile;
}

function run(profile, file) {
  return new Promise((resolve, reject) => {
    const child = spawn(THUNDERBIRD, ["-profile", profile, "-no-remote"], {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, MOZ_CRASHREPORTER_DISABLE: "1" },
    });
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    const timer = setTimeout(() => child.kill(), 90_000);
    child.on("exit", () => {
      clearTimeout(timer);
      if (fs.existsSync(file)) resolve();
      else reject(new Error(`no screenshot produced:\n${log.split("\n").filter((l) => l.includes("THUNDER-THEME")).join("\n")}`));
    });
  });
}

// ------------------------------------------------------------ Main

execFileSync("node", [path.join(root, "scripts", "build.mjs"), "--dev"], { stdio: "inherit" });
const xpi = path.join(root, "dist", "thunder-theme-dev.xpi");
outDir = OUT ? path.resolve(OUT) : path.join(outDir, LANG);
fs.mkdirSync(outDir, { recursive: true });

// Shots marked "extra" (for checking the settings page) only run when named.
for (const shot of SHOTS.filter((s) => (only.length ? only.includes(s.name) : !s.extra))) {
  const profile = createProfile(xpi);
  const raw = path.join(profile, `${shot.name}.png`);
  userPrefs(profile, shot, raw);
  // First start: Thunderbird indexes the folders and the extension installs.
  // The screenshot comes from that same run.
  process.stdout.write(`${shot.name}… `);
  try {
    await run(profile, raw);
    const out = path.join(outDir, `${shot.name}.png`);
    execFileSync("magick", [raw, "-resize", "1280x800!", "-strip", out]);
    console.log(path.relative(root, out));
  } catch (e) {
    console.log("failed");
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
}
