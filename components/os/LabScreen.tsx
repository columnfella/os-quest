'use client';
// One OS Lab exercise, LeetCode style: the problem and hints on the left; your answers on the right. Check compares
// every field with what the real algorithm computes (lib/os/tasks.ts), then shows the diagram of each step and the
// worked solution with the actual numbers. Nothing is revealed before you try.
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Dices, Lightbulb, Send, SquareTerminal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { labKey, loadLabs, useCourse, type Chapter, type LabExercise, type LabMeta } from '@/lib/course';
import { check, show, type FieldResult } from '@/lib/os/grade';
import { solve } from '@/lib/os/tasks';
import { mockById, rng } from '@/lib/os/mock';
import type { Game } from '@/lib/store';
import type { LearnLesson } from '@/lib/learn';
import { learnLessons } from '@/lessons';
import { lessonForLab } from '@/lib/os/labLessons';
import { Btn } from '../ui';
import { DiffPill } from './LabList';
import { Prose } from './common';
import { Diagram } from './Viz';

type LeftTab = 'problem' | 'solution';
/** Stars: 3 = all right on the first check without hints, 2 = within three checks and at most one hint, else 1. */
const starsFor = (checks: number, hints: number) => (checks <= 1 && hints === 0 ? 3 : checks <= 3 && hints <= 1 ? 2 : 1);

/** Mock-final paper mode: prev/next follow the paper; `fresh` opens every problem with new numbers. */
export type Paper = { sequence: LabMeta[]; label: string; fresh: boolean };

