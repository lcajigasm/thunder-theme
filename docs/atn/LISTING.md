# addons.thunderbird.net listing

Everything to fill in when submitting Thunder Theme on
<https://addons.thunderbird.net/developers/>. Upload
`thunder-theme-<version>-atn.xpi` (the release asset, or the
`thunder-theme-atn` artifact of the CI run), **not** the GitHub package: that
one carries `update_url`, which listed add-ons must not use.

| Field | Value |
| --- | --- |
| Name | Thunder Theme |
| Add-on URL (slug) | `thunder-theme` |
| Categories (max 2) | Appearance and Customization · Message and News Reading |
| Tags | theme, appearance, conversation view, threads, avatars, dark mode, modern, mimestream, gmail, cards |
| Homepage | https://lcajigasm.github.io/thunder-theme/ |
| Support site | https://github.com/lcajigasm/thunder-theme/issues |
| Support email | *(optional, leave empty or add one)* |
| License | MIT License |
| Privacy policy | Paste the English section of [`PRIVACY.md`](../../PRIVACY.md) (ATN wants the full text, not a link) |
| Icon | [`docs/atn/icon-512.png`](icon-512.png) (512×512 PNG) |
| Screenshots | English: [`docs/screenshots/en/`](../screenshots/en/) · Spanish: [`docs/screenshots/es/`](../screenshots/es/) (1280×800 PNG, regenerate with `node scripts/screenshots.mjs --lang en\|es`), captions below. ATN screenshots are not per-language: upload the English set. |
| Source code | Not required: the package is plain, unminified source. Mention the repository in the reviewer notes. |
| Requires payment / experimental | No / No |

---

## English

### Summary (≤ 250 characters, plain text)

A clean, modern look for Thunderbird: sender avatars, a refined cards view, and a Gmail-style conversation view that shows the whole thread at once. Light and dark mode, accent colours, and live settings.

### Description (ATN allows only `a, abbr, acronym, b, blockquote, code, em, i, li, ol, strong, ul`)

```html
<b>Thunder Theme</b> gives Thunderbird a calm, modern look inspired by native macOS mail apps such as Mimestream, and adds a <b>conversation view</b> that shows a whole thread at once.

<b>Message list</b>
<ul>
<li>Round avatars with the sender's initials, in a stable colour per sender.</li>
<li>Flat rows with hairline separators and a rounded, accent-coloured selection.</li>
<li>A blue dot for unread mail; the star and menu only appear on hover.</li>
<li>Quiet thread counters and soft label chips (also restyles <a href="https://github.com/lcajigasm/thunder-tags">Thunder Tags</a> Gmail labels).</li>
</ul>

<b>Conversation view</b>
<ul>
<li>Selecting a collapsed thread opens its latest message with the rest of the conversation around it, oldest first. Archive, delete and other actions still apply to the whole thread.</li>
<li>Unread messages open by themselves; read ones collapse to one line with a preview. Click to expand, double-click to open in a tab.</li>
<li>Star, reply, reply all and forward on every message.</li>
<li>Quoted text hidden behind a <b>•••</b> button.</li>
<li>Includes your sent replies and skips duplicate copies (such as Gmail's All Mail).</li>
<li>Safe by default: remote content stays blocked until you press <i>Show images</i>, and scripts, forms and frames are always removed.</li>
<li>Attachments of every message in the thread, and <i>Expand all</i> / <i>Collapse all</i>.</li>
</ul>

<b>Helpers</b> (ideas from Gmail, Apple Mail and Hey; each can be turned off)
<ul>
<li>An <i>Unsubscribe</i> button on newsletters: it opens the sender's page in your browser or writes the email for you to send. Nothing is sent on its own.</li>
<li>One-time codes in a message get a <i>Copy code</i> button.</li>
<li>Tracking pixels stay blocked in the conversation even after <i>Show images</i>.</li>
</ul>

<b>Settings</b> (Add-ons Manager → Thunder Theme → Options), applied instantly with a live preview:
<ul>
<li>Accent colour, or your system's accent colour; custom font; grey or tinted sidebar.</li>
<li>Avatars, avatar shape and colours, selection style, unread indicator, separators, label shape.</li>
<li>Folder icon colours and unread count style.</li>
<li>Conversation options, date style, quoted text, reading size and width, dark-mode handling of HTML mail.</li>
<li>One click to apply the Thunderbird settings the theme is designed for (cards view, three rows, names only, threaded).</li>
</ul>

Follows Thunderbird's light and dark mode, and hands everything back to the system colours in high contrast mode.

<b>Privacy:</b> Thunder Theme collects nothing and makes no network requests of its own, unless you turn on the optional sender pictures from the internet (Gravatar and company logos; off by default). It reads the messages of the thread you are viewing only to draw them inside Thunderbird.

<b>Why it asks for full access:</b> Thunderbird's theme API can only change colours, so the restyling and the conversation view use an Experiment API. Its code is short, readable and open source.
```

### Screenshot captions

1. Cards view with avatars, and the conversation view: earlier messages collapsed, unread ones expanded.
2. The same in dark mode.
3. Customized: purple accent, tinted sidebar, rounded avatars and unread badges.
4. Settings page with live previews.

---

## Español

### Resumen

Un aspecto limpio y moderno para Thunderbird: avatares de los remitentes, una vista de tarjetas renovada y una vista de conversación al estilo Gmail que muestra el hilo entero. Modo claro y oscuro, colores de acento y ajustes al momento.

### Descripción

