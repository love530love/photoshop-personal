# Changelog

## 0.1.1

Lockfile hygiene. No tool, description, annotation, or bridge behavior changed.

### Fixed

- `node_modules/.package-lock.json` resolved all 93 vendored tarballs through
  `registry.npmmirror.com`, a regional mirror carried over from the machine the Codex
  plugin was built on. The root `package-lock.json` was corrected at the port and the
  nested copy was missed, so a source build could still fetch from the mirror. Both now
  name `registry.npmjs.org`; the 93 `integrity` hashes are content digests and are
  unchanged.

### Verified

- `git archive` extraction of the `v0.1.1` tag: `initialize` reports
  `{"name":"photoshop-personal","version":"0.1.1"}`, `tools/list` returns the 6 tools,
  3507 vendored files are present, and neither lockfile mentions the mirror.

### Not verified

A live Photoshop session, and the macOS AppleScript path. See `README.md`.

This section landed after the tag, so it is not inside the `v0.1.1` tag object or the
release ZIP; rebuilding the archive from `main` would produce a different digest.

## 0.1.0

Qoder plugin port of the private `photoshop-personal` Codex plugin 0.1.0. The
tool set, descriptions, annotations, and bridge contract are unchanged.

### Changed

- `.mcp.json` launches through `${QODER_NODE_RUNTIME}` and
  `${QODER_PLUGIN_ROOT}`, with no `cwd` and no pinned `env` block, so relative
  paths resolve against the caller's working directory instead of the plugin
  directory.
- Bridge location moved from a hardcoded absolute `site-packages` path to startup
  discovery across the interpreters on `PATH`. `PHOTOSHOP_FLUE_ROOT` remains as an
  explicit override and is now validated with a filesystem check.
- Discovery scans `sys.path` for the bridge file instead of importing
  `adapters.photoshop_adapter`, so an interpreter that also has the unrelated
  HuggingFace `adapters` package no longer reports a missing bridge.
- Plugin manifest moved from `.codex-plugin/plugin.json` to
  `.qoder-plugin/plugin.json`; the Codex-only `skills/*/agents/openai.yaml`
  descriptor was dropped.
- `package.json` is no longer `private`, and `package-lock.json` resolves against
  `registry.npmjs.org` instead of a regional mirror.

### Added

- `README.md`, `CHANGELOG.md`, `LICENSE` (MIT), `.gitignore`, `.gitattributes`.
- An actionable `Photoshop bridge not found. Install flue …` result on every tool
  when no bridge is discovered, replacing an opaque spawn failure.
- Vendored `node_modules/` so an installed plugin copy starts without
  `npm install`, with root-anchored build ignores so the vendored `dist/`
  directories are actually committed.
