# Photoshop Personal

Drive the Adobe Photoshop instance already running on your machine from natural
language. One small MCP server exposes Photoshop's scriptable surface — DOM,
Action Manager, installed Actions, menu commands, arbitrary ExtendScript, and
PNG preview export — without installing anything inside Photoshop.

The project is a Qoder plugin (one Skill plus an MCP server) that also works as a
standalone stdio MCP server.

## Why this shape

Photoshop has no automation API that an agent can talk to over a socket. What it
does have is COM (Windows) and AppleScript (macOS) scripting, and a huge ExtendScript
DOM. Rather than re-implementing a Photoshop object model here, this plugin is a
thin, honest driver for the bridge that the [`flue`](https://pypi.org/project/flue/)
package already installs, and adds what a driver needs: bounded timeouts, explicit
tool annotations, a searchable API index, and previews so a claim about the picture
is checked against the picture.

- **No in-app add-on.** Nothing to install into Photoshop, no panel, no CEP
  extension. Photoshop only needs to be running.
- **Discovery, not configuration.** The server finds the bridge by scanning
  `sys.path` of the interpreter on `PATH`, so no drive letter or virtualenv path is
  baked into the plugin.
- **Search before you script.** `photoshop_search_api` queries the installed API
  index instead of guessing property names, which is where Photoshop scripting
  usually goes wrong.
- **Evidence, not claims.** `photoshop_export_preview` duplicates the document,
  downscales, writes a PNG, and closes without saving, so visual review never
  touches the source file.
- **Destructive calls are labeled.** Executing JSX, running an Action, or firing a
  menu command is marked `destructiveHint: true`; the Skill requires an inspected
  status call first and forbids save, close, or export unless you ask.

## Contents

| Path | Purpose |
| --- | --- |
| `scripts/photoshop-personal.mjs` | stdio MCP server: bridge discovery, 6 tools, timeout clamp |
| `skills/photoshop-personal/SKILL.md` | the operating sequence the agent follows |
| `skills/photoshop-personal/references/safety-and-verification.md` | destructive-work and verification rules |
| `node_modules/` | vendored `@modelcontextprotocol/sdk`, see [Dependencies](#dependencies) |

## Requirements

- **Adobe Photoshop** installed and **running** (verified against Photoshop 2026 on
  Windows).
- **Python 3.10+** with the `flue` package installed, reachable as `python` on
  `PATH`:

  ```sh
  python -m pip install flue
  ```

- **Node.js** 20 or later. Qoder starts the server with its bundled runtime
  through `${QODER_NODE_RUNTIME}`.

No accounts, no telemetry, no outbound network calls. The server only spawns a
local Python bridge that talks to Photoshop over COM.

## Install as a Qoder plugin

Install the release ZIP (or import the folder) through Qoder's local plugin
installer, then start a new conversation so the tool surface refreshes; the
current session keeps its cached schema.

## Use as a plain MCP server

```json
{
  "mcpServers": {
    "photoshop-personal": {
      "command": "node",
      "args": ["/absolute/path/to/photoshop-personal/scripts/photoshop-personal.mjs"]
    }
  }
}
```

## Tools

| Tool | What it does | Mutates |
| --- | --- | --- |
| `photoshop_status` | running version, active document, active layer, selection, tool, foreground color | no |
| `photoshop_search_api` | search the installed Photoshop scripting API index | no |
| `photoshop_execute_jsx` | run bounded ExtendScript in the running instance | yes |
| `photoshop_run_action` | run an installed Action by name and set | yes |
| `photoshop_run_menu_command` | fire a menu command by string ID through Action Manager | yes |
| `photoshop_export_preview` | flattened, downscaled PNG of a duplicate of the active document | no |

## How the bridge is found

On startup the server asks each candidate interpreter, in order, to scan its
`sys.path` for `adapters/photoshop_adapter/photoshop_bridge.py`, and remembers the
first hit. That file belongs to the `flue` distribution. `examples/context.jsx`
and `docs/api-index.txt` are then resolved next to it.

The lookup is on the filesystem rather than through `importlib` on purpose: the
top-level `adapters` name is also used by the unrelated HuggingFace `adapters`
library, whose package init can raise while `site-packages/adapters/__init__.py`
runs even when the Photoshop bridge file is installed. Importing it would report a
missing bridge that is actually there; the bridge itself never imports `adapters`.

## Environment variables

| Variable | Default | Effect |
| --- | --- | --- |
| `PHOTOSHOP_BRIDGE_PYTHON` | `python`, then `python3` on `PATH` | interpreter used to run the bridge |
| `PHOTOSHOP_FLUE_ROOT` | unset | skip discovery and point at a `site-packages` directory |
| `PHOTOSHOP_BRIDGE_TIMEOUT` | `30` | per-call bridge timeout in seconds, clamped to 1-300 |

A per-call `timeout_seconds` on `photoshop_execute_jsx` overrides
`PHOTOSHOP_BRIDGE_TIMEOUT` for that call.

If nothing is found, every tool returns
`Photoshop bridge not found. Install flue in the interpreter used here …` instead
of failing the session, so `photoshop_status` doubles as the setup check.

## Dependencies

`node_modules/` is committed on purpose. A plugin install is a file copy, so a
clean checkout must be runnable without an extra `npm install` step. The only
production dependency is `@modelcontextprotocol/sdk`; `package-lock.json` pins the
tree against `registry.npmjs.org`, and `npm ci` reproduces it. Because the vendored
tree is the deliverable, build-output ignores in `.gitignore` are root-anchored
(`/build/`, `/dist/`): an unanchored `dist/` silently drops every
`node_modules/*/dist/` from the commit while the working directory keeps looking
functional, and the installed plugin then cannot start. Check with
`git ls-files node_modules | wc -l` versus the file count on disk.

## Verification status

Ported from a private Codex plugin at version 0.1.0. Verified on Windows with the
bridge found through the `python` on `PATH` and no environment variable set:

- `tools/list` returned all 6 tools from the server started in this repository, and
  again from a clean `git archive` extraction of the tagged commit.
- `photoshop_search_api` returned real index rows (`CLASS ArtLayer`,
  `CLASS ArtLayers`, `PROPERTY ArtLayer.add`), which also proves the bridge
  directory resolved.
- `photoshop_status` reached the COM bridge and returned a structured
  `{ok:false, error:"COM call timed out after 15 seconds."}` because Photoshop was
  not running. That is the honest failure path, not a passing check.

**Not verified here:** an actual Photoshop session — reading live document state,
executing JSX, running an Action or menu command, and exporting a preview — plus the
macOS AppleScript path. Start Photoshop and call `photoshop_status` to confirm on
your machine.

## Provenance and notes

- The Photoshop bridge, its `context.jsx`, and its `api-index.txt` come from the
  third-party [`flue`](https://pypi.org/project/flue/) package (MIT, Copyright (c)
  2026 SFKislev). They are **not** vendored into this repository; install `flue`.
  The API index itself was extracted from Adobe and community Photoshop scripting
  documentation by that project.
- `photoshop-personal` ships no Photoshop-side add-on and stores nothing; per-app
  session state, if any, belongs to `flue` outside this repository.
- The Codex-only `agents/openai.yaml` descriptor and `.codex-plugin/plugin.json`
  were replaced by `.qoder-plugin/plugin.json`, and `.mcp.json` resolves through
  `${QODER_NODE_RUNTIME}` / `${QODER_PLUGIN_ROOT}` instead of a pinned Codex runtime
  and an absolute virtualenv path.

## License

MIT, see [LICENSE](LICENSE). This license covers the plugin source only; the
`flue` bridge it drives is covered by its own MIT license.
