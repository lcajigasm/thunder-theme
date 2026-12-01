const DEFAULTS = { conversation: true, expandUnread: true, foldQuotes: true, plainTextProportional: true };

for (const el of document.querySelectorAll("[data-i18n]")) {
  el.textContent = browser.i18n.getMessage(el.dataset.i18n);
}

(async () => {
  const { settings = {} } = await browser.storage.local.get("settings");
  const current = { ...DEFAULTS, ...settings };
  for (const input of document.querySelectorAll("input[data-key]")) {
    input.checked = !!current[input.dataset.key];
    input.addEventListener("change", async () => {
      current[input.dataset.key] = input.checked;
      await browser.storage.local.set({ settings: current });
    });
  }
})();
