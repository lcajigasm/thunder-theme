# Thunder Theme

Thunderbird extension that gives the client a look inspired by **Mimestream** and adds a **Gmail / Apple Mail–style conversation view**. It is compatible with [Thunder Tags](https://github.com/lcajigasm/thunder-tags).

**Website:** <https://lcajigasm.github.io/thunder-theme/> (English, Español, Français, Deutsch, Italiano, Português)

![Conversation view](docs/screenshots/en/1-conversation-light.png)

| Dark mode | Customized | Settings |
| --- | --- | --- |
| ![](docs/screenshots/en/2-conversation-dark.png) | ![](docs/screenshots/en/3-customized.png) | ![](docs/screenshots/en/4-settings.png) |

## Ready-made styles

Pick a starting point in the settings page, then fine-tune anything. Each style also sets Thunderbird's window layout and density, and **Undo** puts back what you had.

| Style | What it looks like |
| --- | --- |
| **Thunder** (default) | Clean and modern, inspired by Mimestream: coloured avatars, filled accent selection, blue unread dot. |
| **Apple Mail style** | System accent colour, grey monograms, newest message on top, messages as cards, relaxed spacing. |
| **Outlook style** | Accent bars for unread and selected mail, unread subjects in blue, red flags, compact header, newest first. |
| **Gmail style** | Bold unread mail, tinted sidebar with a filled folder selection, round corners, conversation cards. |
| **Compact** | Two-line cards, no avatars, compact density: fits the most mail on screen. |

## What it changes

**Message list (cards view)**
- System font (SF Pro). Flat rows separated by thin lines that start where the text starts.
- Rounded selection: the accent blue with white text when the list has focus, grey when it doesn't.
- A round avatar with the sender's initials, in a colour that stays the same for each sender (the same colour in the list, the header and the conversation). Optionally, the sender's Gravatar photo or their company's logo (see below).
- A blue dot marks unread messages (Thunderbird's green dot and yellow star are gone).
- The "more" menu and the empty star only appear on hover or selection, as in Mimestream.
- The thread count is a quiet grey pill, and the star is gold.
- The Gmail label chips from Thunder Tags become small rectangles with soft corners, in their Gmail colours.

**Folder pane**
- Light grey sidebar with rounded rows and blue icons.
- Unread counts are plain grey numbers instead of pills.

**Reading pane**
- Large subject at the top and monochrome action buttons with no borders.

**Conversation view** (the automatic thread expansion)
- Selecting a collapsed thread opens its latest message straight away, not Thunderbird's summary. Archive, delete and the other actions still apply to the whole thread.
- The other messages in the thread are shown in chronological order. Each one has a round avatar with initials, a name, a date and a preview line. Click a message to open or close it, or double-click to open it in a tab.
- Unread messages in the thread open on their own, and the view scrolls to the first one.
- Each message has its own buttons: star, reply, reply all, forward and open.
- Quoted text is hidden behind a **•••** button, both in the thread and in the open message.
- Threads include your sent replies and remove duplicates such as Gmail's All Mail copies. This uses Gloda, with the folder thread as a fallback.
- Messages in the thread are shown without remote content until you press **Show images**. Scripts, forms and frames are always removed.
- Plain-text mail is shown in the system font, not monospace.
- Attachments of the other messages appear as chips under each one (click to open), and a paperclip marks the messages that have them.
- **Expand all** / **Collapse all** above the thread, as in Gmail.

**Helpers** (ideas from Gmail, Apple Mail, Outlook and Hey; each can be turned off)
- **Unsubscribe**: newsletters with a `List-Unsubscribe` header get an *Unsubscribe* button above the message. It opens the sender's unsubscribe page in your browser or, if the list only offers an address, writes the email for you to send. Nothing is sent on its own.
- **Copy code**: when a message contains a one-time code ("Your verification code is 482913"), a button copies it. Postal codes, phone and order numbers and years are left alone.
- **Tracking pixels**: in the conversation, invisible tracking images (tiny or hidden images and the open-tracking addresses of the usual mailing services) are removed even after *Show images*, and the message says how many there were.

Avatars grow and shrink with Thunderbird's density, hover and selection changes are animated (unless the system asks for reduced motion), and lists use thin scrollbars.

Light and dark mode follow Thunderbird automatically, and high contrast mode hands everything back to the system colours. It works on macOS, Windows and Linux (the system font and accent colour are used on each).

### Pictures from the internet (optional, off by default)
Thunderbird only shows address-book photos. With **Settings → Message list → Pictures from the internet** the theme also shows:
- **Gravatar**: the sender's Gravatar photo. Gravatar receives the SHA-256 hash of the address.
- **Gravatar and logos**: also the company logo for mail from organisations: the verified **BIMI** logo the domain publishes (the one Gmail, Apple Mail and Yahoo show), looked up through Cloudflare's DNS over HTTPS, or else the site icon from Google's icon service. Only the domain is sent, and personal mail services (gmail.com, outlook.com…) are never looked up.

Google and Microsoft account photos can't be shown: they need you to sign in to those services through an app registered with them. Address-book photos always come first. Details in [PRIVACY.md](PRIVACY.md).

## Installation

- **From addons.thunderbird.net** (once published): search for *Thunder Theme* in **Tools → Add-ons and Themes**.
- **From GitHub**: download `thunder-theme.xpi` from the [latest release](https://github.com/lcajigasm/thunder-theme/releases/latest), then **Tools → Add-ons and Themes → ⚙ → Install Add-on From File…**. This copy updates itself from GitHub releases.
- **From source**: `node scripts/build.mjs` writes the packages to `dist/`.

Thunderbird asks for full access because the extension includes an Experiment API (a privileged component): Thunderbird's theme API can only change colours.

### Recommended Thunderbird settings
The settings page shows a **Recommended Thunderbird settings** card with an **Apply** button while any of these is missing (it opens by itself after the first install):
- **Cards** view for the message list, with **3 rows**.
- Senders shown by **name only** ("Ana García", not "Ana García \<ana@…>").
- **Threaded** sorting for new folders. For folders you already use: **View → Sort by → Threaded**, with threads collapsed.

If the list text looks small, raise Thunderbird's font size: **View → Font size** (Ctrl/⌘ +). Card heights adjust to it.

## Settings

Open **Add-ons and Themes → Thunder Theme → Preferences**. Changes apply instantly, and a live preview shows the message list as you change it.

| Section | Options |
| --- | --- |
| Style | Thunder, Apple Mail style, Outlook style, Gmail style, Compact (see above) |
| Appearance | Accent colour (palette or any colour), use the system accent colour, sidebar (grey, tinted with the accent, or the same as the list), corners (square, soft, round), dark mode palette (graphite, black for OLED screens, midnight blue), custom font |
| Window layout | Panes (classic, wide, three columns), cards or table list, lines per card (2 or 3), density (compact, default, relaxed). These are Thunderbird's own settings. |
| Message list | Avatars on/off, shape (circle or rounded) and colours (one per sender or grey), pictures from the internet (none, Gravatar, or Gravatar and company logos), selection (filled, tinted or accent bar), unread indicator (dot and bold, dot only, bold only, accent bar), unread subjects in the accent colour, star colour (gold, red, accent), label shape (rectangle or pill), separator lines, star and menu only on hover |
| Folder pane | Folder icons (colour, accent or grey), selected folder (grey, tinted, filled), unread counts (plain numbers or badges) |
| Conversation | Conversation view on/off, order (oldest or newest first), layout (list or cards), open unread messages automatically, mark as read when expanding, group earlier read messages from N messages, show the address next to the name, relative or full dates, HTML mail in dark mode (light card, darkened or unchanged) |
| Message header | Style (large subject or compact), sender picture (none, small, large), action buttons (icons and text, icons, text), field names, all headers. These four are Thunderbird's own settings. |
| Reading | Dark-mode reading (darken mail or original colours), rounded sheet around the message in dark mode, dark-mode switch in the header, theme font for HTML mail, hide quoted text, message text size, line spacing, maximum reading width (centred), proportional font for plain text |
| Helpers | Unsubscribe button on newsletters, copy verification codes, block tracking pixels in the conversation. Styles keep these as you set them. |
| Backup | Export the settings to a JSON file and import them on another computer |

The page has a search box and section shortcuts, and live previews of the folder pane, the message list and the conversation. **Reset to defaults** goes back to the original look (with **Undo**).

## Packages and updates

`node scripts/build.mjs` builds two packages from the same sources:

| Package | For | Updates |
| --- | --- | --- |
| `dist/thunder-theme-<version>.xpi` (+ `thunder-theme.xpi`, `updates.json`) | GitHub releases | The manifest's `update_url` points to `releases/latest/download/updates.json`, which each release publishes with the `.xpi` link and its SHA-256 hash. Thunderbird checks about once a day. |
| `dist/thunder-theme-<version>-atn.xpi` | addons.thunderbird.net | Same code without `update_url`: ATN delivers the updates. |

Both leave out the development-only code between `// @dev-start` and `// @dev-end` (automated tests and screenshots). `node scripts/build.mjs --dev` builds `dist/thunder-theme-dev.xpi` with it.

GitHub updates download without signing in, so they only work while the repository's releases are public. Versions before 0.2.0 need one last manual install.

## CI and releases

The GitHub Actions workflow (`.github/workflows/build.yml`) runs on every push and pull request:
- static checks (`scripts/check.sh`): syntax, JSON, locales, settings, and that the release packages contain no development code or `update_url` (ATN);
- packaging, uploaded as the `thunder-theme-xpi` (GitHub) and `thunder-theme-atn` artifacts;
- **addons-linter 6.15 with `--privileged`** on the ATN package: the same linter and flags addons.thunderbird.net runs on upload. Its warnings about Thunderbird-only APIs and permissions are expected; errors fail the build.

To publish a version:
1. Bump `version` in `manifest.json` and add a section to `CHANGELOG.md`.
2. Push a matching tag (for example `v0.3.0`). The workflow creates a GitHub release with both packages and `updates.json`, using the changelog section as release notes.
3. ATN: the **first** version must be uploaded by hand on the [Developer Hub](https://addons.thunderbird.net/developers/) (ATN's API only accepts new versions of add-ons that already exist there). Everything to fill in — summary, description, categories, screenshots, icon, privacy policy and notes for the reviewer — is in [`docs/atn/LISTING.md`](docs/atn/LISTING.md).
4. Later versions are submitted automatically as *listed* when the repository has the `ATN_API_KEY` and `ATN_API_SECRET` secrets ([ATN API credentials](https://addons.thunderbird.net/developers/addon/api/key/)). Without them, upload the `-atn.xpi` from the release by hand.
5. To hold back ATN (for example while an earlier version is still in review), keep a `.github/atn-hold` file: tag pushes then only make the GitHub release. Delete it when you can submit again, and send a held tag with `gh workflow run build.yml --ref vX.Y.Z -f submit_to_atn=true`.

## Website

The GitHub Pages site (<https://lcajigasm.github.io/thunder-theme/>) is served from `docs/` on `main`. Its pages are generated by `scripts/site.mjs`, which holds the texts of every language: edit that file and run `node scripts/site.mjs` (CI fails if the generated pages are stale). Once the add-on is public on addons.thunderbird.net, set `ATN_PUBLISHED = true` there to show the ATN button.

## Screenshots

`node scripts/screenshots.mjs [--lang en|es] [--langpack file.xpi] [--out dir] [shot ...]` regenerates `docs/screenshots/<lang>/*.png` (1280×800). It creates a throw-away Thunderbird profile with sample mail, installs the development build, and lets the extension capture its own window; your profile is never touched. It needs Thunderbird and ImageMagick. A Thunderbird build ships only its own language complete. Mozilla publishes no en-US language pack, so for English captures from a localized build download the en-US build of the same version and point `THUNDERBIRD` at it (it can run straight from the mounted `.dmg`); `--langpack` works for other languages.

## How it works

- `experiments/theme/`: the privileged part.
  - It injects `chrome/*.css` into Thunderbird's internal documents: `messenger.xhtml`, `about:3pane`, `about:message` and the summary of several messages.
  - It patches `messagePane.displayMessages` so that a collapsed thread shows its latest message.
  - It finds every message in the conversation.
- `display/conversation.js`: the content script injected into each message. It draws the conversation in shadow DOM, so the email's CSS doesn't affect the interface and the interface doesn't affect the email.
- `background.js`: fetches message bodies and previews (`messages.listInlineTextParts`), embeds `cid:` images, and handles reply, forward and open.

The styles and the patch depend on Thunderbird's internal markup. It was tested on **Thunderbird 161**. If a future version changes that markup, the parts that no longer match stop applying and everything else keeps working.

### Compatibility with Thunder Tags
- This theme only restyles `.tt-chips` and `.tt-chip`. It doesn't change their layout or the `thread-card-tags` element that Thunder Tags watches.
- The label strip that Thunder Tags puts above the message body (`#thunder-tags-bar`) is hidden: Thunder Tags mirrors the labels as native tags, which the message header already shows.

## Debugging

The `extensions.thunder-theme.debug = true` preference writes traces to stdout, prefixed with `THUNDER-THEME:`. The following only exist in the development build (`--dev`). With `extensions.thunder-theme.selftest = true`, the automated test opens a single message and then the first row of the list (a thread), as a click would. It records the window frame by frame to measure flicker: PNG frames go to the folder in `extensions.thunder-theme.selftest.dir`, and per-frame metrics go to stdout. `extensions.thunder-theme.selftest.settings` (JSON) applies settings, and `extensions.thunder-theme.selftest.options` opens the settings page.

## Known limitations

- When labels don't fit on the card, only the ones that fit are shown; hovering shows them all.
- Thunderbird doesn't store message previews, so the message list has no preview line. The third row of the card holds the thread count and the labels.
- Mimestream's "dark mode reformatting" of HTML mail is approximated: in dark mode, HTML messages in the thread are shown on a light card, darkened by inverting their colours (images keep theirs), or unchanged, as chosen in the settings. The selected message itself uses Thunderbird's own dark reader.
- The message you have selected uses Thunderbird's own rendering, so it keeps its remote-content protection, attachments and other features. The other messages in the thread are rendered by the extension.

## License

[MIT](LICENSE). Privacy policy: [PRIVACY.md](PRIVACY.md) — the extension collects nothing, and makes no network requests unless you turn on *Pictures from the internet*.
