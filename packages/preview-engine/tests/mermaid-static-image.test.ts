import { describe, expect, it } from "vitest";
import { resolveMermaidOutputMode } from "../src/mermaid-static-image.js";

describe("Mermaid 输出模式", () => {
  it("默认使用静态 SVG 并允许内部切回内联模式", () => {
    expect(resolveMermaidOutputMode("")).toBe("svg-image");
    expect(resolveMermaidOutputMode("?target=pdf")).toBe("svg-image");
    expect(
      resolveMermaidOutputMode(
        "?target=pdf&mermaid-output=inline-svg"
      )
    ).toBe("inline-svg");
    expect(
      resolveMermaidOutputMode("?mermaid-output=unknown")
    ).toBe("svg-image");
  });
});
