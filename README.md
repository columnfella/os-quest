# OS Quest

> **About this repository:** this is my own project. I built it on my personal GitHub account and migrated it here, to my professional account, with its full commit history (original dates and messages). — Saadeddine El Hajjaji
>
> **Course content is left out on purpose:** the question banks, lessons and exam material belong to the course, so they were removed from every commit. The commits, their messages and dates are unchanged. What you see here is the software: engine, UI, API, tooling and tests. It needs your own content files to run (format: [content/README.md](content/README.md)).

Practice for the **CSC 3351 Operating Systems final**: main memory, virtual memory, mass storage and file systems
(Silberschatz, *Operating System Concepts* 10e, ch. 9, 10, 11, 13–14). Same engine as PostgreSQL Quest (Next.js 15,
React 19, TypeScript), with an Ubuntu/GNOME look.

- **OS Lab**: every calculation question of the mock finals (versions 3 and 4), same wording, graded by real
  simulators. **New numbers** draws a variant, like the final will. After checking, a diagram shows every step
  (frame table, disk head path, memory bars, address bits, RAID stripes). Plus more practice per chapter.
- **Mock final exam**: 20 multiple-choice questions, 1 h 50, drawn from the mock-exam questions of each chapter.
- **Learn**: 14 interactive lessons following the os-book.com slides (ch. 9, 10, 11, 14), each with a live simulator, the slide examples and practice questions.
- **Quiz, key concepts, cheat sheets, match games** per chapter.
- **Terminal** (Ctrl+` or the dock): `pagerep`, `disk`, `translate`, `reloc`, `eat`, `raid`, `inode`… run the same
  simulators on your own numbers. `help` lists them.
- **Reference sheet**: formulas and comparison tables, as a side panel. Progress by username, saved in the browser.

## Run

    npm install
    npm run dev     # http://localhost:3000
    npm test        # simulators vs the slides' and mocks' numbers, every lab, 300 variants per mock question
    npm run build

Topics follow the os-book.com slides; quiz and lab text is original except the mock-exam questions, which
reproduce the course's mock finals for practice.

## License

Copyright © 2026 Saadeddine El Hajjaji. **All rights reserved.** You can read the code here, but using, copying, changing or selling it needs my written permission. See [LICENSE](LICENSE). Third-party parts keep their own licenses.
