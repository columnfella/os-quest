// Operating-system algorithm simulators (Silberschatz, Galvin & Gagne, Operating System Concepts 10e, ch. 9, 10, 11, 14).
// Pure functions, no imports: the OS Lab grader, the diagrams, the os shell and scripts/check-os.ts all use them, so
// every expected answer is computed by running the algorithm, never typed in by hand.

// ---------------------------------------------------------------- chapter 10: page replacement

export type PageAlgo = 'FIFO' | 'OPT' | 'LRU' | 'LFU' | 'MFU' | 'CLOCK';
export type PageStep = { ref: number; frames: (number | null)[]; fault: boolean; victim: number | null; refBits?: number[] };
export type PageRun = { algo: PageAlgo; frames: number; steps: PageStep[]; faults: number; hits: number; final: number[] };

/** Simulates `algo` on a reference string with `n` frames (frames start empty; a fault fills the first empty frame). */
export function pageReplace(algo: PageAlgo, n: number, refs: number[]): PageRun {
  const frames: (number | null)[] = Array(n).fill(null);
  const loaded: number[] = Array(n).fill(-1); // time a frame was filled (FIFO)
  const used: number[] = Array(n).fill(-1); // last use time (LRU)
  const counts = new Map<number, number>(); // reference counts (LFU/MFU), kept while the page is resident
  const refBit: number[] = Array(n).fill(0);
  let hand = 0; // clock hand
  const steps: PageStep[] = [];
  let faults = 0;
  refs.forEach((p, t) => {
    const at = frames.indexOf(p);
    if (at >= 0) {
      used[at] = t;
      refBit[at] = 1;
      counts.set(p, (counts.get(p) ?? 0) + 1);
      steps.push({ ref: p, frames: [...frames], fault: false, victim: null, refBits: algo === 'CLOCK' ? [...refBit] : undefined });
      return;
    }
    faults++;
    let slot = frames.indexOf(null);
    let victim: number | null = null;
    if (slot < 0) {
      if (algo === 'FIFO') slot = loaded.indexOf(Math.min(...loaded));
      else if (algo === 'LRU') slot = used.indexOf(Math.min(...used));
      else if (algo === 'OPT') {
        // the page used farthest in the future (never again = infinitely far); ties: the earliest-loaded (FIFO)
        let best = -1, bestNext = -1;
        for (let i = 0; i < n; i++) {
          const nx = refs.indexOf(frames[i] as number, t + 1);
          const dist = nx < 0 ? Infinity : nx;
          if (dist > bestNext || (dist === bestNext && loaded[i] < loaded[best])) { best = i; bestNext = dist; }
        }
        slot = best;
      } else if (algo === 'LFU' || algo === 'MFU') {
        // smallest (LFU) / largest (MFU) count; ties broken FIFO
        let best = 0;
        for (let i = 1; i < n; i++) {
          const ci = counts.get(frames[i] as number) ?? 0, cb = counts.get(frames[best] as number) ?? 0;
          if ((algo === 'LFU' ? ci < cb : ci > cb) || (ci === cb && loaded[i] < loaded[best])) best = i;
        }
        slot = best;
      } else {
        // CLOCK (second chance): skip and clear pages whose reference bit is 1
        while (refBit[hand] === 1) { refBit[hand] = 0; hand = (hand + 1) % n; }
        slot = hand;
        hand = (hand + 1) % n;
      }
      victim = frames[slot];
      if (victim !== null) counts.delete(victim);
    } else if (algo === 'CLOCK') {
      hand = (slot + 1) % n;
    }
    frames[slot] = p;
    loaded[slot] = t;
    used[slot] = t;
    refBit[slot] = 1;
    counts.set(p, 1);
    steps.push({ ref: p, frames: [...frames], fault: true, victim, refBits: algo === 'CLOCK' ? [...refBit] : undefined });
  });
  return { algo, frames: n, steps, faults, hits: refs.length - faults, final: frames.filter((f): f is number => f !== null) };
}

/** Working set at time t (1-based position in the string) with window Δ: the distinct pages of the last Δ references. */
export function workingSet(refs: number[], delta: number, t: number): number[] {
  const win = refs.slice(Math.max(0, t - delta), t);
  return [...new Set(win)].sort((a, b) => a - b);
}

