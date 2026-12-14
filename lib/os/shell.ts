// The `os shell`: a small command language over the simulators (lib/os/sim.ts), for trying your own numbers.
// Every command prints the real computation as text tables. Pure: shell(line) → output.
import * as sim from './sim.ts';
import { solve, type Task } from './tasks.ts';
import { parseNum } from './grade.ts';

export const HELP = `OS Quest shell: every command runs the same simulator the OS Lab grades with.
Sizes accept 4096, 4K, 4KB, 2^12. Lists: spaces or commas.

 Main memory (ch. 9)
  reloc <base> <limit> <addrs…>              relocation + limit check
  translate <pagesize> <addr> <f0,f1,…>     logical → physical (use - for an invalid page)
  bits <logical> <physical> <pagesize> [pte]  address bits and page-table size
  twolevel <addrbits> <pagesize> <pte>        two-level page table split
  eat <mem_ns> <hit_ratio> [tlb_ns]           effective access time with a TLB
  frag <process_bytes> <pagesize>             pages needed and internal fragmentation
  alloc <first|best|worst> <holes> <requests> contiguous allocation (comma lists)
 Virtual memory (ch. 10)
  pagerep <fifo|opt|lru|lfu|mfu|clock> <frames> <refs…>   page replacement, step by step
  eatpf <mem_ns> <fault_ns> <p>               EAT with demand paging
  ws <delta> <t> <refs…>                      working set at time t
  prop <frames> <sizes…>                      proportional frame allocation
  buddy <chunk> <request>                     buddy-system block
  reach <tlb_entries> <pagesize>              TLB reach
 Mass storage (ch. 11)
  disk <fcfs|sstf|scan|c-scan|look|c-look> <head> <max_cyl> <up|down> <queue…>
  diskio <seek_ms> <rpm> <block_KB> <rate_Gbps> <overhead_ms>
  raid <0|1|5|6|10> <disks> <disk_size>       usable capacity and failures survived
  mttdl <mttf_h> <mttr_h>                     mirrored-pair mean time to data loss
  parity <blocks…>                            RAID 4/5 XOR parity
 File systems (ch. 14)
  inode <block> <ptr> [direct single double triple]   maximum file size
  inodeblk <b> <block> <ptr> [direct]         which pointer reaches block b
  bitmap <disk_size> <block> [cluster]        free-space bit vector size
  mapc <la> <block> <start>                   contiguous mapping
  mapl <la> <block> <ptr_bytes>               linked mapping
  reads <contiguous|linked|indexed|fat> <b>   disk reads to reach block b
 Other
  help, clear`;

const n = (s: string | undefined) => {
  const v = parseNum(s ?? '', 'bytes');
  if (v === null || Number.isNaN(v)) throw new Error(`"${s ?? ''}" is not a number`);
  return v;
};
const list = (xs: string[]) => xs.join(' ').split(/[\s,]+/).filter(Boolean).map(n);

/** Text table with a header row. */
function table(head: string[], rows: (string | number)[][]) {
  const cells = [head, ...rows.map((r) => r.map(String))];
  const w = head.map((_, c) => Math.max(...cells.map((r) => (r[c] ?? '').length)));
  const line = (r: string[]) => ' ' + r.map((x, c) => (x ?? '').padEnd(w[c])).join(' | ');
  return [line(head), w.map((x) => '-'.repeat(x + 2)).join('+'), ...cells.slice(1).map(line)].join('\n');
}

function pagerepTable(algo: sim.PageAlgo, frames: number, refs: number[]) {
  const r = sim.pageReplace(algo, frames, refs);
  const head = ['ref', ...refs.map(String)];
  const rows: string[][] = [];
  for (let f = 0; f < frames; f++) rows.push([`F${f}`, ...r.steps.map((s) => (s.frames[f] === null ? '.' : String(s.frames[f])))]);
  rows.push(['fault', ...r.steps.map((s) => (s.fault ? '*' : ''))]);
  return `${table(head, rows)}\n${algo}: ${r.faults} faults, ${r.hits} hits (hit ratio ${(r.hits / refs.length * 100).toFixed(1)}%)`;
}

