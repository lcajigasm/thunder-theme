# Thunder Theme

Thunderbird extension that gives the client a look inspired by **Mimestream** and adds a **Gmail / Apple Mail–style conversation view**. It is compatible with [Thunder Tags](https://github.com/lcajigasm/thunder-tags).

## What it changes

**Message list (cards view)**
- System font (SF Pro). Flat rows separated by thin lines that start where the text starts.
- Rounded selection: the accent blue with white text when the list has focus, grey when it doesn't.
- A round avatar with the sender's initials, in a colour that stays the same for each sender.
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

Light and dark mode follow the system automatically.

## Installation

1. `bash scripts/build.sh` produces `dist/thunder-theme.xpi`.
2. In Thunderbird, go to **Tools → Add-ons and Themes → ⚙ → Install Add-on From File…**
3. It asks for full access because it includes a privileged component, the same as Thunder Tags.

### Recommended settings for the full Mimestream look
- **View → Message List Layout → Cards**, with **3 rows**. This is under **Display options** in the header of the message list.
- **View → Sort by → Threaded**, with threads collapsed.
- If the list text looks small, raise Thunderbird's font size: **View → Font size** (⌘+). Card heights adjust to it.
- **Settings → General → Message list → Name only**, so the sender appears as "Ana García" and not "Ana García \<ana@…>".

Options are under Add-ons → Thunder Theme → Preferences:
- turn the conversation view on or off;
- automatically open unread messages;
- hide quoted text;
- show plain text in a proportional font.

## CI and releases

The GitHub Actions workflow (`.github/workflows/build.yml`) runs on every push and pull request:
- static checks (`scripts/check.sh`);
- packaging of the `.xpi`, uploaded as the `thunder-theme-xpi` artifact.

To publish a version, bump `version` in `manifest.json` and push a matching tag (for example `v0.1.0`). The workflow creates a GitHub release with `thunder-theme.xpi` attached.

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
- The label strip that Thunder Tags puts above the message (`#thunder-tags-bar`) stays at the top of the conversation, next to the subject, as in Mimestream.

## Debugging

The `extensions.thunder-theme.debug = true` preference writes traces to stdout, prefixed with `THUNDER-THEME:`. With `extensions.thunder-theme.selftest = true`, the first row of the list is selected 6 seconds after opening it; this is used for automated tests.

## Known limitations

- Thunderbird doesn't store message previews, so the message list has no preview line. The third row of the card holds the thread count and the labels.
- Mimestream's "dark mode reformatting" of HTML mail is not implemented. In dark mode, HTML messages in the thread are shown on a white card.
- The message you have selected uses Thunderbird's own rendering, so it keeps its remote-content protection, attachments and other features. The other messages in the thread are rendered by the extension.
