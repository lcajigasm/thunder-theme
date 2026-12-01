// Theme settings: defaults and their translation into CSS variables and
// attributes for Thunderbird's internal documents.

export const DEFAULTS = {
  // Appearance
  accent: "#187df6",
  systemAccent: false,
  font: "",
  // Message list
  avatars: true,
  avatarShape: "circle", // circle | rounded
  selection: "filled", // filled | tinted
  unread: "dotBold", // dotBold | dot | bold
  separators: true,
  hoverActions: true,
  chipShape: "rect", // rect | pill
  sidebarIcons: "color", // color | accent | mono
  // Reading and conversation
  conversation: true,
  expandUnread: true,
  foldQuotes: true,
  plainTextProportional: true,
  bodySize: 14,
  readingWidth: 0, // 0 = full width
  htmlCard: "card", // card | asis
  showEmail: true,
  groupAfter: 4,
  dateStyle: "relative", // relative | absolute
};

const HEX = /^#[0-9a-f]{6}$/i;

export function normalize(raw = {}) {
  const s = { ...DEFAULTS, ...raw };
  if (!HEX.test(s.accent)) s.accent = DEFAULTS.accent;
  s.font = String(s.font || "").replace(/[;{}<>]/g, "").slice(0, 120);
  s.bodySize = Math.min(20, Math.max(11, Number(s.bodySize) || DEFAULTS.bodySize));
  s.readingWidth = Math.min(2000, Math.max(0, Number(s.readingWidth) || 0));
  s.groupAfter = Math.min(50, Math.max(2, Number(s.groupAfter) || DEFAULTS.groupAfter));
  return s;
}

/** CSS font-family list: the custom one first, then the system one. */
export function fontStack(s) {
  const system = `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", system-ui, sans-serif`;
  if (!s.font) return system;
  const custom = s.font
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean)
    .map((f) => (/^[\w-]+$/.test(f) ? f : `"${f.replace(/"/g, "")}"`))
    .join(", ");
  return `${custom}, ${system}`;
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
      "tt-selection": s.selection,
      "tt-unread": s.unread,
      "tt-separators": s.separators ? "on" : "off",
      "tt-hover-actions": s.hoverActions ? "on" : "off",
      "tt-chip-shape": s.chipShape,
      "tt-sidebar-icons": s.sidebarIcons,
    },
  };
}
