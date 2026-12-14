// OS Lab tasks: a lab's parameters (chapter JSON → labs[].task) → expected answers computed by the simulators,
// a worked solution with the real numbers, and the equivalent `os shell` command. Pure; used by the lab screen,
// the shell, the diagrams and scripts/check-os.ts.
import * as sim from './sim.ts';

export type Task =
  | { kind: 'computed'; answers: Record<string, Value>; steps: string[]; command: string; show?: Task } // mock-exam generators (lib/os/mock.ts)
  | { kind: 'pagerep'; algo: sim.PageAlgo; frames: number; refs: number[] }
  | { kind: 'translate'; pageSize: number; addr: number; table: (number | null)[] }
  | { kind: 'paging-bits'; logical: number; physical: number; pageSize: number; entry?: number }
  | { kind: 'two-level'; bits: number; pageSize: number; entry: number }
  | { kind: 'eat-tlb'; mem: number; hit: number; tlb?: number }
  | { kind: 'eat-paging'; mem: number; faultNs: number; p: number }
  | { kind: 'max-fault-rate'; mem: number; faultNs: number; slowdown: number }
  | { kind: 'frag'; process: number; pageSize: number }
  | { kind: 'alloc'; fit: sim.Fit; holes: number[]; requests: number[] }
  | { kind: 'buddy'; chunk: number; request: number }
  | { kind: 'proportional'; frames: number; sizes: number[] }
  | { kind: 'working-set'; refs: number[]; delta: number; t: number }
  | { kind: 'tlb-reach'; entries: number; pageSize: number }
  | { kind: 'disk'; algo: sim.DiskAlgo; head: number; queue: number[]; max: number; dir: 'up' | 'down' }
  | { kind: 'disk-io'; seekMs: number; rpm: number; blockKB: number; rateGbps: number; overheadMs: number }
  | { kind: 'raid'; level: sim.RaidLevel; disks: number; size: number }
  | { kind: 'mttdl'; mttf: number; mttr: number }
  | { kind: 'parity'; blocks: number[]; lost?: number }
  | { kind: 'inode'; blockSize: number; ptr: number; direct: number; single: number; double: number; triple: number }
  | { kind: 'inode-lookup'; b: number; blockSize: number; ptr: number; direct: number }
  | { kind: 'bitmap'; disk: number; block: number; cluster?: number }
  | { kind: 'map-contig'; la: number; blockSize: number; start: number }
  | { kind: 'map-linked'; la: number; blockSize: number; ptr: number }
  | { kind: 'access-reads'; method: 'contiguous' | 'linked' | 'indexed' | 'fat'; b: number };

export type Value = number | number[] | string;
export type Solved = { answers: Record<string, Value>; steps: string[]; command: string };

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : Number(n.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 }));
export const bytes = (n: number) => {
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0, v = n;
  while (v >= 1024 && Number.isInteger(v / 1024) && i < u.length - 1) { v /= 1024; i++; }
  return `${fmt(v)} ${u[i]}`;
};

