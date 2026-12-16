export type MathToolGroupId = "structure" | "env" | "symbols";

export interface MathSnippetGroup {
  id: MathToolGroupId;
  label: string;
  items: Array<{
    id: string;
    label: string;
    snippet: string;
  }>;
}

export const DEFAULT_MATH_SAMPLE = [
  "\\hat{H}\\psi(x, t) = i\\hbar \\frac{\\partial}{\\partial t}\\psi(x, t)",
  "E = \\sum_{i=1}^{n} w_i x_i + b"
].join(" \\quad , \\quad ");

export const MATH_TOOL_GROUPS: MathSnippetGroup[] = [
  {
    id: "structure",
    label: "常用结构",
    items: [
      { id: "frac", label: "分式", snippet: "\\frac{a}{b}" },
      { id: "sqrt", label: "根式", snippet: "\\sqrt{x^2 + y^2}" },
      { id: "sup-sub", label: "上下标", snippet: "x_{i}^{(k)}" },
      { id: "partial", label: "偏导", snippet: "\\frac{\\partial f}{\\partial x}" },
      { id: "limit", label: "极限", snippet: "\\lim_{x \\to \\infty} f(x)" },
      {
        id: "integral",
        label: "定积分",
        snippet: "\\int_{0}^{\\infty} f(x)\\,\\mathrm{d}x"
      },
      { id: "sum", label: "求和", snippet: "\\sum_{i=1}^{n} a_i" },
      { id: "prod", label: "连乘", snippet: "\\prod_{i=1}^{n} p_i" }
    ]
  },
  {
    id: "env",
    label: "矩阵与环境",
    items: [
      {
        id: "pmatrix",
        label: "圆括号矩阵",
        snippet: "\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}"
      },
      {
        id: "bmatrix",
        label: "方括号矩阵",
        snippet: "\\begin{bmatrix}\n  1 & 0 \\\\\n  0 & 1\n\\end{bmatrix}"
      },
      {
        id: "cases",
        label: "分段函数",
        snippet:
          "f(x) = \\begin{cases}\n  x^2, & x \\ge 0 \\\\\n  -x, & x < 0\n\\end{cases}"
      },
      {
        id: "aligned",
        label: "多行对齐",
        snippet:
          "\\begin{aligned}\n  f(x) &= ax^2 + bx + c \\\\\n  f'(x) &= 2ax + b\n\\end{aligned}"
      },
      { id: "parens", label: "自适应括号", snippet: "\\left( \\frac{x}{y} \\right)" }
    ]
  },
  {
    id: "symbols",
    label: "希腊与关系符",
    items: [
      { id: "alpha", label: "α / β / γ", snippet: "\\alpha, \\beta, \\gamma" },
      { id: "theta", label: "θ / λ / ω", snippet: "\\theta, \\lambda, \\omega" },
      { id: "delta", label: "Δ / Σ / Ω", snippet: "\\Delta, \\Sigma, \\Omega" },
      { id: "cmp", label: "≤ / ≥ / ≠ / ≈", snippet: "\\le \\; \\ge \\; \\neq \\; \\approx" },
      { id: "set", label: "∈ / ⊂ / ∪ / ∩", snippet: "\\in \\; \\subset \\; \\cup \\; \\cap" },
      { id: "arrow", label: "∞ / ⇒ / ⇔", snippet: "\\infty \\; \\Rightarrow \\; \\Leftrightarrow" }
    ]
  }
];
