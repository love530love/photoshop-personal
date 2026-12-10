# Changelog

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
