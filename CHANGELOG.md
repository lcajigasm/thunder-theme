# Changelog

## 0.7.1

- No visible changes. Release to check that copies installed from GitHub update themselves.

## 0.7.0

- Sender pictures and company logos are shown whole instead of cropped and enlarged, and list avatars always stay round.
- *Unsubscribe* and *Copy code* sit in a framed notice above the message that names the mailing list, instead of loose buttons over the mail.
- The label strip that Thunder Tags adds above the message body is hidden: the header already shows those labels as tags.
- Extension icons in the main toolbar (such as Thunder Tags' *Labels*) use the text colour, so they no longer look black in dark mode.
- Narrow panes: the conversation header's actions wrap instead of running off the edge, the folder name in the list header no longer gets cut short by the counts, and *Quick filter* and *New message* turn into icons instead of truncated labels.

## 0.6.0

**Helpers** (new settings section; ideas from Gmail, Apple Mail, Outlook and Hey)
- *Unsubscribe* button on newsletters, from the `List-Unsubscribe` header: it opens the sender's page in your browser or writes the unsubscribe email for you to send.
- *Copy code*: one-time codes in a message get a button that copies them to the clipboard.
- Tracking pixels stay blocked in the conversation even after *Show images*, and each message says how many were removed.

**Conversation**
- Attachments of the messages in the thread are shown as chips you can open, and a paperclip marks the messages that have them.
- *Expand all* / *Collapse all* button above the thread.

## 0.5.0

**Reading**
- New *Message header* section in the settings: sender picture (none, small, large), action buttons (icons and text, icons, text), field names and all headers. These are Thunderbird's own header settings, applied live; each style sets them too.
- Calmer header: tighter rows, grey field names and dates, and the sender's initial in the same colour as in the list.
- Dark-mode reading: choose whether Thunderbird darkens mail or keeps its original colours, and whether its switch shows in the header.
- In dark mode the message sits on a rounded sheet with a margin, so light HTML mail no longer runs edge to edge into the dark window (can be turned off).
- HTML mail uses the theme font, and the message has more breathing room.

**Pictures from the internet** (optional, off by default)
- The sender's Gravatar photo in the list, the header and the conversation.
- *Gravatar and logos* also shows the company logo for mail from organisations: the verified BIMI logo (as in Gmail and Apple Mail) or the site icon. Only hashes and domains are sent; see PRIVACY.md.
- Avatar colours now follow the address, so a sender has the same colour everywhere.

## 0.4.0

**Ready-made styles**
- New *Style* gallery at the top of the settings page: Thunder (the default), Apple Mail style, Outlook style, Gmail style and Compact. Each one sets the theme options and Thunderbird's window layout, and *Undo* restores what you had. A *Customized* badge shows when your settings no longer match a style.

**New settings**
- Window layout (Thunderbird's own settings, applied live): classic, wide or three-column panes; cards or table list; 2 or 3 lines per card; compact, default or relaxed density.
- Corners: square, soft or round, for list rows, folders, buttons and tabs.
- Dark mode palette: graphite (default), black for OLED screens, or midnight blue.
- Sidebar: new *Same as list* option.
- Selection and unread indicator: new *Accent bar* option (Outlook style).
- Unread subjects in the accent colour.
- Star colour: gold, red or accent.
- Selected folder: grey, tinted or filled with the accent.
- Conversation order: oldest or newest first.
- Conversation layout: a list, or each message in its own card.
- Message header: large subject or compact.
- Line spacing for message text.
- Backup: export the settings to a file and import them elsewhere.

**Settings page**
- Search box and section shortcuts that stay in view.
- Folder pane preview, and the previews now show corners, accent bars, star colour, dark palette, conversation order and cards.
- Reset to defaults can be undone. The page follows changes made in another window.

**Improvements**
- List avatars follow Thunderbird's density (smaller in compact mode, larger in relaxed mode).
- Smooth hover and selection transitions (off with reduced motion), thin scrollbars, more space between accounts in the folder pane.
- Conversation: the sender's address gives way before the name when space is short.
- The header's tags follow the label shape setting.
- The recommended settings card accepts two-line cards.

## 0.3.0

First version prepared for addons.thunderbird.net.

**New settings**
- Sidebar: grey, or tinted with the accent colour.
- Avatar colours: one per sender, or a neutral grey (list and conversation).
- Folder pane unread counts: plain numbers or accent badges.
- Conversation: choose whether expanding a message marks it as read.
- HTML mail in dark mode: new *Darkened* option for the messages of the conversation.
- *Recommended Thunderbird settings* card: applies cards view, three rows, names only and threaded folders with one click, and disappears once they are set.
- Options that depend on another one (avatar shape, conversation options) are disabled while it is off. A second live preview shows the conversation view.

**Improvements**
- Plain-text quotes and signatures follow the colour scheme, so they stay readable in dark mode.
- With a maximum reading width, the message column is centred.
- High contrast (forced colours) mode hands the interface back to the system colours.
- Keyboard: conversation messages can be focused and opened with Enter or Space; buttons have accessible names and a visible focus ring.
- `mailto:` links in the conversation keep their subject, Cc and body.
- Links in plain-text mail no longer swallow trailing punctuation or quotes.
- System accent colour and system font wording is no longer macOS-only (Windows and Linux use their own).
- New icon. English is now the default language.

**Fixes**
- `format=flowed` plain-text mail showed every blank line twice.

**Packaging**
- Unused permission (`accountsRead`) and unused API (`setStyles`) removed.
- Two packages per release: the GitHub one (with automatic updates from GitHub releases) and the ATN one (updates through addons.thunderbird.net). Development-only test code is left out of both.
- CI lints the ATN package with the same linter and flags ATN uses, and can submit new versions to ATN.
- `scripts/screenshots.mjs` regenerates the listing screenshots from sample mail.

## 0.2.1

- Automatic updates point at the repository's new owner.

## 0.2.0

- Settings page, automatic updates, flicker and label fixes.

## 0.1.0

- First version: Mimestream-style look and conversation view.
