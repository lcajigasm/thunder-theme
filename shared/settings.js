// Theme settings: defaults and their translation into CSS variables and
// attributes for Thunderbird's internal documents.

export const DEFAULTS = {
  // Appearance
  accent: "#187df6",
  systemAccent: false,
  font: "",
  sidebarStyle: "grey", // grey | tinted | plain
  corners: "soft", // square | soft | round
  darkPalette: "graphite", // graphite | black | midnight
  // Message list
  avatars: true,
  avatarShape: "circle", // circle | rounded
  avatarColors: "color", // color | mono
  remotePhotos: "off", // off | gravatar | all (internet lookups, opt-in)
  selection: "filled", // filled | tinted | bar
  unread: "dotBold", // dotBold | dot | bold | bar
  unreadAccent: false,
  flagColor: "gold", // gold | red | accent
  separators: true,
  hoverActions: true,
  chipShape: "rect", // rect | pill
  sidebarIcons: "color", // color | accent | mono
  folderCounts: "plain", // plain | badge
  folderSelection: "grey", // grey | tinted | filled
  // Reading and conversation
  conversation: true,
  conversationOrder: "oldest", // oldest | newest
  conversationStyle: "flat", // flat | cards
  expandUnread: true,
  markReadOnExpand: true,
  foldQuotes: true,
  plainTextProportional: true,
  htmlFont: true,
  messageSheet: true,
  bodySize: 14,
  lineHeight: 150, // percent
  headerStyle: "large", // large | compact
  readingWidth: 0, // 0 = full width
  htmlCard: "card", // card | asis | dark
  showEmail: true,
  groupAfter: 4,
  dateStyle: "relative", // relative | absolute
  // Helpers (ideas from Gmail, Apple Mail, Outlook and Hey)
  unsubscribe: true,
  copyCodes: true,
  blockTrackers: true,
};

/** Allowed values of each multiple-choice setting. */
export const CHOICES = {
  sidebarStyle: ["grey", "tinted", "plain"],
  corners: ["square", "soft", "round"],
  darkPalette: ["graphite", "black", "midnight"],
  avatarShape: ["circle", "rounded"],
  avatarColors: ["color", "mono"],
  remotePhotos: ["off", "gravatar", "all"],
  selection: ["filled", "tinted", "bar"],
  unread: ["dotBold", "dot", "bold", "bar"],
  flagColor: ["gold", "red", "accent"],
  chipShape: ["rect", "pill"],
  sidebarIcons: ["color", "accent", "mono"],
  folderCounts: ["plain", "badge"],
  folderSelection: ["grey", "tinted", "filled"],
  conversationOrder: ["oldest", "newest"],
  conversationStyle: ["flat", "cards"],
  htmlCard: ["card", "asis", "dark"],
  dateStyle: ["relative", "absolute"],
  headerStyle: ["large", "compact"],
};

/**
 * Thunderbird preferences the settings page can change (layout of the
 * window). Values are the ones Thunderbird itself uses.
 */
export const LAYOUT_CHOICES = {
  paneLayout: [0, 1, 2], // mail.pane_config.dynamic: classic | wide | vertical
  listView: [0, 1], // mail.threadpane.listview: cards | table
  cardRows: [2, 3], // mail.threadpane.cardsview.rowcount
  density: [0, 1, 2], // mail.uidensity: compact | normal | relaxed
  allHeaders: [1, 2], // mail.show_headers: normal | all
  darkReader: [0, 1], // mail.dark-reader.enabled
  darkToggle: [0, 1], // mail.dark-reader.show-toggle
  headerAvatar: [0, 1, 2], // message header: none | small | large
  headerLabels: [0, 1], // message header: hide | show "To", "Cc"… labels
  headerButtons: [0, 1, 2], // message header: icons and text | icons | text
};

/**
 * Ready-made looks. Each one starts from the defaults (the user's font is
 * kept) and may also set Thunderbird's layout.
 */
