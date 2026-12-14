'use client';
// The os shell: type commands that run the OS simulators (lib/os/shell.ts) on your own numbers. Full screen or docked
// (Ctrl+`). No autocomplete: ↑/↓ walk your history, Ctrl+L clears.
import { ArrowLeft, Eraser } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { HELP, shell } from '@/lib/os/shell';
import { Btn } from '../ui';

type Line = { kind: 'input' | 'out' | 'error' | 'info'; text: string };
const PROMPT = 'student@os-quest:~$ ';

export function Shell({ user, onBack, docked }: { user: string; onBack?: () => void; docked?: boolean }) {
  const [lines, setLines] = useState<Line[]>([{ kind: 'info', text: 'OS Quest shell. Every command runs the same simulators the OS Lab grades with.\nType help for the commands. Try: pagerep lru 3 7 0 1 2 0 3 0 4 2 3 0 3 2' }]);
  const [input, setInput] = useState('');
  const history = useRef<string[]>([]);
  const hpos = useRef(-1);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const HKEY = `osq-history-${user.toLowerCase()}`;
  useEffect(() => { try { history.current = JSON.parse(localStorage.getItem(HKEY) || '[]'); } catch { /* noop */ } }, [HKEY]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [lines]);

  const run = (raw: string) => {
    const out: Line[] = [{ kind: 'input', text: raw }];
    if (raw.trim() === 'clear') { setLines([]); setInput(''); return; }
    try {
      const r = raw.trim() === 'help' ? HELP : shell(raw);
      if (r) out.push({ kind: 'out', text: r });
    } catch (e) { out.push({ kind: 'error', text: `error: ${(e as Error).message}` }); }
    if (raw.trim()) {
      history.current = [...history.current.filter((h) => h !== raw), raw].slice(-200);
      try { localStorage.setItem(HKEY, JSON.stringify(history.current)); } catch { /* noop */ }
    }
    hpos.current = -1;
    setLines((x) => [...x, ...out]);
    setInput('');
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); run(input); return; }
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); setLines([]); return; }
    const h = history.current;
    if (e.key === 'ArrowUp' && h.length) { e.preventDefault(); hpos.current = hpos.current < 0 ? h.length - 1 : Math.max(0, hpos.current - 1); setInput(h[hpos.current]); }
    if (e.key === 'ArrowDown' && hpos.current >= 0) { e.preventDefault(); hpos.current++; if (hpos.current >= h.length) { hpos.current = -1; setInput(''); } else setInput(h[hpos.current]); }
  };

  return (
    <main className={docked ? 'term-dock-body' : 'term-page'}>
      {!docked && (
        <div className="term-top">
          {onBack && <button className="back-btn" onClick={onBack}><ArrowLeft size={18} strokeWidth={3} /> Close</button>}
          <h1>Terminal <small>student@os-quest: ~</small></h1>
          <span className="term-tools"><Btn variant="secondary" onClick={() => setLines([])}><Eraser size={16} /> Clear</Btn></span>
        </div>
      )}
      <div className="terminal" ref={box} onClick={() => { if (!window.getSelection()?.toString()) field.current?.focus(); }}>
        {lines.map((l, i) => (l.kind === 'input' ? <pre key={i} className="t-in"><span className="t-prompt">{PROMPT}</span>{l.text}</pre> : <pre key={i} className={`out-${l.kind === 'out' ? 'table' : l.kind}`}>{l.text}</pre>))}
        <div className="t-line">
          <span className="t-prompt">{PROMPT}</span>
          <input ref={field} className="t-field" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} autoFocus spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off" aria-label="os shell input" />
        </div>
      </div>
      {!docked && <p className="term-help muted small">Enter runs · ↑/↓ history · Ctrl+L clear · <code>help</code> lists the commands</p>}
    </main>
  );
}

export default Shell;
