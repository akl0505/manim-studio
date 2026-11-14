import katex from 'katex';

/**
 * Deterministic, safe recursive-descent mathematical expression evaluator for plotting
 * `FunctionGraph` (y = f(x)) and `ParametricCurve` ((x(t), y(t))) on the visual canvas.
 *
 * Security guarantee: Never uses `eval()` or `new Function()`.
 * Supports:
 * - Variables: `x`, `t`
 * - Constants: `pi`, `np.pi`, `math.pi`, `e`, `np.e`, `tau`
 * - Operators: `+`, `-`, `*`, `/`, `^`, `**`
 * - Functions (with or without `np.` / `math.` prefix):
 *   `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`,
 *   `exp`, `log`, `ln`, `log10`, `sqrt`, `cbrt`, `abs`, `floor`, `ceil`, `round`, `sinc`
 */

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeMathExpr(expr: string): Token[] {
  const normalized = expr
    .replace(/\b(?:np|math)\./g, '')
    .replace(/\*\*/g, '^')
    .trim();

  const tokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i]!;

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < normalized.length && /[0-9.]/.test(normalized[i]!)) {
        numStr += normalized[i]!;
        i++;
      }
      const parsed = Number(numStr);
      tokens.push({ type: 'number', value: Number.isFinite(parsed) ? parsed : 0 });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < normalized.length && /[a-zA-Z0-9_]/.test(normalized[i]!)) {
        ident += normalized[i]!;
        i++;
      }
      tokens.push({ type: 'ident', value: ident.toLowerCase() });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    // Skip unrecognized character safely
    i++;
  }

  return tokens;
}

function applyMathFunction(fnName: string, arg: number): number {
  switch (fnName) {
    case 'sin':
      return Math.sin(arg);
    case 'cos':
      return Math.cos(arg);
    case 'tan':
      return Math.tan(arg);
    case 'asin':
    case 'arcsin':
      return Math.asin(arg);
    case 'acos':
    case 'arccos':
      return Math.acos(arg);
    case 'atan':
    case 'arctan':
      return Math.atan(arg);
    case 'sinh':
      return Math.sinh(arg);
    case 'cosh':
      return Math.cosh(arg);
    case 'tanh':
      return Math.tanh(arg);
    case 'exp':
      return Math.exp(arg);
    case 'log':
    case 'ln':
      return arg > 0 ? Math.log(arg) : NaN;
    case 'log10':
      return arg > 0 ? Math.log10(arg) : NaN;
    case 'sqrt':
      return arg >= 0 ? Math.sqrt(arg) : NaN;
    case 'cbrt':
      return Math.cbrt(arg);
    case 'abs':
    case 'fabs':
      return Math.abs(arg);
    case 'floor':
      return Math.floor(arg);
    case 'ceil':
      return Math.ceil(arg);
    case 'round':
      return Math.round(arg);
    case 'sinc':
      return Math.abs(arg) < 1e-9 ? 1 : Math.sin(Math.PI * arg) / (Math.PI * arg);
    default:
      return arg;
  }
}