export const PRESETS = {
  thunder: {
    settings: {},
    layout: { paneLayout: 2, listView: 0, cardRows: 3, density: 1, headerAvatar: 2, headerLabels: 0, headerButtons: 0 },
  },
  apple: {
    settings: {
      systemAccent: true,
      corners: "round",
      avatarColors: "mono",
      unread: "dot",
      sidebarIcons: "accent",
      folderSelection: "tinted",
      flagColor: "gold",
      conversationOrder: "newest",
      conversationStyle: "cards",
      lineHeight: 145,
    },
    layout: { paneLayout: 2, listView: 0, cardRows: 3, density: 2, headerAvatar: 2, headerLabels: 0, headerButtons: 1 },
  },
  outlook: {
    settings: {
      accent: "#0f6cbd",
      sidebarStyle: "plain",
      corners: "square",
      selection: "bar",
      unread: "bar",
      unreadAccent: true,
      flagColor: "red",
      sidebarIcons: "mono",
      folderSelection: "tinted",
      folderCounts: "plain",
      conversationOrder: "newest",
      conversationStyle: "cards",
      headerStyle: "compact",
      dateStyle: "absolute",
    },
    layout: { paneLayout: 2, listView: 0, cardRows: 3, density: 1, headerAvatar: 2, headerLabels: 0, headerButtons: 0 },
  },
  gmail: {
    settings: {
      accent: "#0b57d0",
      sidebarStyle: "tinted",
      corners: "round",
      selection: "tinted",
      unread: "bold",
      sidebarIcons: "mono",
      folderSelection: "filled",
      folderCounts: "plain",
      conversationStyle: "cards",
      chipShape: "rect",
    },
    layout: { paneLayout: 2, listView: 0, cardRows: 3, density: 1, headerAvatar: 2, headerLabels: 0, headerButtons: 1 },
  },
  compact: {
    settings: {
      corners: "square",
      avatars: false,
      selection: "tinted",
      unread: "dotBold",
      hoverActions: false,
      sidebarIcons: "mono",
      headerStyle: "compact",
      bodySize: 13,
      lineHeight: 140,
      groupAfter: 3,
    },
    layout: { paneLayout: 2, listView: 0, cardRows: 2, density: 0, headerAvatar: 1, headerLabels: 0, headerButtons: 1 },
  },
};

/** Personal choices that a style keeps: the font, internet lookups and helpers. */
const PERSONAL = ["font", "remotePhotos", "unsubscribe", "copyCodes", "blockTrackers"];

export function presetSettings(name, current = {}) {
  const preset = PRESETS[name];
  if (!preset) return normalize(current);
  const kept = Object.fromEntries(PERSONAL.map((k) => [k, current[k] ?? DEFAULTS[k]]));
  return normalize({ ...DEFAULTS, ...preset.settings, ...kept });
}

/** Name of the preset the settings match, or null (customized). */
export function matchingPreset(s) {
  for (const name of Object.keys(PRESETS)) {
    const p = presetSettings(name, s);
    if (Object.keys(DEFAULTS).every((k) => PERSONAL.includes(k) || p[k] === s[k])) return name;
  }
  return null;
}

const HEX = /^#[0-9a-f]{6}$/i;

const clamp = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

/** Settings with every value valid; unknown keys are dropped. */
export function normalize(raw = {}) {
  const s = {};
  for (const [key, def] of Object.entries(DEFAULTS)) {
    const value = raw?.[key];
    if (typeof def === "boolean") s[key] = typeof value === "boolean" ? value : def;
    else if (CHOICES[key]) s[key] = CHOICES[key].includes(value) ? value : def;
    else s[key] = value ?? def;
  }
  s.accent = HEX.test(s.accent) ? s.accent.toLowerCase() : DEFAULTS.accent;
  s.font = String(s.font || "").replace(/[;{}<>\\]/g, "").slice(0, 120);
  s.bodySize = clamp(s.bodySize, 11, 22, DEFAULTS.bodySize);
  s.readingWidth = clamp(s.readingWidth, 0, 2000, 0);
  s.groupAfter = clamp(s.groupAfter, 2, 50, DEFAULTS.groupAfter);
  s.lineHeight = clamp(s.lineHeight, 110, 200, DEFAULTS.lineHeight);
  return s;
}

/** CSS font-family list: the custom one first, then the system one. */
export function fontStack(s) {
  const system = `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`;
  if (!s.font) return system;
  const custom = s.font
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => (/^[\w-]+$/.test(f) ? f : `"${f.replace(/"/g, "")}"`))
    .join(", ");
  return custom ? `${custom}, ${system}` : system;
}

/** What the privileged part applies to the Thunderbird windows. */
export function chromePayload(s) {
  return {
    conversation: s.conversation,
    avatars: s.avatars,
    remotePhotos: s.remotePhotos,
    vars: {
      "--mt-accent": s.systemAccent ? "AccentColor" : s.accent,
      "--mt-accent-text": s.systemAccent ? "AccentColorText" : "#ffffff",
      "--mt-font": fontStack(s),
    },
    attrs: {
      "tt-avatars": s.avatars ? "on" : "off",
      "tt-avatar-shape": s.avatarShape,
      "tt-avatar-colors": s.avatarColors,
      "tt-selection": s.selection,
      "tt-unread": s.unread,
      "tt-separators": s.separators ? "on" : "off",
      "tt-hover-actions": s.hoverActions ? "on" : "off",
      "tt-chip-shape": s.chipShape,
      "tt-sidebar-icons": s.sidebarIcons,
      "tt-sidebar-style": s.sidebarStyle,
      "tt-folder-counts": s.folderCounts,
      "tt-folder-selection": s.folderSelection,
      "tt-corners": s.corners,
      "tt-dark-palette": s.darkPalette,
      "tt-unread-accent": s.unreadAccent ? "on" : "off",
      "tt-flag-color": s.flagColor,
      "tt-header-style": s.headerStyle,
      "tt-message-sheet": s.messageSheet ? "on" : "off",
    },
  };
}
