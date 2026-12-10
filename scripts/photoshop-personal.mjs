#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const PROBE = [
  "import pathlib, sys",
  "target = pathlib.Path('adapters') / 'photoshop_adapter' / 'photoshop_bridge.py'",
  "for base in sys.path:",
  "    candidate = pathlib.Path(base) / target",
  "    if candidate.is_file():",
  "        print(candidate)",
  "        break",
].join("\n");
const MISSING = "Photoshop bridge not found. Install flue in the interpreter used here (python -m pip install flue), or set PHOTOSHOP_BRIDGE_PYTHON and PHOTOSHOP_FLUE_ROOT to an environment that already has it.";

function adapterIn(pythonPath) {
  const pinned = process.env.PHOTOSHOP_FLUE_ROOT;
  if (pinned) {
    const path = join(pinned, "adapters", "photoshop_adapter", "photoshop_bridge.py");
    return existsSync(path) ? path : null;
  }
  // Located on the filesystem, not by import: another distribution can own the
  // top-level `adapters` name (the HuggingFace adapters library does) and raise
  // while its package init runs, even though this bridge file is installed.
  const probe = spawnSync(pythonPath, ["-c", PROBE], { encoding: "utf8", timeout: 20000, windowsHide: true });
  const origin = (probe.stdout ?? "").trim();
  return probe.status === 0 && origin && existsSync(origin) ? origin : null;
}

let python = process.env.PHOTOSHOP_BRIDGE_PYTHON ?? "python";
let bridge = null;
for (const candidate of [process.env.PHOTOSHOP_BRIDGE_PYTHON, "python", "python3"].filter(Boolean)) {
  bridge = adapterIn(candidate);
  if (bridge) {
    python = candidate;
    break;
  }
}
const adapterDir = bridge ? dirname(bridge) : null;
const contextScript = adapterDir && join(adapterDir, "examples", "context.jsx");
const apiIndex = adapterDir && join(adapterDir, "docs", "api-index.txt");
const defaultTimeout = Number(process.env.PHOTOSHOP_BRIDGE_TIMEOUT ?? 30);

function escapeJs(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r/g, "\\r").replace(/\n/g, "\\n");
}

function runBridge(code, timeout = defaultTimeout) {
  const seconds = Math.max(1, Math.min(Number(timeout) || defaultTimeout, 300));
  const result = spawnSync(python, [bridge, "--stdin", "--timeout", String(seconds)], {
    input: code,
    encoding: "utf8",
    timeout: (seconds + 5) * 1000,
    windowsHide: true,
  });
  const stdout = (result.stdout ?? "").trim();
  const stderr = (result.stderr ?? "").trim();
  if (result.error || result.status !== 0) {
    throw new Error(stderr || stdout || result.error?.message || `bridge exited ${result.status}`);
  }
  return stdout;
}

function text(value, isError = false) {
  return { ...(isError ? { isError: true } : {}), content: [{ type: "text", text: String(value) }] };
}

const tools = [
  {
    name: "photoshop_status",
    description: "Read the running Photoshop version, active document, active layer, selection state, current tool, and foreground color.",
    inputSchema: { type: "object", properties: {} },
    annotations: { title: "Inspect Photoshop", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "photoshop_search_api",
    description: "Search the installed Photoshop scripting API index before writing a script. Returns matching classes, properties, methods, and enums.",
    inputSchema: { type: "object", properties: { query: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 100, default: 30 } }, required: ["query"] },
    annotations: { title: "Search Photoshop API", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "photoshop_execute_jsx",
    description: "Execute bounded ExtendScript inside the running Photoshop instance. This is the full-power escape hatch for Photoshop DOM and Action Manager features. Return a string or JSON-compatible serialized string as the final expression.",
    inputSchema: { type: "object", properties: { code: { type: "string" }, timeout_seconds: { type: "integer", minimum: 1, maximum: 300, default: 30 } }, required: ["code"] },
    annotations: { title: "Execute Photoshop script", readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "photoshop_run_action",
    description: "Run an installed Photoshop Action by action name and action-set name.",
    inputSchema: { type: "object", properties: { action_name: { type: "string" }, action_set: { type: "string" } }, required: ["action_name", "action_set"] },
    annotations: { title: "Run Photoshop Action", readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "photoshop_run_menu_command",
    description: "Run a Photoshop menu command by string ID through Action Manager.",
    inputSchema: { type: "object", properties: { string_id: { type: "string" } }, required: ["string_id"] },
    annotations: { title: "Run Photoshop menu command", readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "photoshop_export_preview",
    description: "Export a flattened PNG preview of the active document to a specified scratch path without saving or altering the source document.",
    inputSchema: { type: "object", properties: { path: { type: "string" }, max_pixels: { type: "integer", minimum: 256, maximum: 4096, default: 1600 } }, required: ["path"] },
    annotations: { title: "Export Photoshop preview", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

const server = new Server({ name: "photoshop-personal", version: "0.1.1" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const a = request.params.arguments ?? {};
  try {
    if (!bridge) throw new Error(MISSING);
    if (request.params.name === "photoshop_status") return text(runBridge(readFileSync(contextScript, "utf8"), 15));
    if (request.params.name === "photoshop_search_api") {
      const query = String(a.query).toLowerCase();
      const limit = Math.max(1, Math.min(Number(a.limit) || 30, 100));
      const matches = readFileSync(apiIndex, "utf8").split(/\r?\n/).filter((line) => line.toLowerCase().includes(query)).slice(0, limit);
      return text(matches.length ? matches.join("\n") : `No API index matches for: ${a.query}`);
    }
    if (request.params.name === "photoshop_execute_jsx") return text(runBridge(String(a.code), a.timeout_seconds));
    if (request.params.name === "photoshop_run_action") {
      return text(runBridge(`app.doAction("${escapeJs(a.action_name)}", "${escapeJs(a.action_set)}"); "ok";`));
    }
    if (request.params.name === "photoshop_run_menu_command") {
      return text(runBridge(`app.runMenuItem(stringIDToTypeID("${escapeJs(a.string_id)}")); "ok";`));
    }
    if (request.params.name === "photoshop_export_preview") {
      const p = escapeJs(a.path);
      const max = Math.max(256, Math.min(Number(a.max_pixels) || 1600, 4096));
      const jsx = `if (!app.documents.length) throw new Error("No active document"); var d=app.activeDocument.duplicate(); try { var m=Math.max(d.width.as("px"),d.height.as("px")); if(m>${max}) d.resizeImage(UnitValue(d.width.as("px")*${max}/m,"px"),UnitValue(d.height.as("px")*${max}/m,"px"),null,ResampleMethod.BICUBICSHARPER); var o=new PNGSaveOptions(); d.saveAs(new File("${p}"),o,true,Extension.LOWERCASE); } finally { d.close(SaveOptions.DONOTSAVECHANGES); } "${p}";`;
      return text(runBridge(jsx, 60));
    }
    return text(`Unknown tool: ${request.params.name}`, true);
  } catch (error) {
    return text(error?.message ?? String(error), true);
  }
});

await server.connect(new StdioServerTransport());