/** Proportional frame allocation a_i = floor(s_i / S × m) (OSC 10.5.2). */
export function proportional(frames: number, sizes: number[]): number[] {
  const S = sizes.reduce((a, b) => a + b, 0);
  return sizes.map((s) => Math.floor((s / S) * frames));
}

/** Effective access time with demand paging, in ns: (1 − p) × ma + p × fault service time. */
export const eatPaging = (memNs: number, faultNs: number, p: number) => (1 - p) * memNs + p * faultNs;

/** Buddy system: block size served for a request (KB) from a chunk, and the chain of splits. */
export function buddy(chunk: number, request: number): { block: number; splits: number[]; wasted: number } {
  let size = chunk;
  const splits: number[] = [];
  while (size / 2 >= request) { size /= 2; splits.push(size); }
  return { block: size, splits, wasted: size - request };
}

// ---------------------------------------------------------------- chapter 9: main memory

/** Splits a logical address for a power-of-two page size. */
export function splitAddress(addr: number, pageSize: number) {
  return { page: Math.floor(addr / pageSize), offset: addr % pageSize };
}

/** Logical → physical with a page table (array: page → frame, null = invalid). */
export function translate(addr: number, pageSize: number, table: (number | null)[]) {
  const { page, offset } = splitAddress(addr, pageSize);
  const frame = table[page];
  if (frame === undefined || frame === null) return { page, offset, frame: null, physical: null, fault: true };
  return { page, offset, frame, physical: frame * pageSize + offset, fault: false };
}

const log2 = (x: number) => Math.round(Math.log2(x));

/** Bits of a paged address space. logical/physical sizes and page size in bytes; entry size in bytes. */
export function pagingBits(logicalBytes: number, physicalBytes: number, pageSize: number, entryBytes = 4) {
  const offsetBits = log2(pageSize);
  const logicalBits = log2(logicalBytes), physicalBits = log2(physicalBytes);
  const pages = logicalBytes / pageSize, frames = physicalBytes / pageSize;
  return { offsetBits, pageBits: logicalBits - offsetBits, frameBits: physicalBits - offsetBits, pages, frames, tableBytes: pages * entryBytes };
}

/** Two-level (forward-mapped) split: inner table fills one page. */
export function twoLevel(addressBits: number, pageSize: number, entryBytes: number) {
  const offset = log2(pageSize);
  const inner = log2(pageSize / entryBytes);
  return { outer: addressBits - offset - inner, inner, offset };
}

/** Effective access time with a TLB (memory and TLB times in ns; hit ratio 0..1). A miss costs two memory accesses. */
export const eatTlb = (memNs: number, hit: number, tlbNs = 0) => hit * (tlbNs + memNs) + (1 - hit) * (tlbNs + 2 * memNs);

/** Internal fragmentation of the last page. */
export function internalFrag(processBytes: number, pageSize: number) {
  const pages = Math.ceil(processBytes / pageSize);
  const rem = processBytes % pageSize;
  return { pages, fullPages: Math.floor(processBytes / pageSize), lastBytes: rem, fragmentation: rem === 0 ? 0 : pageSize - rem };
}

export type Fit = 'first' | 'best' | 'worst';
/** Contiguous allocation of requests into holes (holes shrink as they are used). Returns the hole index per request (−1 = must wait). */
export function allocate(fit: Fit, holes: number[], requests: number[]) {
  const left = [...holes];
  const placed = requests.map((r) => {
    let pick = -1;
    left.forEach((h, i) => {
      if (h < r) return;
      if (pick < 0) { pick = i; return; }
      if (fit === 'best' && h < left[pick]) pick = i;
      if (fit === 'worst' && h > left[pick]) pick = i;
    });
    if (pick >= 0 && fit !== 'first') { /* already the best/worst */ }
    if (pick >= 0) left[pick] -= r;
    return pick;
  });
  return { placed, holes: left, unplaced: requests.filter((_, i) => placed[i] < 0) };
}

/** TLB reach = entries × page size. */
export const tlbReach = (entries: number, pageSize: number) => entries * pageSize;

// ---------------------------------------------------------------- chapter 11: mass storage