export function evaluateMathExpression(
  expression: string,
  variables: { x?: number; t?: number }
): number {
  if (!expression || !expression.trim()) return 0;
  const tokens = tokenizeMathExpr(expression);
  if (tokens.length === 0) return 0;

  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token | undefined {
    return tokens[pos++];
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const next = peek();
      if (next?.type === 'op' && (next.value === '+' || next.value === '-')) {
        consume();
        const right = parseTerm();
        left = next.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (true) {
      const next = peek();
      if (next?.type === 'op' && (next.value === '*' || next.value === '/')) {
        consume();
        const right = parsePower();
        left = next.value === '*' ? left * right : right !== 0 ? left / right : NaN;
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    const next = peek();
    if (next?.type === 'op' && next.value === '^') {
      consume();
      const exponent = parsePower(); // Right-associative
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    const next = peek();
    if (next?.type === 'op' && next.value === '-') {
      consume();
      return -parseUnary();
    }
    if (next?.type === 'op' && next.value === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = consume();
    if (!tok) return 0;

    if (tok.type === 'number') {
      return tok.value;
    }

    if (tok.type === 'lparen') {
      const val = parseExpression();
      if (peek()?.type === 'rparen') {
        consume();
      }
      return val;
    }

    if (tok.type === 'ident') {
      const name = tok.value;
      if (peek()?.type === 'lparen') {
        consume(); // '('
        const arg = parseExpression();
        if (peek()?.type === 'rparen') {
          consume(); // ')'
        }
        return applyMathFunction(name, arg);
      }

      if (name === 'x') return variables.x ?? 0;
      if (name === 't') return variables.t ?? 0;
      if (name === 'pi') return Math.PI;
      if (name === 'tau') return Math.PI * 2;
      if (name === 'e') return Math.E;
      return 0;
    }

    return 0;
  }

  try {
    const result = parseExpression();
    return Number.isFinite(result) ? result : 0;
  } catch {
    return 0;
  }
}

/**
 * Converts common LaTeX tokens into readable mathematical Unicode symbols
 * for high-clarity rendering on the interactive 2D SVG canvas.
 */
export function formatLatexForCanvasPreview(latex: string): string {
  if (!latex) return '';
  return latex
    .replace(/\\int_\{([^}]+)\}\^\{([^}]+)\}/g, '∫[$1→$2]')
    .replace(/\\int/g, '∫')
    .replace(/\\sum_\{([^}]+)\}\^\{([^}]+)\}/g, '∑[$1..$2]')
    .replace(/\\sum/g, '∑')
    .replace(/\\prod/g, '∏')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\delta/g, 'δ')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\infty/g, '∞')
    .replace(/\\in/g, '∈')
    .replace(/\\mathbb\{R\}/g, 'ℝ')
    .replace(/\\mathbb\{C\}/g, 'ℂ')
    .replace(/\\mathbb\{Z\}/g, 'ℤ')
    .replace(/\\mathbb\{N\}/g, 'ℕ')
    .replace(/\\ge|\\geq/g, '≥')
    .replace(/\\le|\\leq/g, '≤')
    .replace(/\\ne|\\neq/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\pm/g, '±')
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\to|\\rightarrow/g, '→')
    .replace(/\\,/g, ' ')
    .replace(/\$/g, '')
    .replace(/\^\{([^}]+)\}/g, '^($1)')
    .replace(/_\{([^}]+)\}/g, '_($1)');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders LaTeX (math mode for MathTex/Equation, or mixed text+$math$ for Tex)
 * into KaTeX HTML for crisp mathematical typesetting on the interactive canvas.
 */
export function renderLatexToHtml(latex: string, mixedTextMode = false): string {
  if (!latex) return '';

  if (mixedTextMode) {
    const parts = latex.split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g);
    return parts
      .map((part) => {
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          return katex.renderToString(part.slice(2, -2), {
            displayMode: true,
            throwOnError: false,
            output: 'html',
            strict: false,
          });
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          return katex.renderToString(part.slice(1, -1), {
            displayMode: false,
            throwOnError: false,
            output: 'html',
            strict: false,
          });
        }
        return `<span style="font-family: Georgia, 'Times New Roman', Cambria, serif;">${escapeHtml(part)}</span>`;
      })
      .join('');
  }

  let cleaned = latex.trim();
  if (cleaned.startsWith('$$') && cleaned.endsWith('$$') && cleaned.length > 4) {
    cleaned = cleaned.slice(2, -2).trim();
  } else if (cleaned.startsWith('$') && cleaned.endsWith('$') && cleaned.length > 2) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return katex.renderToString(cleaned, {
    displayMode: true,
    throwOnError: false,
    output: 'html',
    strict: false,
  });
}
