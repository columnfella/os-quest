// Exam calculator: a small safe expression parser (no eval) tuned for OS problems.
//  numbers   42  3.5  1e-6  0x2F3A  0b1011  4K = 4096  2M = 2^21  1G = 2^30  (K/M/G/T are powers of 1024)
//  operators + − × ÷ (also * /), mod (or %), div (integer division), ^ (power), parentheses, unary minus
//  functions log2 ln log10 sqrt ceil floor round abs min max gcd lcm
//  ans       the previous result
export type CalcResult = { value: number } | { error: string };

type Tok = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'id'; v: string } | { t: '('; } | { t: ')'; } | { t: ',' };

const SUFFIX: Record<string, number> = { K: 2 ** 10, M: 2 ** 20, G: 2 ** 30, T: 2 ** 40 };

function lex(src: string): Tok[] {
  const raw = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\*\*/g, '^');
  // 12,090 → 12090 (thousands separator) outside brackets; inside max(3,500) the comma separates arguments
  let s = '', depth = 0;
  for (let k = 0; k < raw.length; k++) {
    const ch = raw[k];
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0 && /\d$/.test(s) && /^\d{3}(?!\d)/.test(raw.slice(k + 1))) continue;
    s += ch;
  }
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const hex = /^0x[0-9a-f]+/i.exec(s.slice(i));
    const bin = /^0b[01]+/i.exec(s.slice(i));
    if (hex || bin) { const m = (hex ?? bin)![0]; out.push({ t: 'num', v: parseInt(m.slice(2), hex ? 16 : 2) }); i += m.length; continue; }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) {
      let v = parseFloat(num[0]); i += num[0].length;
      const suf = /^([KMGT])(i?B)?(?![a-z])/.exec(s.slice(i));
      if (suf) { v *= SUFFIX[suf[1]]; i += suf[0].length; }
      out.push({ t: 'num', v }); continue;
    }
    const id = /^[a-z_][a-z0-9_]*/i.exec(s.slice(i));
    if (id) { out.push({ t: 'id', v: id[0].toLowerCase() }); i += id[0].length; continue; }
    if ('+-*/^%'.includes(c)) { out.push({ t: 'op', v: c === '%' ? 'mod' : c }); i++; continue; }
    if (c === '(') { out.push({ t: '(' }); i++; continue; }
    if (c === ')') { out.push({ t: ')' }); i++; continue; }
    if (c === ',') { out.push({ t: ',' }); i++; continue; }
    throw new Error(`I don't understand "${c}"`);
  }
  return out;
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const FN: Record<string, (...a: number[]) => number> = {
  log2: Math.log2, lg: Math.log2, ln: Math.log, log: Math.log10, log10: Math.log10, sqrt: Math.sqrt,
  ceil: Math.ceil, floor: Math.floor, round: Math.round, abs: Math.abs, exp: Math.exp,
  min: Math.min, max: Math.max, gcd: (a, b) => gcd(a, b), lcm: (a, b) => Math.abs(a * b) / gcd(a, b),
};

/** True modulo: the remainder always has the sign of the divisor (−1 mod 8 = 7), like the math in the slides. */
export const mod = (a: number, b: number) => ((a % b) + b) % b;