export type DiskAlgo = 'FCFS' | 'SSTF' | 'SCAN' | 'C-SCAN' | 'LOOK' | 'C-LOOK';
/**
 * Disk-head scheduling. `max` = last cylinder (e.g. 199). `dir` = initial direction (SCAN/LOOK family).
 * SCAN goes to the end (0 or max) before reversing; C-SCAN goes to the end, returns to the other end (the return
 * counts as head movement here, as in OSC's figures) and continues; LOOK/C-LOOK turn at the last request.
 */
export function diskSchedule(algo: DiskAlgo, head: number, queue: number[], max = 199, dir: 'up' | 'down' = 'up') {
  const path = [head];
  let pending = [...queue];
  let pos = head;
  const visit = (c: number) => { path.push(c); pos = c; };
  if (algo === 'FCFS') pending.forEach(visit);
  else if (algo === 'SSTF') {
    while (pending.length) {
      let best = 0;
      pending.forEach((c, i) => { if (Math.abs(c - pos) < Math.abs(pending[best] - pos)) best = i; });
      visit(pending[best]);
      pending.splice(best, 1);
    }
  } else {
    const up = pending.filter((c) => c >= pos).sort((a, b) => a - b);
    const down = pending.filter((c) => c < pos).sort((a, b) => b - a);
    const first = dir === 'up' ? up : down, second = dir === 'up' ? down : up;
    first.forEach(visit);
    if (second.length) {
      if (algo === 'SCAN') { visit(dir === 'up' ? max : 0); second.forEach(visit); }
      else if (algo === 'LOOK') second.forEach(visit);
      else if (algo === 'C-SCAN') {
        visit(dir === 'up' ? max : 0);
        visit(dir === 'up' ? 0 : max);
        [...second].reverse().forEach(visit);
      } else { [...second].reverse().forEach(visit); } // C-LOOK: jump to the farthest pending request
    }
    pending = [];
  }
  const order = path.slice(1).filter((c) => queue.includes(c) || false);
  let movement = 0;
  for (let i = 1; i < path.length; i++) movement += Math.abs(path[i] - path[i - 1]);
  return { path, order: dedupeOrder(order, queue), movement };
}
function dedupeOrder(order: number[], queue: number[]) {
  // the service order lists each queued request once (end-of-disk stops at 0/max are not requests unless queued)
  const left = [...queue];
  const out: number[] = [];
  for (const c of order) { const i = left.indexOf(c); if (i >= 0) { out.push(c); left.splice(i, 1); } }
  return out;
}

/** Average I/O time for one block (ms): seek + half a rotation + transfer + controller overhead. */
export function diskIoTime(o: { seekMs: number; rpm: number; blockKB: number; rateGbps: number; overheadMs: number }) {
  const latency = 0.5 * (60_000 / o.rpm);
  // OSC's slide: transfer = size / rate with 1 Gb = 2^30 bits and 1 KB = 2^10 bytes
  const transfer = ((o.blockKB * 1024 * 8) / (o.rateGbps * 2 ** 30)) * 1000;
  return { latencyMs: latency, transferMs: transfer, accessMs: o.seekMs + latency, totalMs: o.seekMs + latency + transfer + o.overheadMs };
}

export type RaidLevel = 0 | 1 | 5 | 6 | 10;
/** Usable capacity (in disk units) and guaranteed number of disk failures survived. */
export function raid(level: RaidLevel, disks: number, diskSize: number) {
  if (level === 0) return { usable: disks * diskSize, survives: 0, overhead: 0 };
  if (level === 1) return { usable: diskSize, survives: disks - 1, overhead: (disks - 1) * diskSize };
  if (level === 5) return { usable: (disks - 1) * diskSize, survives: 1, overhead: diskSize };
  if (level === 6) return { usable: (disks - 2) * diskSize, survives: 2, overhead: 2 * diskSize };
  return { usable: (disks / 2) * diskSize, survives: 1, overhead: (disks / 2) * diskSize }; // RAID 1+0: mirrored pairs
}

/** Mean time to data loss of a mirrored pair: MTTF² / (2 × MTTR), in hours. */
export const mttdl = (mttfHours: number, mttrHours: number) => (mttfHours * mttfHours) / (2 * mttrHours);

/** Parity block of a RAID 4/5 stripe: XOR of the data blocks. */
export const parity = (blocks: number[]) => blocks.reduce((a, b) => a ^ b, 0);

// ---------------------------------------------------------------- chapter 14: file-system implementation

