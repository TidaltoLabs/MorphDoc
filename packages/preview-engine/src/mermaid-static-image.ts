export type MermaidOutputMode = "inline-svg" | "svg-image";

export function resolveMermaidOutputMode(
  search: string
): MermaidOutputMode {
  return new URLSearchParams(search).get("mermaid-output") ===
    "inline-svg"
    ? "inline-svg"
    : "svg-image";
}
