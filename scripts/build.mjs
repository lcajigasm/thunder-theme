#!/usr/bin/env node
// Packages the extension. Usage: node scripts/build.mjs [--dev]
//
//   dist/thunder-theme-<version>.xpi      GitHub release (self-hosted updates:
//                                         keeps update_url) + dist/updates.json
//   dist/thunder-theme-<version>-atn.xpi  addons.thunderbird.net: no update_url
//                                         (ATN delivers the updates itself) and a
//                                         strict_max_version, which ATN requires
//                                         for Experiment add-ons
//   dist/thunder-theme.xpi                copy of the GitHub build, for the
//                                         "latest" download link
//
// Both release packages leave out the development-only code between
// "@dev-start" and "@dev-end" markers (automated tests and screenshots) and the
// experiment functions it uses. --dev builds dist/thunder-theme-dev.xpi with it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const dist = path.join(root, "dist");
const dev = process.argv.includes("--dev");

/** Files that go into the package (everything else in the repo stays out). */
const INCLUDE = ["manifest.json", "background.js", "chrome", "display", "experiments", "icons", "options", "shared", "_locales"];
/** Experiment functions only used by the development code. */
const DEV_FUNCTIONS = ["getTestConfig"];
/** strict_max_version for the ATN package (ATN rejects Experiments without one). */
const ATN_MAX_VERSION = "161.*";
const DEV_BLOCK = /^[ \t]*\/\/ @dev-start[\s\S]*?^[ \t]*\/\/ @dev-end[^\n]*\n/gm;

const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const { version } = manifest;
const gecko = manifest.browser_specific_settings.gecko;

function listFiles(rel) {
  const abs = path.join(root, rel);
  if (fs.statSync(abs).isFile()) return [rel];
  return fs
    .readdirSync(abs)
    .filter((name) => !name.startsWith("."))
    .flatMap((name) => listFiles(path.join(rel, name)));
}

/** Copies the package files to a staging folder, transformed for a target. */
function stage(target) {
  const dir = path.join(dist, `stage-${target}`);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const rel of INCLUDE.flatMap(listFiles).sort()) {
    const out = path.join(dir, rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let data = fs.readFileSync(path.join(root, rel));
    if (target !== "dev" && rel.endsWith(".js")) {
      data = data.toString("utf8").replace(DEV_BLOCK, "");
      if (/@dev-(start|end)/.test(data)) throw new Error(`${rel}: unbalanced @dev markers`);
    }
    if (target !== "dev" && rel === "experiments/theme/schema.json") {
      const schema = JSON.parse(data);
      for (const ns of schema) ns.functions = ns.functions.filter((f) => !DEV_FUNCTIONS.includes(f.name));
      data = JSON.stringify(schema, null, 2) + "\n";
    }
    if (rel === "manifest.json" && target === "atn") {
      const m = JSON.parse(data);
      delete m.browser_specific_settings.gecko.update_url;
      m.browser_specific_settings.gecko.strict_max_version = ATN_MAX_VERSION;
      data = JSON.stringify(m, null, 2) + "\n";
    }
    fs.writeFileSync(out, data);
  }
  return dir;
}

function zip(dir, file) {
  fs.rmSync(file, { force: true });
  const files = listFiles(path.relative(root, dir)).map((f) => path.relative(dir, path.join(root, f))).sort();
  // Fixed timestamps so the same sources always give the same package.
  const epoch = new Date("2026-01-01T00:00:00Z");
  for (const f of files) fs.utimesSync(path.join(dir, f), epoch, epoch);
  execFileSync("zip", ["-q", "-X", "-9", file, ...files], { cwd: dir });
  fs.rmSync(dir, { recursive: true, force: true });
  return file;
}

const sha256 = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

fs.mkdirSync(dist, { recursive: true });
const outputs = [];

if (dev) {
  outputs.push(zip(stage("dev"), path.join(dist, "thunder-theme-dev.xpi")));
} else {
  const github = zip(stage("github"), path.join(dist, `thunder-theme-${version}.xpi`));
  fs.copyFileSync(github, path.join(dist, "thunder-theme.xpi"));
  const atn = zip(stage("atn"), path.join(dist, `thunder-theme-${version}-atn.xpi`));
  outputs.push(github, atn);

  const repo = new URL(gecko.update_url).pathname.split("/").slice(1, 3).join("/");
  const updates = {
    addons: {
      [gecko.id]: {
        updates: [
          {
            version,
            update_link: `https://github.com/${repo}/releases/download/v${version}/thunder-theme-${version}.xpi`,
            update_hash: `sha256:${sha256(github)}`,
            applications: { gecko: { strict_min_version: gecko.strict_min_version } },
          },
        ],
      },
    },
  };
  fs.writeFileSync(path.join(dist, "updates.json"), JSON.stringify(updates, null, 2) + "\n");
}

for (const file of outputs) console.log(path.relative(root, file));