/** UNIX-style inode: max file size with `direct` direct pointers and single/double/triple indirect blocks. */
export function inodeMax(blockSize: number, ptrBytes: number, direct = 12, single = 1, double = 1, triple = 1) {
  const per = blockSize / ptrBytes;
  const blocks = direct + single * per + double * per ** 2 + triple * per ** 3;
  return { perBlock: per, blocks, bytes: blocks * blockSize };
}

/** Which pointer serves logical block `b` of a file (0-based) in an inode, and how many disk reads reach its data. */
export function inodeLookup(b: number, blockSize: number, ptrBytes: number, direct = 12) {
  const per = blockSize / ptrBytes;
  if (b < direct) return { level: 'direct', reads: 1 };
  if (b < direct + per) return { level: 'single indirect', reads: 2 };
  if (b < direct + per + per ** 2) return { level: 'double indirect', reads: 3 };
  return { level: 'triple indirect', reads: 4 };
}

/** Disk reads to access logical block `b` (0-based) with each allocation method, inode already in memory. */
export function accessReads(method: 'contiguous' | 'linked' | 'indexed' | 'fat', b: number) {
  if (method === 'contiguous') return 1;
  if (method === 'linked') return b + 1; // follow b pointers through the data blocks
  if (method === 'fat') return 1; // FAT cached in memory: walk the table, read the block
  return 2; // read the index block, then the data block
}

/** Contiguous / indexed mapping of a logical byte address (OSC Fig. 14.x): Q = LA div blockSize, R = LA mod blockSize. */
export function mapContiguous(la: number, blockSize: number, start: number) {
  return { block: start + Math.floor(la / blockSize), offset: la % blockSize };
}

/** Linked allocation with a pointer of `ptr` bytes in each block: data per block = blockSize − ptr. */
export function mapLinked(la: number, blockSize: number, ptr: number) {
  const data = blockSize - ptr;
  return { index: Math.floor(la / data), offset: (la % data) + ptr };
}

/** Bit-vector size for a disk. */
export function bitmapSize(diskBytes: number, blockBytes: number, cluster = 1) {
  const bits = diskBytes / blockBytes / cluster;
  return { bits, bytes: bits / 8 };
}

/** First free block of a bit vector where 1 = free (OSC convention): (words of 0 skipped) × bits + offset of first 1. */
export function firstFree(bits: string) {
  const i = bits.indexOf('1');
  return i;
}

// ---------------------------------------------------------------- mock-exam calculations (CSC 3351 mock finals)

/** Base/limit relocation: physical = base + a when 0 ≤ a < limit, else trap (−1). */
export const relocate = (base: number, limit: number, addrs: number[]) => addrs.map((a) => (a >= 0 && a < limit ? base + a : -1));

/** Levels of page tables needed when every table must fit in one page. */
export function levelsNeeded(addressBits: number, pageSize: number, entryBytes: number) {
  const offset = log2(pageSize), per = log2(pageSize / entryBytes);
  return { offset, perLevel: per, levels: Math.ceil((addressBits - offset) / per) };
}

/** Buddy system serving several requests: each gets the next power of two (KB); total internal fragmentation. */
export function buddyMany(requests: number[]) {
  const blocks = requests.map((r) => 2 ** Math.ceil(Math.log2(r)));
  return { blocks, wasted: blocks.reduce((a, b, i) => a + b - requests[i], 0) };
}

/** EAT with a TLB and an n-level page table: a miss walks n tables then reads the data. */
export const eatLevels = (memNs: number, hit: number, levels: number, tlbNs = 0) => hit * (tlbNs + memNs) + (1 - hit) * (tlbNs + (levels + 1) * memNs);

/** Largest fault rate keeping EAT ≤ target when a fraction of victims is dirty (two service times). */
export function maxFaultRateDirty(memNs: number, cleanNs: number, dirtyNs: number, dirtyFrac: number, targetNs: number) {
  const service = (1 - dirtyFrac) * cleanNs + dirtyFrac * dirtyNs;
  return { service, p: (targetNs - memNs) / (service - memNs) };
}

/** Logical block → (cylinder, head, sector), filled sector by sector, then head by head, then cylinder by cylinder. */
export function chs(block: number, heads: number, sectors: number) {
  return { cylinder: Math.floor(block / (heads * sectors)), head: Math.floor(block / sectors) % heads, sector: block % sectors };
}

