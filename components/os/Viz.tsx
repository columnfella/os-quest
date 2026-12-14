'use client';
// Diagrams of what an algorithm did, drawn from the simulators' own output (lib/os/sim.ts): the frame table of a
// page-replacement run, the head path of a disk schedule, holes filled by contiguous allocation, the bit fields of an
// address, RAID stripes, and the pointer tree of an inode.
import * as sim from '@/lib/os/sim';
import type { Task } from '@/lib/os/tasks';

export function PageTable({ algo, frames, refs }: { algo: sim.PageAlgo; frames: number; refs: number[] }) {
  const r = sim.pageReplace(algo, frames, refs);
  return (
    <figure className="osv">
      <figcaption><b>{algo}</b>, {frames} frames: <b>{r.faults}</b> faults, {r.hits} hits ({((r.hits / refs.length) * 100).toFixed(1)}% hit ratio)</figcaption>
      <div className="pr-scroll">
        <table className="pr-table">
          <thead><tr><th>ref</th>{r.steps.map((s, i) => <th key={i}>{s.ref}</th>)}</tr></thead>
          <tbody>
            {Array.from({ length: frames }, (_, f) => (
              <tr key={f}>
                <th>F{f}</th>
                {r.steps.map((s, i) => {
                  const v = s.frames[f];
                  const isNew = s.fault && v === s.ref && (i === 0 || r.steps[i - 1].frames[f] !== v);
                  return <td key={i} className={`${isNew ? 'new' : ''} ${v === null ? 'empty' : ''}`}>{v ?? ''}{algo === 'CLOCK' && s.refBits && v !== null ? <sup>{s.refBits[f]}</sup> : null}</td>;
                })}
              </tr>
            ))}
            <tr className="pr-fault"><th>fault</th>{r.steps.map((s, i) => <td key={i}>{s.fault ? '●' : ''}</td>)}</tr>
            <tr className="pr-victim"><th>out</th>{r.steps.map((s, i) => <td key={i}>{s.victim ?? ''}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <p className="small muted">Highlighted cell = page loaded on a fault; "out" = page evicted.{algo === 'CLOCK' ? ' Superscript = reference bit.' : ''}</p>
    </figure>
  );
}

export function DiskPath({ algo, head, queue, max, dir }: { algo: sim.DiskAlgo; head: number; queue: number[]; max: number; dir: 'up' | 'down' }) {
  const r = sim.diskSchedule(algo, head, queue, max, dir);
  const W = 560, H = Math.max(140, 26 * r.path.length + 30), pad = 24;
  const x = (c: number) => pad + (c / max) * (W - 2 * pad);
  const y = (i: number) => 24 + i * 26;
  return (
    <figure className="osv">
      <figcaption><b>{algo}</b> from {head}: total head movement <b>{r.movement}</b> cylinders</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="disk-svg" role="img" aria-label={`Head path ${r.path.join(' to ')}`}>
        <line x1={pad} x2={W - pad} y1={12} y2={12} className="axis" />
        {[0, Math.round(max / 4), Math.round(max / 2), Math.round((3 * max) / 4), max].map((c) => <g key={c}><line x1={x(c)} x2={x(c)} y1={8} y2={16} className="axis" /><text x={x(c)} y={6} className="tick">{c}</text></g>)}
        {queue.map((c, i) => <line key={`q${i}`} x1={x(c)} x2={x(c)} y1={16} y2={H - 4} className="req" />)}
        <polyline points={r.path.map((c, i) => `${x(c)},${y(i)}`).join(' ')} className="path" />
        {r.path.map((c, i) => <g key={i}><circle cx={x(c)} cy={y(i)} r={3.5} className={queue.includes(c) || i === 0 ? 'pt' : 'pt end'} /><text x={x(c) + 6} y={y(i) + 4} className="lbl">{c}</text></g>)}
      </svg>
      <p className="small muted">Time goes down; dashed lines are the queued requests. Grey points are the end of the disk (SCAN, C-SCAN).</p>
    </figure>
  );
}

export function AllocBars({ fit, holes, requests }: { fit: sim.Fit; holes: number[]; requests: number[] }) {
  const r = sim.allocate(fit, holes, requests);
  const max = Math.max(...holes);
  return (
    <figure className="osv">
      <figcaption><b>{fit}-fit</b>: {requests.length - r.unplaced.length} of {requests.length} requests placed</figcaption>
      <div className="alloc">
        {holes.map((h, i) => {
          const into = requests.map((q, j) => (r.placed[j] === i ? q : 0)).filter(Boolean);
          return (
            <div key={i} className="alloc-row">
              <span className="alloc-lbl">hole {i + 1}: {h}</span>
              <span className="alloc-bar" style={{ width: `${(h / max) * 100}%` }}>
                {into.map((q, k) => <span key={k} className="alloc-used" style={{ width: `${(q / h) * 100}%` }} title={`request ${q}`}>{q}</span>)}
                <span className="alloc-free">{r.holes[i]}</span>
              </span>
            </div>
          );
        })}
      </div>
      {r.unplaced.length > 0 && <p className="small bad-text">Not placed (no hole large enough): {r.unplaced.join(', ')}</p>}
    </figure>
  );
}

function Bits({ fields }: { fields: { label: string; bits: number; value?: number; tone: string }[] }) {
  const total = fields.reduce((a, f) => a + f.bits, 0);
  return (
    <div className="bitfield">
      {fields.map((f, i) => (
        <div key={i} className={`bf ${f.tone}`} style={{ flexGrow: Math.max(f.bits, 2) }}>
          <b>{f.label}</b>
          <span>{f.bits} bit{f.bits === 1 ? '' : 's'}{f.value !== undefined ? ` · ${f.value}` : ''}</span>
        </div>
      ))}
      <small className="bf-total">{total} bits</small>
    </div>
  );
}

export function Diagram({ task }: { task: Task }) {
  switch (task.kind) {
    case 'computed': return task.show ? <Diagram task={task.show} /> : null;
    case 'pagerep': return <PageTable algo={task.algo} frames={task.frames} refs={task.refs} />;
    case 'disk': return <DiskPath algo={task.algo} head={task.head} queue={task.queue} max={task.max} dir={task.dir} />;
    case 'alloc': return <AllocBars fit={task.fit} holes={task.holes} requests={task.requests} />;
    case 'translate': {
      const r = sim.translate(task.addr, task.pageSize, task.table);
      const ob = Math.round(Math.log2(task.pageSize));
      return (
        <figure className="osv">
          <figcaption>Logical address <b>{task.addr}</b> → {r.fault ? 'page fault' : <>physical <b>{r.physical}</b></>}</figcaption>
          <Bits fields={[{ label: 'page p', bits: Math.max(1, Math.ceil(Math.log2(task.table.length))), value: r.page, tone: 'b1' }, { label: 'offset d', bits: ob, value: r.offset, tone: 'b2' }]} />
          <table className="pt-table"><thead><tr><th>page</th>{task.table.map((_, i) => <th key={i} className={i === r.page ? 'hl' : ''}>{i}</th>)}</tr></thead>
            <tbody><tr><th>frame</th>{task.table.map((f, i) => <td key={i} className={i === r.page ? 'hl' : ''}>{f === null ? 'i' : f}</td>)}</tr></tbody></table>
          {!r.fault && <Bits fields={[{ label: 'frame f', bits: Math.max(1, Math.ceil(Math.log2(Math.max(...task.table.map((f) => f ?? 0)) + 1))), value: r.frame ?? 0, tone: 'b3' }, { label: 'offset d', bits: ob, value: r.offset, tone: 'b2' }]} />}
        </figure>
      );
    }
    case 'paging-bits': {
      const r = sim.pagingBits(task.logical, task.physical, task.pageSize, task.entry ?? 4);
      return (
        <figure className="osv">
          <figcaption>Logical address</figcaption>
          <Bits fields={[{ label: 'page number', bits: r.pageBits, tone: 'b1' }, { label: 'offset', bits: r.offsetBits, tone: 'b2' }]} />
          <figcaption>Physical address</figcaption>
          <Bits fields={[{ label: 'frame number', bits: r.frameBits, tone: 'b3' }, { label: 'offset', bits: r.offsetBits, tone: 'b2' }]} />
        </figure>
      );
    }
    case 'two-level': {
      const r = sim.twoLevel(task.bits, task.pageSize, task.entry);
      return <figure className="osv"><figcaption>Two-level (forward-mapped) address</figcaption><Bits fields={[{ label: 'p1 outer', bits: r.outer, tone: 'b1' }, { label: 'p2 inner', bits: r.inner, tone: 'b3' }, { label: 'offset d', bits: r.offset, tone: 'b2' }]} /></figure>;
    }
    case 'raid': {
      const n = task.disks;
      const kind = (d: number, s: number) => (task.level === 0 ? 'data' : task.level === 1 ? 'data' : task.level === 5 ? (d === (n - 1 - (s % n)) ? 'par' : 'data') : task.level === 6 ? (d === (n - 1 - (s % n)) || d === ((n - s % n) % n) ? 'par' : 'data') : 'data');
      return (
        <figure className="osv">
          <figcaption>RAID {task.level === 10 ? '1+0' : task.level}: {n} disks{task.level === 1 ? ' (mirrors)' : task.level === 10 ? ' (mirrored pairs, striped)' : ''}</figcaption>
          <div className="raid">
            {Array.from({ length: n }, (_, d) => (
              <div key={d} className="raid-disk"><small>disk {d}</small>
                {Array.from({ length: 4 }, (_, s) => <span key={s} className={kind(d, s)}>{kind(d, s) === 'par' ? 'P' : task.level === 1 ? `B${s}` : task.level === 10 ? `B${s * (n / 2) + Math.floor(d / 2)}` : 'D'}</span>)}
              </div>
            ))}
          </div>
          <p className="small muted">{task.level === 5 ? 'Parity (P) rotates across the disks.' : task.level === 6 ? 'Two parity blocks per stripe (P+Q).' : task.level === 0 ? 'Striping only: no redundancy.' : 'Each block stored twice.'}</p>
        </figure>
      );
    }
    case 'inode': {
      const per = task.blockSize / task.ptr;
      const rows = [['direct', task.direct], ['single indirect', task.single * per], ['double indirect', task.double * per ** 2], ['triple indirect', task.triple * per ** 3]] as const;
      const total = rows.reduce((a, r) => a + r[1], 0);
      return (
        <figure className="osv">
          <figcaption>Blocks reachable from the inode ({per} pointers per block)</figcaption>
          <div className="inode">{rows.map(([l, b]) => <div key={l}><span>{l}</span><b>{b.toLocaleString('en-US')}</b><span className="bar"><span style={{ width: `${Math.max(1, Math.log2(b + 1) / Math.log2(total + 1) * 100)}%` }} /></span></div>)}</div>
        </figure>
      );
    }
    default: return null;
  }
}