export default function LabScreen({ g, chapter, meta, onExit, onOpen, paper, onLearn }: { g: Game; chapter: Chapter; meta: LabMeta; onExit: () => void; onOpen: (l: LabMeta) => void; paper?: Paper; onLearn?: (l: LearnLesson) => void }) {
  const lesson = useMemo(() => { const slug = lessonForLab(meta.id); return slug ? learnLessons(chapter.id).find((x) => x.id.endsWith('/' + slug)) : undefined; }, [meta.id, chapter.id]);
  const lessonDone = !!(lesson && g.state.lessons[lesson.id]?.done);
  const course = useCourse();
  const [base, setEx] = useState<LabExercise | null>(null);
  const [seed, setSeed] = useState(0); // 0 = the mock's own numbers; otherwise a generated variant
  const ex = useMemo(() => { if (!base || !base.mock || !seed) return base; const g = mockById(base.mock); return g ? { ...base, ...g.make(rng(seed)) } : base; }, [base, seed]);
  const [loadErr, setLoadErr] = useState(false);
  const key = labKey(chapter.id, meta.id);
  const user = g.profile?.name.toLowerCase() ?? 'anon';
  const DKEY = `osq-draft-${user}-${key}`;
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [left, setLeft] = useState<LeftTab>('problem');
  const [results, setResults] = useState<FieldResult[] | null>(null);
  const [checks, setChecks] = useState(0);
  const [hintsShown, setHintsShown] = useState(0);
  const [reveal, setReveal] = useState(false);
  const prog = g.state.lessons[key];
  const solved = !!prog?.done;
  const sol = useMemo(() => (ex ? solve(ex.task) : null), [ex]);

  useEffect(() => {
    let alive = true;
    setEx(null); setSeed(0); setResults(null); setChecks(0); setHintsShown(0); setReveal(false); setLeft('problem');
    loadLabs(chapter.id).then((all) => {
      if (!alive) return;
      const e = all[key];
      if (!e) { setLoadErr(true); return; }
      setEx(e);
      if (paper?.fresh && e.mock) { setSeed(Date.now() % 2147483647 || 1); setInputs({}); return; }
      try { setInputs(JSON.parse(localStorage.getItem(DKEY) || '{}')); } catch { setInputs({}); }
    }).catch(() => alive && setLoadErr(true));
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id, key, DKEY]);
  useEffect(() => { try { if (ex) localStorage.setItem(DKEY, JSON.stringify(inputs)); } catch { /* noop */ } }, [inputs, DKEY, ex]);

  const submit = () => {
    if (!ex || !sol) return;
    const n = checks + 1;
    setChecks(n);
    const r = check(ex.ask, sol.answers, inputs);
    setResults(r);
    const ok = r.every((x) => x.ok);
    const stars = starsFor(n, hintsShown + (reveal ? 3 : 0));
    const xp = course.diff(ex.difficulty).xp * 2;
    g.update((s) => {
      const prev = s.lessons[key];
      if (!ok) return { ...s, lessons: { ...s.lessons, [key]: { done: prev?.done ?? false, stars: prev?.stars ?? 0, bestAcc: prev?.bestAcc ?? 0, plays: (prev?.plays ?? 0) + 1 } } };
      const first = !prev?.done;
      const gain = first ? xp : 0;
      return { ...s, xp: s.xp + gain, todayXp: s.todayXp + gain, gems: s.gems + (first ? 10 : 0), lessons: { ...s.lessons, [key]: { done: true, stars: Math.max(prev?.stars ?? 0, stars), bestAcc: 1, plays: (prev?.plays ?? 0) + 1 } } };
    });
  };

  const list = paper?.sequence ?? chapter.labs;
  const idx = list.findIndex((l) => l.key === meta.key);
  const prev = list[idx - 1], next = list[idx + 1];
  const allOk = !!results && results.every((r) => r.ok);
  const canSee = solved || reveal || allOk;

  if (loadErr) return <main className="lab"><button className="back-btn" onClick={onExit}><ArrowLeft size={18} strokeWidth={3} /> Back</button><p>Couldn&apos;t load this exercise. Check your connection and try again.</p></main>;

  return (
    <main className="lab" style={{ ['--c' as string]: chapter.color }}>
      <div className="lab-top">
        <button className="back-btn" onClick={onExit}><ArrowLeft size={18} strokeWidth={3} /> {paper ? paper.label : chapter.title}</button>
        <span className="lab-nav">
          <button className="icon-btn" disabled={!prev} onClick={() => prev && onOpen(prev)} aria-label="Previous exercise" title={prev?.title}><ChevronLeft size={20} /></button>
          <span className="muted small">{paper ? `${paper.label} · ` : ''}{idx + 1} / {list.length}</span>
          <button className="icon-btn" disabled={!next} onClick={() => next && onOpen(next)} aria-label="Next exercise" title={next?.title}><ChevronRight size={20} /></button>
        </span>
      </div>
      <div className="lab-split">
        <section className="lab-left card">
          <div className="lab-tabs" role="tablist">
            <button role="tab" aria-selected={left === 'problem'} className={left === 'problem' ? 'on' : ''} onClick={() => setLeft('problem')}>Description</button>
            <button role="tab" aria-selected={left === 'solution'} className={left === 'solution' ? 'on' : ''} onClick={() => setLeft('solution')}>Solution</button>
          </div>
          {!ex || !sol ? <span className="spinner" /> : left === 'problem' ? (
            <div className="lab-desc">
              <h1>{idx + 1}. {ex.title}</h1>
              <div className="lab-tags"><DiffPill k={ex.difficulty} /><span className="tag">{ex.section}</span>{ex.source && <span className="tag">{seed ? `variant of ${ex.source}` : ex.source}</span>}{solved && <span className="tag ok">Solved {'★'.repeat(prog?.stars ?? 0)}</span>}</div>
              {lesson && onLearn && (
                <button className={`learn-first ${lessonDone ? 'done' : ''}`} onClick={() => onLearn(lesson)}>
                  <BookOpen size={16} /> <span><b>{lessonDone ? 'Lesson (done): ' : 'Learn first: '}</b>{lesson.title}</span><span className="lf-go">{lessonDone ? 'review' : `${lesson.minutes} min →`}</span>
                </button>
              )}
              {ex.mock && (
                <div className="variant-row">
                  <Btn variant="secondary" onClick={() => { setSeed(Date.now() % 2147483647 || 1); setInputs({}); setResults(null); setChecks(0); setReveal(false); }}><Dices size={16} /> New numbers</Btn>
                  {seed !== 0 && <button className="link-btn" onClick={() => { setSeed(0); setInputs({}); setResults(null); setChecks(0); }}>Back to the mock's numbers</button>}
                </div>
              )}
              <Prose text={ex.prompt} />
              {ex.hints.length > 0 && (
                <div className="lab-hints">
                  {ex.hints.slice(0, hintsShown).map((h, i) => <div key={i} className="hint-card"><b>Hint {i + 1}</b><Prose text={h} /></div>)}
                  {hintsShown < ex.hints.length && <Btn variant="secondary" onClick={() => setHintsShown((n) => n + 1)}><Lightbulb size={16} /> Show hint {hintsShown + 1}/{ex.hints.length}{!solved ? ' (lowers stars)' : ''}</Btn>}
                </div>
              )}
            </div>
          ) : (
            <div className="lab-desc">
              {canSee ? (
                <>
                  <h3>Worked solution</h3>
                  <ol className="steps">{sol.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                  {ex.explanation && <><h3>Why</h3><Prose text={ex.explanation} /></>}
                  <h3>Try your own numbers</h3>
                  <p className="small muted">In the os shell (Ctrl+` or the terminal icon):</p>
                  <pre className="prose-code">{sol.command}</pre>
                </>
              ) : (
                <div className="center-col">
                  <p>Get every field right to unlock the worked solution.</p>
                  {checks >= 2 ? <Btn variant="ghost" onClick={() => setReveal(true)}>Show it anyway (1 star max)</Btn> : <p className="muted small">After two checks you can reveal it.</p>}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="lab-right">
          <form className="card lab-editor" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <div className="lab-editor-head"><span className="muted small">Your answers</span></div>
            {ex?.ask.map((a) => {
              const r = results?.find((x) => x.key === a.key);
              return (
                <label key={a.key} className={`ans-row ${r ? (r.ok ? 'ok' : 'bad') : ''}`}>
                  <span>{a.label}{a.type === 'list' ? ' (in order)' : a.type === 'set' ? ' (any order)' : ''}</span>
                  <input
                    value={inputs[a.key] ?? ''}
                    onChange={(e) => setInputs((x) => ({ ...x, [a.key]: e.target.value }))}
                    inputMode={a.type === 'number' ? 'decimal' : 'text'}
                    autoComplete="off" autoCorrect="off" spellCheck={false}
                    placeholder={a.type === 'number' ? (a.unit ? `number (${a.unit})` : 'number') : 'e.g. 7 0 1'}
                  />
                  {r && <small>{r.ok ? '✓' : r.note ? `✗ ${r.note}` : '✗'}{!r.ok && canSee ? ` expected ${show(r.expected)}` : ''}</small>}
                </label>
              );
            })}
            <div className="lab-actions">
              <span className="muted small">Enter checks · units and commas are fine (4 KB, 1,086)</span>
              <Btn variant="primary" type="submit" disabled={!ex}><Send size={16} /> Check</Btn>
            </div>
          </form>
          <div className="card lab-out">
            <div className="lab-tabs"><button className="on">Diagram</button></div>
            {!results ? (
              <p className="out-empty">Check your answers to see the diagram of every step the algorithm takes.</p>
            ) : (
              <div className={`verdict ${allOk ? 'ok' : 'bad'}`}>
                <h2>{allOk ? 'Accepted' : `${results.filter((r) => r.ok).length} of ${results.length} correct`}</h2>
                {allOk && <p>Every value matches the simulation.{checks === 1 && hintsShown === 0 ? ' First try, no hints!' : ''}</p>}
                {ex && (allOk || canSee || checks >= 2) ? <Diagram task={ex.task} /> : <p className="small muted">Fix the fields marked ✗ and check again: from the second check on, the diagram of every step appears here.</p>}
                {allOk && (
                  <div className="verdict-next">
                    <Btn variant="secondary" onClick={() => setLeft('solution')}>See the worked solution</Btn>
                    {next && <Btn variant="gold" onClick={() => onOpen(next)}>Next exercise <ChevronRight size={16} /></Btn>}
                  </div>
                )}
                {!allOk && checks >= 2 && <p className="small muted"><SquareTerminal size={13} /> Follow the diagram step by step, or try other numbers in the os shell.</p>}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