```html
<b>Thunder Theme</b> da a Thunderbird un aspecto sereno y moderno, inspirado en apps de correo nativas de macOS como Mimestream, y añade una <b>vista de conversación</b> que muestra un hilo completo de una vez.

<b>Lista de mensajes</b>
<ul>
<li>Avatares redondos con las iniciales del remitente, con un color fijo para cada uno.</li>
<li>Filas planas con separadores finos y una selección redondeada del color de acento.</li>
<li>Un punto azul para el correo no leído; la estrella y el menú solo aparecen al pasar el ratón.</li>
<li>Contadores de hilo discretos y etiquetas suaves (también para las etiquetas de Gmail de <a href="https://github.com/lcajigasm/thunder-tags">Thunder Tags</a>).</li>
</ul>

<b>Vista de conversación</b>
<ul>
<li>Al seleccionar un hilo contraído se abre su último mensaje con el resto de la conversación alrededor, del más antiguo al más reciente. Archivar, eliminar y el resto de acciones siguen aplicándose a todo el hilo.</li>
<li>Los no leídos se abren solos; los leídos quedan en una línea con vista previa. Un clic los despliega y un doble clic los abre en una pestaña.</li>
<li>Destacar, responder, responder a todos y reenviar en cada mensaje.</li>
<li>El texto citado queda oculto tras un botón <b>•••</b>.</li>
<li>Incluye tus respuestas enviadas y descarta copias duplicadas (como «Todos» de Gmail).</li>
<li>Seguro por defecto: el contenido remoto sigue bloqueado hasta que pulsas <i>Mostrar imágenes</i>, y los scripts, formularios y marcos se eliminan siempre.</li>
</ul>

<b>Ajustes</b> (Complementos → Thunder Theme → Opciones), que se aplican al momento con vista previa:
<ul>
<li>Color de acento, o el del sistema; tipo de letra; barra lateral gris o teñida.</li>
<li>Avatares, su forma y colores, estilo de selección, indicador de no leído, separadores y forma de las etiquetas.</li>
<li>Color de los iconos de carpeta y estilo de los contadores.</li>
<li>Opciones de conversación, fechas, texto citado, tamaño y ancho de lectura, y tratamiento del correo HTML en modo oscuro.</li>
<li>Un clic para aplicar los ajustes de Thunderbird para los que está pensado el tema (tarjetas, tres filas, solo nombres, hilos).</li>
</ul>

Sigue el modo claro u oscuro de Thunderbird y, en modo de alto contraste, devuelve todo a los colores del sistema.

<b>Privacidad:</b> Thunder Theme no recoge nada ni hace peticiones de red propias, salvo que actives las imágenes opcionales de remitentes de internet (Gravatar y logotipos de empresas; desactivadas por defecto). Solo lee los mensajes del hilo que estás viendo para dibujarlos dentro de Thunderbird.

<b>Por qué pide acceso completo:</b> la API de temas de Thunderbird solo cambia colores, así que el nuevo aspecto y la vista de conversación usan una API Experiment. Su código es breve, legible y abierto.
```

---

## Notes to reviewer

Paste into "Notes to Reviewer" on each submission.

```
Thunder Theme restyles Thunderbird's interface and adds a conversation view.
Source: https://github.com/lcajigasm/thunder-theme (MIT). The package is the
plain source, not minified or bundled. It is built by `node scripts/build.mjs`,
which only zips the files, removes `update_url` from the manifest, adds a
`strict_max_version` (required for Experiments), and drops
blocks marked "@dev-start/@dev-end" (automated screenshot/flicker tests that
are never shipped).

Why an Experiment API (experiments/theme/implementation.js) is needed — none
of this is possible with the WebExtension APIs:

1. Styling: the `theme` API only sets colours. The experiment injects the
   packaged CSS files (chrome/*.css) into messenger.xhtml, about:3pane,
   about:message and multimessageview.xhtml, and sets CSS variables/attributes
   from the user's settings. No remote code; the CSS is read from the package.
2. Avatars in the message list: a MutationObserver adds a decorative
   initials element to each card row of about:3pane.
3. Conversation view: when a single collapsed thread is selected, a wrapper
   around messagePane.displayMessages shows the thread's latest message
   instead of the multi-message summary (selection and actions are unchanged).
   getThread() finds the messages of the conversation via Gloda, with the
   folder's thread as a fallback; getDisplayedMessage() returns the message
   actually shown (messageDisplay reports the whole thread in that case);
   setConversationMode() sets an attribute that compacts the native header.
4. getRecommendedSettings()/applyRecommendedSettings(): read and, only when
   the user presses "Apply" on the options page, set a fixed list of four
   display prefs (mail.threadpane.listview, mail.threadpane.cardsview.rowcount,
   mail.addressDisplayFormat, mailnews.default_view_flags).

Everything is undone on disable/uninstall (styles, attributes, observers and
the displayMessages wrapper are removed; startup cache is invalidated).

Permissions: messagesRead (thread bodies and previews), messagesModify
(required by message_display_scripts), messagesUpdate (mark read / star from
the conversation), compose (reply/forward buttons), storage (settings).

No data is collected or sent anywhere. Message HTML shown in the conversation
is sanitised (scripts, forms, frames and event handlers removed) and remote
content is blocked until the user asks for it.

Testing: install, select a thread with several messages (View → Sort by →
Threaded, collapsed). Options: Add-ons Manager → Thunder Theme → Options.
Tested on Thunderbird 161 (strict_min_version 128).
```
