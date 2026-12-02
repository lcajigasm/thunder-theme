# Changelog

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
