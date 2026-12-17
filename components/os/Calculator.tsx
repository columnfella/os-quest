'use client';
// Floating exam calculator (GNOME Calculator look): expression line with mod / div / hex / log2, live result in
// dec, hex and binary, a div–mod splitter for page/offset and block/record questions, and a history.
// It floats over every screen and keeps its state when you move between lessons, labs and exams.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator as CalcIcon, X } from 'lucide-react';
import { divmod, evaluate, formats, tidy } from '@/lib/os/calc';

const KEY = 'osq-calc';
type Hist = { e: string; v: number }[];

const PAD: string[][] = [
  ['7', '8', '9', '÷', ' mod '],
  ['4', '5', '6', '×', ' div '],
  ['1', '2', '3', '−', '^'],
  ['0', '.', '(', ')', '+'],
  ['log2(', 'ceil(', 'floor(', '0x', 'ans'],
];

export default function Calculator({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState('');
  const [hist, setHist] = useState<Hist>([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [back, setBack] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); if (Array.isArray(s.hist)) setHist(s.hist); if (s.a) setA(s.a); if (s.b) setB(s.b); } catch { /* fresh */ }
    input.current?.focus();
  }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ hist: hist.slice(0, 30), a, b })); } catch { /* full */ } }, [hist, a, b]);

  const ans = hist[0]?.v ?? 0;
  const res = useMemo(() => evaluate(expr, ans), [expr, ans]);
  const value = 'value' in res ? res.value : null;

  const commit = () => {
    if (value === null) return;
    setHist((h) => [{ e: expr.trim(), v: tidy(value) }, ...h].slice(0, 30));
    setExpr(''); setBack(-1);
  };
  const press = (k: string) => {
    if (k === 'AC') setExpr('');
    else if (k === '⌫') setExpr((x) => x.slice(0, -1));
    else if (k === '=') commit();
    else setExpr((x) => x + k);
    input.current?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (expr) setExpr(''); else onClose(); }
    else if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); const i = Math.min(back + 1, hist.length - 1); setBack(i); setExpr(hist[i].e); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); const i = back - 1; setBack(Math.max(i, -1)); setExpr(i >= 0 ? hist[i].e : ''); }
  };

  const av = evaluate(a, ans), bv = evaluate(b, ans);
  const dm = 'value' in av && 'value' in bv ? divmod(av.value, bv.value) : null;
  const hex = (n: number) => '0x' + n.toString(16).toUpperCase();

  return (
    <section className="calc-win" aria-label="Calculator" onKeyDown={(e) => e.stopPropagation()}>
      <header className="calc-head">
        <CalcIcon size={14} /> <span>Calculator</span>
        <span className="calc-hint">mod · div · 0x · 4K · log2</span>
        <button className="calc-x" onClick={onClose} aria-label="Close the calculator" title="Close (Esc on an empty line)"><X size={12} strokeWidth={2.5} /></button>
      </header>

      <div className="calc-screen">
        <ul className="calc-hist">
          {hist.slice(0, 4).reverse().map((h, i) => (
            <li key={i} onClick={() => setExpr(h.e)} title="Click to edit again"><span>{h.e}</span><b>= {formats(h.v)[0].text}</b></li>
          ))}
        </ul>
        <input
          ref={input}
          className="calc-in"
          value={expr}
          onChange={(e) => { setExpr(e.target.value); setBack(-1); }}
          onKeyDown={onKey}
          placeholder="e.g. 0x2F3A mod 512"
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          aria-label="Expression"
        />
        <div className="calc-res" aria-live="polite">
          {value !== null ? formats(value).map((f) => (
            <span key={f.label} className={f.label === 'dec' ? 'calc-main' : ''}><small>{f.label}</small>{f.text}</span>
          )) : <span className="calc-err">{'error' in res ? res.error : ''}</span>}
        </div>
      </div>

      <div className="calc-pad">
        {PAD.flat().map((k) => (
          <button key={k} onClick={() => press(k)} className={/[0-9.]/.test(k) && k.length === 1 ? 'n' : 'o'}>{k.length > 1 ? k.trim().replace(/\($/, '') : k}</button>
        ))}
        <button className="o" onClick={() => press('AC')}>AC</button>
        <button className="o" onClick={() => press('⌫')}>⌫</button>
        <button className="eq" onClick={() => press('=')}>=</button>
      </div>

      <div className="calc-dm">
        <div className="calc-dm-row">
          <input value={a} onChange={(e) => setA(e.target.value)} placeholder="address / block / record" aria-label="Number to split" autoComplete="off" spellCheck={false} />
          <span>÷</span>
          <input value={b} onChange={(e) => setB(e.target.value)} placeholder="page size / sectors" aria-label="Divide by" autoComplete="off" spellCheck={false} />
        </div>
        {dm ? (
          <p className="calc-dm-out">
            <b>{('value' in av ? av.value : 0).toLocaleString('en-US')}</b> = <b className="q">{dm.q.toLocaleString('en-US')}</b> × {('value' in bv ? bv.value : 0).toLocaleString('en-US')} + <b className="r">{dm.r.toLocaleString('en-US')}</b>
            <br /><span className="q">div = {dm.q} ({hex(dm.q)})</span> · <span className="r">mod = {dm.r} ({hex(dm.r)})</span>
          </p>
        ) : <p className="calc-dm-out muted">Div–mod split: page = addr div size, offset = addr mod size. Works for CHS and records too (whole numbers).</p>}
      </div>
    </section>
  );
}