export function solve(t: Task): Solved {
  switch (t.kind) {
    case 'computed': return { answers: t.answers, steps: t.steps, command: t.command };
    case 'pagerep': {
      const r = sim.pageReplace(t.algo, t.frames, t.refs);
      return {
        answers: { faults: r.faults, hits: r.hits, hitRatio: r.hits / t.refs.length, final: r.final, victims: r.steps.filter((s) => s.victim !== null).map((s) => s.victim as number) },
        steps: [`${t.algo} with ${t.frames} frames on ${t.refs.length} references.`, `${r.faults} page faults (the first ${Math.min(t.frames, new Set(t.refs).size)} fill empty frames), ${r.hits} hits.`, `Pages evicted, in order: ${r.steps.filter((s) => s.victim !== null).map((s) => s.victim).join(', ') || 'none'}.`, `Frames at the end: ${r.final.join(', ')}.`],
        command: `pagerep ${t.algo.toLowerCase()} ${t.frames} ${t.refs.join(' ')}`,
      };
    }
    case 'translate': {
      const r = sim.translate(t.addr, t.pageSize, t.table);
      return {
        answers: { page: r.page, offset: r.offset, frame: r.frame ?? -1, physical: r.physical ?? -1 },
        steps: [`page = ${t.addr} div ${t.pageSize} = ${r.page}, offset = ${t.addr} mod ${t.pageSize} = ${r.offset}.`, r.fault ? `Page ${r.page} has no valid frame: page fault (trap to the OS).` : `Page table[${r.page}] = frame ${r.frame}; physical = ${r.frame} × ${t.pageSize} + ${r.offset} = ${r.physical}.`],
        command: `translate ${t.pageSize} ${t.addr} ${t.table.map((f) => (f === null ? '-' : f)).join(',')}`,
      };
    }
    case 'paging-bits': {
      const r = sim.pagingBits(t.logical, t.physical, t.pageSize, t.entry ?? 4);
      return {
        answers: { offsetBits: r.offsetBits, pageBits: r.pageBits, frameBits: r.frameBits, pages: r.pages, frames: r.frames, tableBytes: r.tableBytes },
        steps: [`offset bits = log2(${bytes(t.pageSize)}) = ${r.offsetBits}.`, `logical address = ${Math.round(Math.log2(t.logical))} bits → page number = ${r.pageBits} bits (${fmt(r.pages)} pages).`, `physical address = ${Math.round(Math.log2(t.physical))} bits → frame number = ${r.frameBits} bits (${fmt(r.frames)} frames).`, `page table = ${fmt(r.pages)} entries × ${t.entry ?? 4} B = ${bytes(r.tableBytes)}.`],
        command: `bits ${t.logical} ${t.physical} ${t.pageSize} ${t.entry ?? 4}`,
      };
    }
    case 'two-level': {
      const r = sim.twoLevel(t.bits, t.pageSize, t.entry);
      return {
        answers: { outer: r.outer, inner: r.inner, offset: r.offset },
        steps: [`offset = log2(${bytes(t.pageSize)}) = ${r.offset} bits.`, `an inner page table fills one page: ${bytes(t.pageSize)} / ${t.entry} B = ${fmt(t.pageSize / t.entry)} entries → ${r.inner} bits.`, `outer = ${t.bits} − ${r.offset} − ${r.inner} = ${r.outer} bits.`],
        command: `twolevel ${t.bits} ${t.pageSize} ${t.entry}`,
      };
    }
    case 'eat-tlb': {
      const e = sim.eatTlb(t.mem, t.hit, t.tlb ?? 0);
      return {
        answers: { eat: e, slowdown: (e / (t.mem + (t.tlb ?? 0)) - 1) * 100 },
        steps: [`hit: ${t.tlb ? `${t.tlb} + ` : ''}${t.mem} ns; miss: ${t.tlb ? `${t.tlb} + ` : ''}2 × ${t.mem} ns (page table + data).`, `EAT = ${t.hit} × ${t.mem + (t.tlb ?? 0)} + ${fmt(1 - t.hit)} × ${2 * t.mem + (t.tlb ?? 0)} = ${fmt(e)} ns.`],
        command: `eat ${t.mem} ${t.hit}${t.tlb ? ` ${t.tlb}` : ''}`,
      };
    }
    case 'eat-paging': {
      const e = sim.eatPaging(t.mem, t.faultNs, t.p);
      return {
        answers: { eat: e, eatUs: e / 1000, factor: e / t.mem },
        steps: [`EAT = (1 − p) × ${t.mem} + p × ${fmt(t.faultNs)} ns with p = ${t.p}.`, `= ${fmt(e)} ns = ${fmt(e / 1000)} µs, ${fmt(e / t.mem)} times slower than memory.`],
        command: `eatpf ${t.mem} ${t.faultNs} ${t.p}`,
      };
    }
    case 'max-fault-rate': {
      const target = t.mem * (1 + t.slowdown / 100);
      const p = (target - t.mem) / (t.faultNs - t.mem);
      return {
        answers: { p, oneIn: 1 / p },
        steps: [`Need EAT < ${fmt(target)} ns: ${t.mem} + p × (${fmt(t.faultNs)} − ${t.mem}) < ${fmt(target)}.`, `p < ${fmt(target - t.mem)} / ${fmt(t.faultNs - t.mem)} = ${p.toExponential(3)}, i.e. fewer than one fault per ${fmt(Math.floor(1 / p))} accesses.`],
        command: `eatpf ${t.mem} ${t.faultNs} ${p.toExponential(3)}`,
      };
    }
    case 'frag': {
      const r = sim.internalFrag(t.process, t.pageSize);
      return {
        answers: { pages: r.pages, fragmentation: r.fragmentation },
        steps: [`${fmt(t.process)} / ${fmt(t.pageSize)} = ${r.fullPages} full pages + ${fmt(r.lastBytes)} bytes → ${r.pages} frames.`, `internal fragmentation = ${fmt(t.pageSize)} − ${fmt(r.lastBytes)} = ${fmt(r.fragmentation)} bytes.`],
        command: `frag ${t.process} ${t.pageSize}`,
      };
    }
    case 'alloc': {
      const r = sim.allocate(t.fit, t.holes, t.requests);
      return {
        answers: { placed: r.placed.map((i) => (i < 0 ? -1 : t.holes[i])), holes: r.holes, unplaced: r.unplaced.length },
        steps: t.requests.map((q, i) => (r.placed[i] < 0 ? `${q}: no hole is large enough → must wait.` : `${q} → hole #${r.placed[i] + 1} (originally ${t.holes[r.placed[i]]}).`)).concat([`holes left: ${r.holes.join(', ')}.`]),
        command: `alloc ${t.fit} ${t.holes.join(',')} ${t.requests.join(',')}`,
      };
    }
    case 'buddy': {
      const r = sim.buddy(t.chunk, t.request);
      return {
        answers: { block: r.block, splits: r.splits.length, wasted: r.wasted },
        steps: [`round ${t.request} up to the next power of two by splitting ${t.chunk}: ${[t.chunk, ...r.splits].join(' → ')}.`, `block = ${r.block}, internal fragmentation = ${r.wasted}.`],
        command: `buddy ${t.chunk} ${t.request}`,
      };
    }
    case 'proportional': {
      const a = sim.proportional(t.frames, t.sizes);
      const S = t.sizes.reduce((x, y) => x + y, 0);
      return { answers: { alloc: a }, steps: t.sizes.map((s, i) => `a${i + 1} = ${s}/${S} × ${t.frames} = ${fmt((s / S) * t.frames)} → ${a[i]}.`), command: `prop ${t.frames} ${t.sizes.join(' ')}` };
    }
    case 'working-set': {
      const w = sim.workingSet(t.refs, t.delta, t.t);
      return { answers: { set: w, wss: w.length }, steps: [`window = references ${Math.max(1, t.t - t.delta + 1)}..${t.t}: ${t.refs.slice(Math.max(0, t.t - t.delta), t.t).join(' ')}.`, `WS = {${w.join(', ')}}, WSS = ${w.length}.`], command: `ws ${t.delta} ${t.t} ${t.refs.join(' ')}` };
    }
    case 'tlb-reach': {
      const r = sim.tlbReach(t.entries, t.pageSize);
      return { answers: { reach: r }, steps: [`TLB reach = ${t.entries} entries × ${bytes(t.pageSize)} = ${bytes(r)}.`], command: `reach ${t.entries} ${t.pageSize}` };
    }
    case 'disk': {
      const r = sim.diskSchedule(t.algo, t.head, t.queue, t.max, t.dir);
      return {
        answers: { movement: r.movement, order: r.order },
        steps: [`${t.algo} from cylinder ${t.head}${['SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'].includes(t.algo) ? `, moving ${t.dir === 'up' ? 'toward ' + t.max : 'toward 0'}` : ''}.`, `head path: ${r.path.join(' → ')}.`, `total head movement = ${r.path.slice(1).map((c, i) => Math.abs(c - r.path[i])).join(' + ')} = ${r.movement} cylinders.`],
        command: `disk ${t.algo.toLowerCase()} ${t.head} ${t.max} ${t.dir} ${t.queue.join(' ')}`,
      };
    }
    case 'disk-io': {
      const r = sim.diskIoTime(t);
      return {
        answers: { latency: r.latencyMs, access: r.accessMs, transfer: r.transferMs, total: r.totalMs },
        steps: [`rotational latency = ½ × 60,000 / ${t.rpm} = ${fmt(r.latencyMs)} ms.`, `access = seek ${t.seekMs} + latency ${fmt(r.latencyMs)} = ${fmt(r.accessMs)} ms.`, `transfer = ${t.blockKB} KB / ${t.rateGbps} Gb/s = ${fmt(r.transferMs)} ms.`, `I/O time = ${fmt(r.accessMs)} + ${fmt(r.transferMs)} + ${t.overheadMs} = ${fmt(r.totalMs)} ms.`],
        command: `diskio ${t.seekMs} ${t.rpm} ${t.blockKB} ${t.rateGbps} ${t.overheadMs}`,
      };
    }
    case 'raid': {
      const r = sim.raid(t.level, t.disks, t.size);
      return { answers: { usable: r.usable, survives: r.survives }, steps: [`RAID ${t.level === 10 ? '1+0' : t.level} with ${t.disks} × ${t.size}: usable ${r.usable}, redundancy ${r.overhead}, survives any ${r.survives} disk failure${r.survives === 1 ? '' : 's'}.`], command: `raid ${t.level} ${t.disks} ${t.size}` };
    }
    case 'mttdl': {
      const h = sim.mttdl(t.mttf, t.mttr);
      return { answers: { hours: h, years: h / (24 * 365) }, steps: [`MTTDL = MTTF² / (2 × MTTR) = ${fmt(t.mttf)}² / (2 × ${t.mttr}) = ${fmt(h)} hours ≈ ${fmt(Math.round(h / (24 * 365)))} years.`], command: `mttdl ${t.mttf} ${t.mttr}` };
    }
    case 'parity': {
      const p = sim.parity(t.blocks);
      const lost = t.lost ?? 0;
      const rebuilt = sim.parity([...t.blocks.filter((_, i) => i !== lost), p]);
      const b4 = (n: number) => n.toString(2).padStart(4, '0');
      return { answers: { parity: p, rebuilt }, steps: [`parity = ${t.blocks.map(b4).join(' ⊕ ')} = ${b4(p)} (${p}).`, `if block ${lost + 1} is lost: XOR of the others and the parity = ${b4(rebuilt)} (${rebuilt}).`], command: `parity ${t.blocks.join(' ')}` };
    }
    case 'inode': {
      const r = sim.inodeMax(t.blockSize, t.ptr, t.direct, t.single, t.double, t.triple);
      return {
        answers: { perBlock: r.perBlock, blocks: r.blocks, bytes: r.bytes },
        steps: [`pointers per block = ${fmt(t.blockSize)} / ${t.ptr} = ${fmt(r.perBlock)}.`, `blocks = ${t.direct} + ${t.single}×${fmt(r.perBlock)} + ${t.double}×${fmt(r.perBlock)}² + ${t.triple}×${fmt(r.perBlock)}³ = ${fmt(r.blocks)}.`, `max size = ${fmt(r.blocks)} × ${fmt(t.blockSize)} B = ${fmt(r.bytes)} bytes.`],
        command: `inode ${t.blockSize} ${t.ptr} ${t.direct} ${t.single} ${t.double} ${t.triple}`,
      };
    }
    case 'inode-lookup': {
      const r = sim.inodeLookup(t.b, t.blockSize, t.ptr, t.direct);
      const per = t.blockSize / t.ptr;
      return { answers: { reads: r.reads, level: r.level }, steps: [`direct blocks 0..${t.direct - 1}; single indirect ${t.direct}..${t.direct + per - 1}; double indirect from ${t.direct + per}.`, `block ${t.b} is reached through the ${r.level} pointer: ${r.reads} disk read${r.reads === 1 ? '' : 's'} (inode in memory).`], command: `inodeblk ${t.b} ${t.blockSize} ${t.ptr} ${t.direct}` };
    }
    case 'bitmap': {
      const r = sim.bitmapSize(t.disk, t.block, t.cluster ?? 1);
      return { answers: { bits: r.bits, bytes: r.bytes }, steps: [`n = ${bytes(t.disk)} / ${bytes(t.block)}${t.cluster && t.cluster > 1 ? ` / ${t.cluster}` : ''} = ${fmt(r.bits)} bits = ${bytes(r.bytes)}.`], command: `bitmap ${t.disk} ${t.block} ${t.cluster ?? 1}` };
    }
    case 'map-contig': {
      const r = sim.mapContiguous(t.la, t.blockSize, t.start);
      return { answers: { block: r.block, offset: r.offset }, steps: [`Q = ${t.la} div ${t.blockSize} = ${Math.floor(t.la / t.blockSize)}, R = ${r.offset}.`, `block = start ${t.start} + Q = ${r.block}, displacement ${r.offset}.`], command: `mapc ${t.la} ${t.blockSize} ${t.start}` };
    }
    case 'map-linked': {
      const r = sim.mapLinked(t.la, t.blockSize, t.ptr);
      return { answers: { index: r.index, offset: r.offset }, steps: [`each block holds ${t.blockSize} − ${t.ptr} = ${t.blockSize - t.ptr} data bytes.`, `Q = ${t.la} div ${t.blockSize - t.ptr} = ${r.index} → the ${r.index + 1}th block of the chain; R + ${t.ptr} = ${r.offset}.`], command: `mapl ${t.la} ${t.blockSize} ${t.ptr}` };
    }
    case 'access-reads': {
      const n = sim.accessReads(t.method, t.b);
      return { answers: { reads: n }, steps: [`${t.method}: ${n} disk read${n === 1 ? '' : 's'} to reach logical block ${t.b} (file's directory entry / FCB already in memory).`], command: `reads ${t.method} ${t.b}` };
    }
  }
}
