---
name: photoshop-personal
description: Control the locally running Adobe Photoshop through a full-surface ExtendScript bridge covering the Photoshop DOM, Action Manager, menu commands, installed Actions, layers, selections, masks, smart objects, filters, typography, compositing, color work, document automation, preview export, and bounded arbitrary JSX. Use for any request to inspect, create, edit, automate, retouch, composite, stylize, or verify work in Photoshop.
---

# Photoshop Personal

Control the running Photoshop instance through the `photoshop-personal` tools.

The server needs no Photoshop-side add-on. It locates the Photoshop bridge inside an installed `flue` package using `python` on `PATH`, so start Photoshop first, and if `photoshop_status` reports the bridge is missing, install flue into that interpreter rather than editing the plugin.

## Operating sequence

1. Call `photoshop_status` before every operation. Resolve “this”, “current”, and “selected” from live state.
2. Search `photoshop_search_api` for named Photoshop features before authoring JSX. Prefer native DOM, Action Manager, layer styles, filters, smart objects, and Actions over manual pixel work.
3. Split complex creative work into small observable edits. Wrap multi-step edits in `app.activeDocument.suspendHistory("label", "main()")` when supported so one undo reverses the change.
4. Use `photoshop_execute_jsx` only with bounded scripts, capped loops, explicit target documents/layers, and a useful final return value.
5. Do not save, close, overwrite, export final deliverables, flatten the source, switch documents, or launch Photoshop unless the user explicitly requests it.
6. For visual work, export a temporary PNG with `photoshop_export_preview`, inspect it, iterate if needed, and remove the scratch preview after verification.
7. Re-read `photoshop_status` after state-changing operations and report partial support honestly when Photoshop is modal or blocked.

## Creative reach

- Use DOM APIs for documents, layers, channels, selections, paths, text, color, transforms, masks, filters, and file operations.
- Use Action Manager through `executeAction`, descriptors, references, and `stringIDToTypeID` for features absent from the DOM.
- Use `photoshop_run_action` for reusable installed action sets.
- Use `photoshop_run_menu_command` for named menu operations that expose string IDs.
- Use arbitrary JSX as the last-mile mechanism for scriptable Photoshop functionality not covered by fixed tools.

Read [references/safety-and-verification.md](references/safety-and-verification.md) before destructive, multi-document, batch, save, export, or visually judged work.
