// OS Lab grading: each asked field is compared with the value the simulator computed (lib/os/tasks.ts).
// Numbers accept separators, units and scientific notation within a tolerance; lists compare in order; sets in any order.
import type { Value } from './tasks.ts';

export type Ask = { key: string; label: string; type: 'number' | 'list' | 'set' | 'text'; unit?: string; tol?: number; relTol?: number };
export type FieldResult = { key: string; ok: boolean; expected: Value; got: string; note?: string };

const UNITS: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 };

/** "1,086", "8.2 µs", "2^12", "4 KB", "1.2e-7", "962 bytes" → number (KB/MB/GB/TB multiply when the expected unit is bytes). */
export function parseNum(raw: string, unit?: string): number | null {
  let s = raw.trim().toLowerCase().replace(/[,_\s]/g, '').replace(/[−–]/g, '-');
  if (s === 'trap') return -1; // a trapped access (relocation, protection, segmentation)
  if (/^0x[0-9a-f]+$/.test(s)) return parseInt(s, 16);
  const pow = /^(-?\d+(?:\.\d+)?)\^(-?\d+)$/.exec(s);
  if (pow) return Number(pow[1]) ** Number(pow[2]);
  const two = /^2\*\*(\d+)$/.exec(s);
  if (two) return 2 ** Number(two[1]);
  let mult = 1;
  const u = /^(-?[\d.]+(?:e[-+]?\d+)?)([a-zµ%]+)$/.exec(s);
  if (u) {
    s = u[1];
    if (unit === 'bytes' && UNITS[u[2].replace(/ytes?$/, '')] !== undefined) mult = UNITS[u[2].replace(/ytes?$/, '')];
  }
  if (!/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/.test(s)) return null;
  return Number(s) * mult;
}

export const parseList = (raw: string) => raw.split(/[\s,;→>]+/).map((x) => x.trim().toLowerCase()).filter(Boolean).map((x) => (x === 'trap' ? -1 : /^0x[0-9a-f]+$/.test(x) ? parseInt(x, 16) : Number(x.replace(/[−–]/g, '-'))));

export function check(asks: Ask[], expected: Record<string, Value>, inputs: Record<string, string>): FieldResult[] {
  return asks.map((a) => {
    const exp = expected[a.key];
    const got = (inputs[a.key] ?? '').trim();
    if (!got) return { key: a.key, ok: false, expected: exp, got, note: 'empty' };
    if (a.type === 'number') {
      const n = parseNum(got, a.unit);
      if (n === null) return { key: a.key, ok: false, expected: exp, got, note: 'not a number' };
      const e = exp as number;
      const ok = Math.abs(n - e) <= Math.max(a.tol ?? 0.01, (a.relTol ?? 0.005) * Math.abs(e)) + 1e-12;
      return { key: a.key, ok, expected: e, got };
    }
    if (a.type === 'list' || a.type === 'set') {
      const g = parseList(got);
      if (g.some((x) => Number.isNaN(x))) return { key: a.key, ok: false, expected: exp, got, note: 'use numbers separated by spaces or commas' };
      const e = exp as number[];
      const ok = a.type === 'list' ? g.length === e.length && g.every((x, i) => x === e[i]) : g.length === e.length && [...g].sort((x, y) => x - y).every((x, i) => x === [...e].sort((p, q) => p - q)[i]);
      return { key: a.key, ok, expected: e, got };
    }
    return { key: a.key, ok: got.toLowerCase() === String(exp).toLowerCase(), expected: exp, got };
  });
}

export const show = (v: Value) => (Array.isArray(v) ? v.join(', ') : typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v.toPrecision(6)).toString()) : v);