/** Random-read throughput (KB per second) of a disk when transfer time is negligible. */
export function randomThroughput(rpm: number, seekMs: number, blockKB: number) {
  const ms = seekMs + 0.5 * (60_000 / rpm);
  return { msPerIo: ms, iops: 1000 / ms, kbPerSec: (1000 / ms) * blockKB };
}

/** Fixed partitions, smallest-fitting free partition for each process in order. */
export function fixedPartitions(parts: number[], procs: number[]) {
  const free = parts.map(() => true);
  const used: (number | null)[] = parts.map(() => null);
  const waiting: number[] = [];
  for (const p of procs) {
    let pick = -1;
    parts.forEach((s, i) => { if (free[i] && s >= p && (pick < 0 || s < parts[pick])) pick = i; });
    if (pick < 0) waiting.push(p); else { free[pick] = false; used[pick] = p; }
  }
  const internal = used.reduce<number>((a, u, i) => a + (u === null ? 0 : parts[i] - u), 0);
  return { used, internal, waiting };
}

/** Segmentation with paging: (segment length, its page table) and an offset → physical address or trap (−1). */
export function segPaging(length: number, pageSize: number, table: (number | null)[], offset: number) {
  if (offset >= length) return { page: -1, physical: -1, trap: true };
  const page = Math.floor(offset / pageSize), frame = table[page];
  if (frame === null || frame === undefined) return { page, physical: -1, trap: true };
  return { page, physical: frame * pageSize + (offset % pageSize), trap: false };
}

/** Space wasted when every file fits in one cluster. */
export const clusterWaste = (files: number, avgKB: number, clusterKB: number) => files * (clusterKB - avgKB);

export type FileOp = ['read' | 'write', number] | ['seek_set' | 'seek_cur' | 'seek_end', number];
/** A file offset through read/write/lseek: returns what each read returned, the final offset and size. */
export function fileOffsets(size: number, ops: FileOp[]) {
  let off = 0, sz = size;
  const reads: number[] = [];
  for (const [op, n] of ops) {
    if (op === 'read') { const got = Math.max(0, Math.min(n, sz - off)); reads.push(got); off += got; }
    else if (op === 'write') { off += n; sz = Math.max(sz, off); }
    else if (op === 'seek_set') off = n;
    else if (op === 'seek_cur') off += n;
    else off = sz + n;
  }
  return { reads, offset: off, size: sz };
}

/** Memory-mapped file: page faults on first touch of each page, dirty pages written back on unmap. */
export function mmapRun(pageSize: number, ops: ['r' | 'w', number][]) {
  const touched = new Set<number>(), dirty = new Set<number>();
  let faults = 0;
  for (const [op, byte] of ops) {
    const pg = Math.floor(byte / pageSize);
    if (!touched.has(pg)) { touched.add(pg); faults++; }
    if (op === 'w') dirty.add(pg);
  }
  return { faults, written: dirty.size };
}

/** Sequential-only access: minimum read_next calls to read the targets in order, starting at record `next`. */
export function sequentialCalls(next: number, targets: number[]) {
  let pos = next, calls = 0, resets = 0;
  for (const t of targets) {
    if (t < pos) { pos = 0; resets++; }
    calls += t - pos + 1;
    pos = t + 1;
  }
  return { calls, resets };
}

/** Page size minimizing page-table size + half a page of internal fragmentation, among candidates. */
export function pageOverhead(processBytes: number, entryBytes: number, sizes: number[]) {
  const costs = sizes.map((s) => (processBytes / s) * entryBytes + s / 2);
  const best = sizes[costs.indexOf(Math.min(...costs))];
  return { costs, best };
}

/** Small random writes per second: RAID 4 is limited by its parity disk (2 I/Os per write), RAID 5 spreads 4 I/Os per write. */
export const raidSmallWrites = (disks: number, iops: number, level: 4 | 5) => (level === 4 ? iops / 2 : (disks * iops) / 4);

// ---------------------------------------------------------------- likely Mock V1/V2 topics (review-session formula sheet)

/** Copy-on-write after fork(): each distinct page written (by either process) while still shared is copied once.
 *  Writes after exec() by the child no longer share anything. */