export function shell(line: string): string {
  const [cmd, ...a] = line.trim().split(/\s+/);
  const c = (cmd ?? '').toLowerCase();
  const run = (t: Task, extra = '') => { const s = solve(t); return [...s.steps, extra].filter(Boolean).join('\n'); };
  switch (c) {
    case '': return '';
    case 'help': case '?': return HELP;
    case 'pagerep': {
      const algo = (a[0] ?? '').toUpperCase() as sim.PageAlgo;
      if (!['FIFO', 'OPT', 'LRU', 'LFU', 'MFU', 'CLOCK'].includes(algo)) throw new Error('algorithm: fifo, opt, lru, lfu, mfu or clock');
      return pagerepTable(algo, n(a[1]), list(a.slice(2)));
    }
    case 'reloc': {
      const base = n(a[0]), limit = n(a[1]), addrs = list(a.slice(2));
      return sim.relocate(base, limit, addrs).map((p, i) => `${addrs[i]} → ${p < 0 ? 'trap (≥ limit)' : p}`).join('\n');
    }
    case 'translate': return run({ kind: 'translate', pageSize: n(a[0]), addr: n(a[1]), table: (a[2] ?? '').split(',').filter(Boolean).map((x) => (x === '-' ? null : n(x))) });
    case 'bits': return run({ kind: 'paging-bits', logical: n(a[0]), physical: n(a[1]), pageSize: n(a[2]), entry: a[3] ? n(a[3]) : 4 });
    case 'twolevel': return run({ kind: 'two-level', bits: n(a[0]), pageSize: n(a[1]), entry: n(a[2]) });
    case 'eat': return run({ kind: 'eat-tlb', mem: n(a[0]), hit: n(a[1]), tlb: a[2] ? n(a[2]) : 0 });
    case 'eatpf': return run({ kind: 'eat-paging', mem: n(a[0]), faultNs: n(a[1]), p: n(a[2]) });
    case 'frag': return run({ kind: 'frag', process: n(a[0]), pageSize: n(a[1]) });
    case 'alloc': {
      const fit = (a[0] ?? '').toLowerCase() as sim.Fit;
      if (!['first', 'best', 'worst'].includes(fit)) throw new Error('fit: first, best or worst');
      return run({ kind: 'alloc', fit, holes: list([a[1] ?? '']), requests: list([a[2] ?? '']) });
    }
    case 'buddy': return run({ kind: 'buddy', chunk: n(a[0]), request: n(a[1]) });
    case 'prop': return run({ kind: 'proportional', frames: n(a[0]), sizes: list(a.slice(1)) });
    case 'ws': return run({ kind: 'working-set', delta: n(a[0]), t: n(a[1]), refs: list(a.slice(2)) });
    case 'reach': return run({ kind: 'tlb-reach', entries: n(a[0]), pageSize: n(a[1]) });
    case 'disk': {
      const algo = (a[0] ?? '').toUpperCase() as sim.DiskAlgo;
      if (!['FCFS', 'SSTF', 'SCAN', 'C-SCAN', 'LOOK', 'C-LOOK'].includes(algo)) throw new Error('algorithm: fcfs, sstf, scan, c-scan, look or c-look');
      const dir = (a[3] ?? 'up').toLowerCase();
      if (dir !== 'up' && dir !== 'down') throw new Error('direction: up or down');
      return run({ kind: 'disk', algo, head: n(a[1]), max: n(a[2]), dir, queue: list(a.slice(4)) });
    }
    case 'diskio': return run({ kind: 'disk-io', seekMs: n(a[0]), rpm: n(a[1]), blockKB: n(a[2]), rateGbps: n(a[3]), overheadMs: n(a[4]) });
    case 'raid': return run({ kind: 'raid', level: n(a[0]) as sim.RaidLevel, disks: n(a[1]), size: n(a[2]) });
    case 'mttdl': return run({ kind: 'mttdl', mttf: n(a[0]), mttr: n(a[1]) });
    case 'parity': return run({ kind: 'parity', blocks: list(a) });
    case 'inode': return run({ kind: 'inode', blockSize: n(a[0]), ptr: n(a[1]), direct: a[2] ? n(a[2]) : 12, single: a[3] ? n(a[3]) : 1, double: a[4] ? n(a[4]) : 1, triple: a[5] ? n(a[5]) : 1 });
    case 'inodeblk': return run({ kind: 'inode-lookup', b: n(a[0]), blockSize: n(a[1]), ptr: n(a[2]), direct: a[3] ? n(a[3]) : 12 });
    case 'bitmap': return run({ kind: 'bitmap', disk: n(a[0]), block: n(a[1]), cluster: a[2] ? n(a[2]) : 1 });
    case 'mapc': return run({ kind: 'map-contig', la: n(a[0]), blockSize: n(a[1]), start: n(a[2]) });
    case 'mapl': return run({ kind: 'map-linked', la: n(a[0]), blockSize: n(a[1]), ptr: n(a[2]) });
    case 'reads': {
      const m = (a[0] ?? '').toLowerCase();
      if (!['contiguous', 'linked', 'indexed', 'fat'].includes(m)) throw new Error('method: contiguous, linked, indexed or fat');
      return run({ kind: 'access-reads', method: m as 'linked', b: n(a[1]) });
    }
    default: throw new Error(`${cmd}: command not found. Type help.`);
  }
}
