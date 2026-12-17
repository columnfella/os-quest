'use client';
// The IDE frame (VS Code × JetBrains): activity bar on the left, status bar at the bottom, and a dockable terminal
// panel (Ctrl+`) that runs separate commands on the player's own copy of the database from any screen.
import { BookOpen, Calculator, ChevronLeft, Grip, HardDrive, Menu, Minus, Moon, PanelBottom, Square, Sun, Terminal as TermIcon, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { BatteryFull, Power, Volume2, Wifi } from 'lucide-react';
import { useCourse } from '@/lib/course';
import { levelInfo, type Game } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const Terminal = dynamic(() => import('./os/Shell'), { ssr: false, loading: () => <p className="out-empty"><span className="spinner small" /> Starting the shell…</p> });

export type ActivityId = 'home' | 'reference' | 'terminal' | 'dock' | 'calc' | 'profile' | 'settings';

/** The Ubuntu dock: app icons with an orange dot on the running one. */
export function ActivityBar({ active, side, dock, calc, onPick }: { active: ActivityId | null; side: boolean; dock: boolean; calc?: boolean; onPick: (id: ActivityId) => void }) {
  const App = ({ id, label, tile, children, on }: { id: ActivityId; label: string; tile: string; children: React.ReactNode; on?: boolean }) => (
    <button className={`ab-item ${on ?? active === id ? 'on' : ''}`} onClick={() => onPick(id)} aria-label={label} title={label}>
      <span className={`dock-tile ${tile}`}>{children}</span>
    </button>
  );
  return (
    <nav className="activity-bar" aria-label="Dock">
      <App id="home" label="OS Quest: chapters" tile="t-files"><HardDrive size={26} strokeWidth={1.8} /></App>
      <App id="terminal" label="Terminal (full screen)" tile="t-term"><span className="t-glyph">&gt;_</span></App>
      <App id="dock" label="Terminal panel (Ctrl+`)" tile="t-panel" on={dock}><PanelBottom size={24} strokeWidth={1.8} /></App>
      <App id="calc" label="Calculator (mod, div, hex, log2)" tile="t-calc" on={calc}><Calculator size={24} strokeWidth={1.8} /></App>
      <App id="reference" label="Reference sheet" tile="t-help" on={side}><BookOpen size={24} strokeWidth={1.8} /></App>
      <span className="ab-spacer" />
      <App id="settings" label="Settings" tile="t-apps"><Grip size={24} strokeWidth={2} /></App>
    </nav>
  );
}

const initials = (n?: string) => (n ?? '?').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** libadwaita header bar: back, centred title, user and menu buttons, window controls. */
export function HeaderBar({ g, title, subtitle, onBack, onProfile, onMenu }: { g: Game; title: string; subtitle?: string; onBack?: () => void; onProfile: () => void; onMenu: () => void }) {
  const theme = useTheme();
  const dark = theme.shown === 'dark';
  const lv = levelInfo(g.state.xp);
  return (
    <header className="adw-headerbar">
      <div className="hb-start">
        {onBack && <button className="hb-btn" onClick={onBack} aria-label="Back" title="Back"><ChevronLeft size={18} /></button>}
      </div>
      <div className="hb-title"><b>{title}</b>{subtitle && <small>{subtitle}</small>}</div>
      <div className="hb-end">
        <button className="hb-btn hb-user" onClick={onProfile} title={`${g.profile?.name} · level ${lv.level}, ${lv.title}`} aria-label="Profile and badges">
          <span className="adw-avatar">{initials(g.profile?.name)}</span>
        </button>
        <button className="hb-btn" onClick={() => theme.setMode(dark ? 'light' : 'dark')} aria-label={dark ? 'Light style' : 'Dark style'} title={dark ? 'Light style' : 'Dark style'}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
        <button className="hb-btn" onClick={onMenu} aria-label="Main menu" title="Main menu"><Menu size={16} /></button>
        <span className="win-ctl" aria-hidden>
          <span><Minus size={12} strokeWidth={2.5} /></span>
          <span><Square size={9} strokeWidth={2.5} /></span>
          <span className="close"><X size={12} strokeWidth={2.5} /></span>
        </span>
      </div>
    </header>
  );
}

/** GNOME-style top bar: Activities, the clock, system indicators. */
export function TopPanel({ onActivities }: { onActivities: () => void }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(id); }, []);
  return (
    <div className="gnome-top" role="banner">
      <button className="gt-activities" onClick={onActivities}>Activities</button>
      <span className="gt-clock">{now ? now.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span>
      <span className="gt-sys" aria-hidden><Wifi size={14} /><Volume2 size={14} /><BatteryFull size={16} /><Power size={14} /></span>
    </div>
  );
}

export function StatusBar({ g, where, onDock }: { g: Game; where: string; onDock: () => void }) {
  const course = useCourse();
  const s = g.state;
  const lv = levelInfo(s.xp);
  const labs = course.chapters.flatMap((c) => c.labs.map((l) => `lab:${c.id}/${l.id}`));
  const solved = labs.filter((k) => s.lessons[k]?.done).length;
  return (
    <footer className="status-bar">
      <span className="sb-item sb-conn" title="Simulators run in this browser tab"><i className="sb-dot" /> OS Quest · simulators</span>
      <span className="sb-item">{g.profile?.name}</span>
      <span className="sb-item sb-where">{where}</span>
      <span className="sb-spacer" />
      <span className="sb-item" title={`${lv.into}/${lv.span} XP to the next level`}>Lv {lv.level} · {lv.title}</span>
      <span className="sb-item">{s.xp} XP</span>
      <span className="sb-item" title="Day streak">streak {s.streak}</span>
      <span className="sb-item" title="Coins (spend on quiz hints)">coins {s.gems}</span>
      <span className="sb-item">labs {solved}/{labs.length}</span>
      <button className="sb-item sb-btn" onClick={onDock} title="Toggle terminal panel (Ctrl+`)">Terminal</button>
    </footer>
  );
}

export function TerminalDock({ user, onClose }: { user: string; onClose: () => void }) {
  return (
    <section className="term-dock" aria-label="Terminal panel">
      <div className="term-dock-head">
        <span className="tdh-title"><TermIcon size={14} /> student@os-quest: ~</span>
        <span className="sb-spacer" />
        <span className="tdh-hint">type help for the commands</span>
        <button className="tdh-close" onClick={onClose} aria-label="Close the terminal panel" title="Close (Ctrl+`)"><X size={12} strokeWidth={2.5} /></button>
      </div>
      <Terminal user={user} docked />
    </section>
  );
}
