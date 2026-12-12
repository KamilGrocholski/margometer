# 0078. A tool answers its help, and its task says what it does

- **Status:** Accepted
- **Date:** 2026-12-12

## Context

On 2026-12-12, at `bbd984fb`, `deno.json` ran 26 tools under `tools/` through 28 tasks. They read
their command lines three ways: a positional word (`status | fetch | freeze`), `@std/cli`'s
`parseArgs` with an `unknown` callback each wrote for itself, or `Deno.args` handed straight to the
reader of recordings. None answered `--help`. A mistake ended four different ways:

- `deno task fight:figures status` opened a file called `status` and threw a stack trace.
- `deno task margonem:help` threw a one-line `usage:`.
- `deno task fight:life --oops` read `--oops` as a recording to open.
- `deno task margonem:keys anything` printed the key count, because only the word `freeze` was
  looked for.

Names said little of what a tool does — `fight:life`, `panel:cards`, `margonem:shape`, `e2e` — and
the file behind a task was often named something else: `fight:openers` ran `turn-reading.ts`,
`panel:cards` ran `card-height.ts`, `margonem:shape` read the recordings and not the game. Every
tool's failure class stood in `tools/margometer-tool-error.ts`, away from the code that threw it.

The maintainer asked for every tool to have a help, to show it by itself when it does not recognise
a word typed to it, for longer names that say what a tool is for, for each file to be named for its
tool, and for each failure to stand in the tool's own file.

## Decision

Decided with the maintainer on 2026-12-12.

**A tool declares its command line once, and its help is written from the declaration.**
`tools/command-line.ts` reads a line against a `COMMAND_LINE` record: its task, one sentence of what
it is for, its commands, its flags with the values they take, what follows them, and examples.
`--help` or `-h` anywhere before `--` prints the help. The record is the only place a tool's words
are spelled, so a help cannot drift from what the tool reads.

**A word the declaration does not hold answers what was not understood and the help, exit 64.** An
unknown flag or command, a missing command, a value outside a flag's choices, an operand where none
is taken, and a recording that is not on disk are each said in one line on the error stream, the
help after it. 64 is `sysexits.h`'s `EX_USAGE`: `margonem:readings` already exits 2 and 3 as
verdicts, and a tool's own throw exits 1. This is the one failure in `tools/` that is not thrown,
because its mark is the help and a stack trace above it is noise.

Rejected: `parseArgs` under the declaration. It reads `12` as a number and `--no-cases` as a
negation, and each tool had to refuse both by hand; the line is walked instead.

Rejected: a thrown `CommandLineError` caught at the entry. The catch would be a broad one outside
`attempt`, and a command line is not one of the boundaries **E5** names for `tools/`.

**A task is `area:what-it-does`, and the tool's file is the task with `:` read as `-`.**
`fight:turns-taken` runs `tools/fight-turns-taken.ts`; `preview:serve-fabricated` is `preview:serve`
plus a flag and runs its file. The areas are what a tool acts on: `fight:` the recordings, `panel:`
the panel, `preview:` the page, `margonem:` the game's own readings. The tests follow their tools'
files. Every task carries the declaration's summary as its `deno.json` description, so a bare
`deno task` lists what each one is for.

**The former names stay, as tasks pointing at the new ones.** A task named for the old one runs
`deno task <new>`, which hands on what was typed after it, `--help` included. No document outside
`docs/adr/` runs a former name: an alias is for fingers that learned it, and the tree teaches the
new one.

Rejected: no aliases. The maintainer chose to keep them.

**A tool's failure class stands in the file that throws it.** A failure shared by several tools
stands in the shared module that raises it: `RecordingReadError` in `tools/recorded-material.ts`,
`CommandLineError` in `tools/command-line.ts`. `tools/margometer-tool-error.ts` keeps only the
abstract base, and a class's `code` is the literal it passes.

## Consequences

- `AGENTS.md` **E13** states where a failure class stands and the command line's exception; **N23**
  states the naming and the declaration. `tests/repository/tool-commands.test.ts` holds both.
- The decision records keep the names and paths of their day. `tests/repository/cited-paths.test.ts`
  excuses each renamed file they cite.
- The banners of `frozen/` name the new task and tool, and a banner is part of what a freeze
  compares, so each reading under one was re-dated to the fetch it was frozen from on 2026-12-12
  (ADR 0011).
- `tools/fight-compare-with-develop.ts` runs `develop`'s own tasks at `DEVELOP_REVISION`, which keep
  `develop`'s names.
- `TODO.md` is the maintainer's and still spells the former names.