export function cowCopies(writes: { who: 'P' | 'C'; page: number }[], execAt = Infinity) {
  const copied = new Set<number>();
  writes.forEach((w, i) => { if (i < execAt) copied.add(w.page); });
  return { copies: copied.size, pages: [...copied].sort((a, b) => a - b) };
}

/** int A[rows][cols], row-major, one row per page, `frames` frames: faults of the row-wise and column-wise loops. */
export function rowMajorFaults(rows: number, cols: number, frames: number) {
  const rowWise = rows; // each page (row) faults once
  const colWise = frames >= rows ? rows : rows * cols; // every access is a new row; with fewer frames than rows they are evicted
  return { rowWise, colWise };
}

/** Write amplification when GC victims are a fraction u valid: 1 / (1 − u). */
export const writeAmp = (u: number) => 1 / (1 - u);

/** RAID rebuild: bits read from the surviving disks, expected UREs and P(at least one). */
export function ureRisk(survivors: number, diskTB: number, ratePow: number) {
  const bits = survivors * diskTB * 1e12 * 8;
  const expected = bits / 10 ** ratePow;
  return { bits, expected, pAtLeastOne: 1 - Math.exp(-expected) };
}

/** Link-count lab: ops on a tiny namespace. Returns the inode link count and whether `sym` dangles. */
export function linkCount(ops: string[]) {
  const names = new Map<string, { inode: number } | { sym: string }>();
  const count = new Map<number, number>();
  let nextInode = 1;
  for (const op of ops) {
    const [cmd, a, b] = op.split(/\s+/);
    if (cmd === 'create') { const i = nextInode++; names.set(a, { inode: i }); count.set(i, 1); }
    else if (cmd === 'ln') { const t = names.get(a); if (t && 'inode' in t) { names.set(b, { inode: t.inode }); count.set(t.inode, (count.get(t.inode) ?? 0) + 1); } }
    else if (cmd === 'symlink') names.set(b, { sym: a });
    else if (cmd === 'rm') { const t = names.get(a); if (t && 'inode' in t) count.set(t.inode, (count.get(t.inode) ?? 1) - 1); names.delete(a); }
  }
  const resolve = (n: string, depth = 0): { inode: number } | null => { const t = names.get(n); if (!t || depth > 8) return null; return 'inode' in t ? t : resolve(t.sym, depth + 1); };
  return { count: count.get(1) ?? 0, resolve };
}

/** Byte-range locks in arrival order: granted unless they overlap a granted lock of ANOTHER owner and either is X. */
export function byteLocks(reqs: { owner: string; mode: 'S' | 'X'; start: number; end: number }[]) {
  const granted: typeof reqs = [];
  const ok: number[] = [];
  reqs.forEach((r, i) => {
    const clash = granted.some((g) => g.owner !== r.owner && g.start <= r.end && r.start <= g.end && (g.mode === 'X' || r.mode === 'X'));
    if (!clash) { granted.push(r); ok.push(i + 1); }
  });
  return { granted: ok };
}

/** Resolve a path against a current directory (handles ., .., //, absolute paths). */
export function resolvePath(cwd: string, path: string) {
  const parts = (path.startsWith('/') ? [] : cwd.split('/')).concat(path.split('/'));
  const out: string[] = [];
  for (const p of parts) { if (!p || p === '.') continue; if (p === '..') out.pop(); else out.push(p); }
  return '/' + out.join('/');
}

/** Direct access: record n of size R in blocks of size B (no spanning unless span = true). */
export function recordLocate(n: number, R: number, B: number, span = false) {
  if (span) { const byte = n * R; return { perBlock: B / R, block: Math.floor(byte / B), offset: byte % B }; }
  const k = Math.floor(B / R);
  return { perBlock: k, block: Math.floor(n / k), offset: (n % k) * R };
}

/** ACL checked top-down: for each right, the first entry that matches the user (directly or by group) AND names that right decides. */
export function aclRights(entries: { who: string; allow: boolean; rights: string }[], user: string, groups: string[]) {
  const matches = (w: string) => w === 'everyone' || w === user || groups.includes(w);
  return ['r', 'w'].filter((right) => { const e = entries.find((x) => matches(x.who) && x.rights.includes(right)); return !!e && e.allow; }).join('') || 'none';
}
