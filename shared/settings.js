// Theme settings: defaults and their translation into CSS variables and
// attributes for Thunderbird's internal documents.

export const DEFAULTS = {
  // Appearance
  accent: "#187df6",
  systemAccent: false,
  font: "",
  sidebarStyle: "grey", // grey | tinted
  // Message list
  avatars: true,
  avatarShape: "circle", // circle | rounded
  avatarColors: "color", // color | mono
  selection: "filled", // filled | tinted
  unread: "dotBold", // dotBold | dot | bold
  separators: true,
  hoverActions: true,
  chipShape: "rect", // rect | pill
  sidebarIcons: "color", // color | accent | mono
  folderCounts: "plain", // plain | badge
  // Reading and conversation
  conversation: true,
  expandUnread: true,
  markReadOnExpand: true,
  foldQuotes: true,
  plainTextProportional: true,
  bodySize: 14,
  readingWidth: 0, // 0 = full width
  htmlCard: "card", // card | asis | dark
  showEmail: true,
  groupAfter: 4,
  dateStyle: "relative", // relative | absolute
};

/** Allowed values of each multiple-choice setting. */
export const CHOICES = {
  sidebarStyle: ["grey", "tinted"],
  avatarShape: ["circle", "rounded"],
  avatarColors: ["color", "mono"],
  selection: ["filled", "tinted"],
  unread: ["dotBold", "dot", "bold"],
  chipShape: ["rect", "pill"],
  sidebarIcons: ["color", "accent", "mono"],
  folderCounts: ["plain", "badge"],
  htmlCard: ["card", "asis", "dark"],
  dateStyle: ["relative", "absolute"],
};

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
    },
  };
}
