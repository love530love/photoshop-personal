# Safety and verification

- Treat arbitrary JSX, Actions, menu commands, document writes, layer deletion, rasterization, flattening, and color-mode conversion as state changing.
- Inspect first; target the active document only unless the user names another document.
- Preserve layer structure and smart-object editability whenever possible.
- Keep enumeration capped and avoid broad asset, font, preset, or multi-document scans.
- For irreversible operations, duplicate the target layer or document when practical and keep the source intact.
- Use a scratch PNG preview for layout, typography, compositing, color, lighting, effects, or retouching judgments.
- A successful bridge response proves script execution, not visual quality. Inspect the preview before claiming visual success.
- If COM times out, inspect Photoshop for a modal dialog and stop after one informed retry.
- The bridge covers Photoshop's scriptable surfaces. Features exposed only through opaque modal UI may still require user interaction.