export function evaluate(src: string, ans = 0): CalcResult {
  try {
    const toks = lex(src);
    if (!toks.length) return { error: '' };
    let p = 0;
    const peek = () => toks[p];
    const isOp = (v: string) => { const t = peek(); return t && ((t.t === 'op' && t.v === v) || (t.t === 'id' && t.v === v)); };
    // precedence: + − < × ÷ mod div < unary − < ^ (right-assoc) < implicit call/primary
    const expr = (): number => {
      let v = term();
      for (;;) {
        if (isOp('+')) { p++; v += term(); } else if (isOp('-')) { p++; v -= term(); } else return v;
      }
    };
    const term = (): number => {
      let v = unary();
      for (;;) {
        if (isOp('*')) { p++; v *= unary(); }
        else if (isOp('/')) { p++; const d = unary(); if (d === 0) throw new Error('division by 0'); v /= d; }
        else if (isOp('mod')) { p++; const d = unary(); if (d === 0) throw new Error('mod 0'); v = mod(v, d); }
        else if (isOp('div')) { p++; const d = unary(); if (d === 0) throw new Error('div 0'); v = Math.floor(v / d); }
        else if (peek() && (peek().t === '(' || peek().t === 'num' || (peek().t === 'id' && !['mod', 'div'].includes((peek() as { v: string }).v)))) v *= unary(); // 2(3) or 2log2(8)
        else return v;
      }
    };
    const unary = (): number => {
      if (isOp('-')) { p++; return -unary(); }
      if (isOp('+')) { p++; return unary(); }
      return power();
    };
    const power = (): number => {
      const b = primary();
      if (isOp('^')) { p++; return b ** unary(); }
      return b;
    };
    const primary = (): number => {
      const t = toks[p++];
      if (!t) throw new Error('unfinished expression');
      if (t.t === 'num') return t.v;
      if (t.t === '(') { const v = expr(); if (!toks[p] || toks[p].t !== ')') throw new Error('missing )'); p++; return v; }
      if (t.t === 'id') {
        if (t.v === 'ans') return ans;
        if (t.v === 'pi') return Math.PI;
        const f = FN[t.v];
        if (!f) throw new Error(`unknown word "${t.v}"`);
        if (!toks[p] || toks[p].t !== '(') return f(unary()); // log2 4096 without brackets
        p++;
        const args = [expr()];
        while (toks[p] && toks[p].t === ',') { p++; args.push(expr()); }
        if (!toks[p] || toks[p].t !== ')') throw new Error('missing )');
        p++;
        return f(...args);
      }
      throw new Error('unexpected symbol');
    };
    const v = expr();
    if (p < toks.length) throw new Error('unexpected symbol at the end');
    if (!Number.isFinite(v)) return { error: 'not a finite number' };
    return { value: v };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Clean a float for display: 0.1+0.2 → 0.3, keep up to 10 significant digits. */
export function tidy(v: number): number { return Number.parseFloat(v.toPrecision(12)); }

export function formats(v: number) {
  const t = tidy(v);
  const int = Number.isInteger(t) && Math.abs(t) < 2 ** 53;
  const dec = int ? t.toLocaleString('en-US') : Math.abs(t) !== 0 && (Math.abs(t) < 1e-4 || Math.abs(t) >= 1e12) ? t.toExponential(4).replace('e', ' × 10^') : t.toLocaleString('en-US', { maximumFractionDigits: 8 });
  const out: { label: string; text: string }[] = [{ label: 'dec', text: dec }];
  if (int && t >= 0) {
    out.push({ label: 'hex', text: '0x' + t.toString(16).toUpperCase() });
    if (t < 2 ** 32) out.push({ label: 'bin', text: t.toString(2).replace(/\B(?=(\d{4})+(?!\d))/g, ' ') });
    if (t > 0 && (t & (t - 1)) === 0 && t < 2 ** 31) out.push({ label: 'power', text: `2^${Math.log2(t)}` + (t >= 1024 ? ` = ${t >= 2 ** 30 ? t / 2 ** 30 + ' G' : t >= 2 ** 20 ? t / 2 ** 20 + ' M' : t / 1024 + ' K'}` : '') });
  }
  if (!int && t > 0 && t < 1) out.push({ label: '1 in', text: tidy(1 / t).toLocaleString('en-US', { maximumFractionDigits: 2 }) });
  return out;
}

/** a = q × b + r with 0 ≤ r < b: the page/offset (or block/record) split. */
export function divmod(a: number, b: number) {
  if (!Number.isInteger(a) || !Number.isInteger(b) || b <= 0) return null;
  const q = Math.floor(a / b), r = mod(a, b);
  return { q, r };
}
