/**
 * Chuyển công thức LaTeX rút gọn (kiểu SGK: \text{...}, _{...}, \rightarrow...)
 * sang chữ Unicode thường (chỉ số dưới/trên + mũi tên) để hiện trong giao
 * diện mà không cần bộ render KaTeX/MathJax (app không có dependency đó).
 *
 * Ví dụ: '4\\text{Al} + 3\\text{O}_2 \\rightarrow 2\\text{Al}_2\\text{O}_3'
 *   → '4Al + 3O₂ → 2Al₂O₃' (đúng dạng thẻ kết quả phản ứng vẫn hiện).
 *
 * Ký tự không có dạng Unicode tương ứng thì giữ nguyên ký tự gốc.
 */

const SUBSCRIPT: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', h: 'ₕ', k: 'ₖ', l: 'ₗ',
  m: 'ₘ', n: 'ₙ', p: 'ₚ', s: 'ₛ', t: 'ₜ', i: 'ᵢ', r: 'ᵣ',
  u: 'ᵤ', v: 'ᵥ',
};

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ',
  h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ',
  o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ',
  w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ',
};

const COMMANDS: Record<string, string> = {
  rightarrow: '→',
  leftarrow: '←',
  uparrow: '↑',
  downarrow: '↓',
  leq: '≤',
  geq: '≥',
  cdot: '·',
  times: '×',
  pm: '±',
  approx: '≈',
  neq: '≠',
  infty: '∞',
  Delta: 'Δ',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  theta: 'θ',
  lambda: 'λ',
  pi: 'π',
  sigma: 'σ',
  phi: 'φ',
  omega: 'ω',
};

function mapChars(text: string, table: Record<string, string>): string {
  return [...text].map((c) => table[c] ?? c).join('');
}

export function latexToUnicode(input: string): string {
  let s = input;
  // \text{...} / \mathrm{...} → nội dung thuần.
  s = s.replace(/\\text\{([^}]*)\}/g, '$1');
  s = s.replace(/\\mathrm\{([^}]*)\}/g, '$1');
  // Chỉ số dưới / trên dạng nhóm _{...} / ^{...}.
  s = s.replace(/_\{([^}]*)\}/g, (_m, g: string) => mapChars(g, SUBSCRIPT));
  s = s.replace(/\^\{([^}]*)\}/g, (_m, g: string) => mapChars(g, SUPERSCRIPT));
  // Chỉ số dưới / trên dạng 1 ký tự _X / ^X.
  s = s.replace(/_([A-Za-z0-9+\-()])/g, (_m, c: string) => SUBSCRIPT[c] ?? c);
  s = s.replace(/\^([A-Za-z0-9+\-()])/g, (_m, c: string) => SUPERSCRIPT[c] ?? c);
  // Lệnh LaTeX còn lại (\rightarrow, \leq, \Delta...).
  s = s.replace(/\\([a-zA-Z]+)/g, (_m, cmd: string) => COMMANDS[cmd] ?? cmd);
  // Dấu cách thoát (\ ) → khoảng trắng thường.
  s = s.replace(/\\ /g, ' ');
  return s;
}
