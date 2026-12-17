'use client';
import { m } from 'framer-motion';
import { ListOrdered, Minus, Square, X, Calculator, CalendarDays, ChevronRight, GraduationCap, Moon, Settings, Star, Sun, SquareTerminal } from 'lucide-react';
import { useCourse, type Chapter } from '@/lib/course';
import { learnLessons } from '@/lessons';
import { labProgress, progressFrom } from '@/lib/progress';
import { useTheme } from '@/lib/theme';
import { levelInfo, type Game } from '@/lib/store';
import type { PanelId } from './Game';
import { Asset, Bar, Btn } from './ui';

export function TopBar({ g, openPanel, onHome }: { g: Game; openPanel: (p: PanelId) => void; onHome: () => void }) {
  const course = useCourse();
  const s = g.state;
  const lv = levelInfo(s.xp);
  const theme = useTheme();
  const dark = theme.shown === 'dark';
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="me-chip" onClick={() => { openPanel('profile'); }} title="Profile & badges">
          <span className="me-avatar">
            <Asset name={g.profile?.avatar ?? course.mascot} size={36} />
            <span className="lv-badge">{lv.level}</span>
          </span>
          <span className="me-name">
            <b>{g.profile?.name}</b>
            <small className="me-title">{lv.title}</small>
            <span className="lv-bar"><Bar value={lv.into / lv.span} height={5} color="var(--cyan)" /></span>
          </span>
        </button>
        <button className="brand" onClick={onHome} title="All chapters">{course.title}</button>
      </div>
      <div className="title-crumbs"><span>OS Concepts 10e</span><span>›</span><span>final</span></div>
    </header>
  );
}

export const chapterProgress = (g: Game, ch: Chapter) => progressFrom(g.state.lessons, ch);

/** One chapter as a GNOME Settings-style row: icon, title, subtitle, progress, chevron. */
function ChapterCard({ ch, g, onOpen }: { ch: Chapter; i: number; g: Game; onOpen: () => void }) {
  const p = chapterProgress(g, ch);
  const missed = ch.questionKeys.filter((k) => g.state.missed.includes(k)).length;
  const lab = labProgress(g.state.lessons, ch);
  const pct = p.total ? Math.round((100 * p.done) / p.total) : 0;
  return (
    <button className="adw-row ch-row" style={{ ['--c' as string]: ch.color }} onClick={() => { onOpen(); }}>
      <Asset name={ch.icon} size={40} className="ch-icon" />
      <span className="adw-row-text">
        <b>{ch.number !== null ? `${ch.number}. ` : ''}{ch.title}</b>
        {ch.tagline && <small>{ch.tagline}</small>}
        <span className="ch-meta">
          {lab.total > 0 && <span>{lab.solved}/{lab.total} labs</span>}
          <span>{ch.questionKeys.length} questions</span>
          <span><Star size={12} fill="currentColor" stroke="none" style={{ verticalAlign: -1 }} /> {p.stars}/{p.maxStars}</span>
          {missed > 0 && <span className="ch-missed">{missed} to review</span>}
        </span>
      </span>
      <span className="adw-row-suffix">
        <span className="adw-level" title={`${pct}% done`}><i style={{ width: `${pct}%` }} /></span>
        <small>{pct}%</small>
        <ChevronRight size={18} />
      </span>
    </button>
  );
}

export default function Home({ g, onOpen, openPanel, onFinal, onMock, onGuide }: { g: Game; onOpen: (chapterId: string) => void; openPanel: (p: PanelId) => void; onFinal?: () => void; onMock?: () => void; onGuide?: () => void }) {
  const course = useCourse();
  const s = g.state;
  const totalDone = course.allLessons.filter((l) => s.lessons[l.id]?.done).length;
  return (
    <main className="home">
      <div className="col-main">
        <div className="home-head">
          <h1>Welcome back, {g.profile?.name}</h1>
          <p>{course.subtitle || course.tagline}</p>
        </div>
        {course.finalExam && onFinal && (
          <section className="exam-card final-card">
            <span className="final-ico"><GraduationCap size={26} /></span>
            <div className="exam-card-text">
              <h2>{course.finalExam.title}</h2>
              <p>{course.finalExam.blurb}</p>
              {course.finalExam.when && <small><CalendarDays size={13} style={{ verticalAlign: -2 }} /> {course.finalExam.when}</small>}
            </div>
            <div className="exam-card-actions">
              <Btn variant="primary" onClick={() => { onFinal(); }}><GraduationCap size={18} /> Start final exam</Btn>
              {onMock && <Btn variant="secondary" onClick={onMock} title="Mock V3, V4 and V1/V2 (reconstructed) calculation questions, with new numbers"><GraduationCap size={18} /> Mock final papers</Btn>}
              {onGuide && <Btn variant="secondary" onClick={onGuide} title="What to study first, by priority"><ListOrdered size={18} /> Priority study guide</Btn>}
            </div>
          </section>
        )}
        <h4 className="adw-group-title">Chapters</h4>
        <div className="adw-list">
          {course.chapters.map((ch, i) => <ChapterCard key={ch.id} ch={ch} i={i} g={g} onOpen={() => onOpen(ch.id)} />)}
        </div>
        {course.chapters.length === 0 && <p className="lb-empty">No chapters yet. Add JSON files to content/chapters/.</p>}
      </div>
      <aside className="side">
        <button className="card term-card" onClick={() => { openPanel('terminal'); }}>
          <span className="mini-term-head" aria-hidden><span className="win-ctl"><span><Minus size={9} strokeWidth={3} /></span><span><Square size={7} strokeWidth={3} /></span><span className="close"><X size={9} strokeWidth={3} /></span></span><b>student@os-quest: ~</b></span>
          <span className="term-card-screen" aria-hidden>
            <span><i>student@os-quest:~$</i> pagerep lru 3 7 0 1 2 0 3</span>
            <span><i>student@os-quest:~$</i> disk scan 53 199 down 98 183 37</span>
            <span className="cursor"><i>student@os-quest:~$</i> </span>
          </span>
          <b>Open Terminal</b>
          <small>Run the page-replacement, disk-scheduling, paging and file-system simulators on your own numbers.</small>
        </button>
        <div className="card">
          <h3>OS Lab</h3>
          {(() => {
            const all = course.chapters.flatMap((c) => c.labs.map((l) => ({ l, done: !!s.lessons[`lab:${c.id}/${l.id}`]?.done })));
            return (
              <>
                <p className="muted">{all.filter((x) => x.done).length} of {all.length} exercises solved</p>
                <div className="lab-diffs">
                  {Object.keys(course.difficulties).map((d) => {
                    const of = all.filter((x) => x.l.difficulty === d);
                    if (!of.length) return null;
                    const dd = course.diff(d);
                    return (
                      <div key={d} className="lab-diff-row">
                        <span style={{ color: dd.color }}>{dd.label}</span>
                        <Bar value={of.filter((x) => x.done).length / of.length} height={6} color={dd.color} />
                        <small>{of.filter((x) => x.done).length}/{of.length}</small>
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </div>
        <div className="card">
          <div className="card-row">
            <Asset name="hundred_points_3d.png" size={44} />
            <div style={{ flex: 1 }}>
              <h3>Daily target</h3>
              <p className="muted">{Math.min(s.todayXp, s.dailyGoal)} / {s.dailyGoal} XP today</p>
            </div>
          </div>
          <Bar value={s.todayXp / s.dailyGoal} height={8} color="var(--yellow)" />
          <div className="card-row" style={{ marginTop: 4 }}>
            <Asset name="trophy_3d.png" size={44} />
            <div style={{ flex: 1 }}>
              <h3>Course progress</h3>
              <p className="muted">{totalDone} of {course.allLessons.length} quiz sets · {s.achievements.length} badges</p>
            </div>
          </div>
          <Bar value={course.allLessons.length ? totalDone / course.allLessons.length : 0} height={8} color="var(--green)" />
        </div>
      </aside>
    </main>
  );
}
