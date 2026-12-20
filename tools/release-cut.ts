/**
 * A release cut in the order `docs/releasing.md` gives: where it stands, what must hold before the
 * number moves, the release commit's changes, the three pushes, and what the tag turned into. Every
 * state is read, never remembered: refs by `git ls-remote` against the public address, runs and the
 * release through GitHub's public API, Greasy Fork's copy through its own, none asking for
 * credentials but a workflow's own token.
 * `publish` pushes in G7's order and waits where G7 waits, so it is the maintainer's to run (G1);
 * nothing here commits, and the release commit stays a person's (ADR 0079). `await-check` is what
 * the workflows publishing a commit ask instead of running the gate over it again.
 */

import { assert, assertStrictEquals } from "@std/assert";
import { delay } from "@std/async";
import { parseJson } from "#/libs/json-text.ts";
import {
    type FieldKeys,
    getListField,
    getTextField,
    isRecord,
    type UnknownRecord,
} from "#/libs/unknown-value.ts";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import {
    CONFIGURATION_FILE,
    encodeUserscriptBanner,
    HOMEPAGE,
    METADATA_NAME,
    parseDeclaredVersion,
    USERSCRIPT_NAME,
} from "./build-userscript.ts";
import { tallyDecodingStatus } from "./fight-decoding-status.ts";
import { isSameBesideVersion, SHOT_DIRECTORY, SIDECAR_NAME } from "./panel-screenshots.ts";
import { formatSiteVersionLine, INSTALL_ADDRESS } from "./preview-build-site.ts";
import { readRecordedMaterial, replayRecordedMaterial } from "./recorded-material.ts";
import {
    CHANGELOG_FILE,
    CHANGELOG_LINES_MAXIMUM,
    composeReleaseNotes,
    lookupChangelogSection,
} from "./release-notes.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import { type CommandLine, readCommandLine } from "./command-line.ts";

/** A release that cannot go on from where it stands: a check that does not hold, a run gone red. */
export class ReleaseCutError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("ReleaseCut", reason, options);
    }
}

/** The step a release waits on, in G7's order; a step that failed stops it. */
export const RELEASE_TAKT = {
    commit: "commit",
    pushDevelop: "push-develop",
    awaitCheck: "await-check",
    checkFailed: "check-failed",
    pushMain: "push-main",
    pushTag: "push-tag",
    awaitRelease: "await-release",
    releaseFailed: "release-failed",
    awaitPages: "await-pages",
    pagesFailed: "pages-failed",
    released: "released",
} as const;
export type ReleaseTakt = VocabularyWord<typeof RELEASE_TAKT>;

/** A workflow's newest run on a commit, as a release waits on it. */
export const RUN_VERDICT = {
    absent: "absent",
    going: "going",
    green: "green",
    red: "red",
} as const;
export type RunVerdict = VocabularyWord<typeof RUN_VERDICT>;

/** Where a release stands, read in one round: refs, what develop holds, and the runs. */
export interface ReleaseState {
    readonly localDevelop: string;
    readonly remoteDevelop: string | null;
    readonly remoteMain: string | null;
    readonly remoteTag: string | null;
    /** What develop's commit lacks of a release at the declared number; none once it is one. */
    readonly gaps: readonly string[];
    readonly check: RunVerdict;
    readonly release: RunVerdict;
    readonly pages: RunVerdict;
}

export interface WorkflowRun {
    readonly name: string;
    readonly branch: string;
    readonly status: string;
    readonly conclusion: string | null;
}

export interface PublishedAsset {
    readonly name: string;
    readonly address: string;
}

export interface PublishedRelease {
    readonly body: string;
    readonly assets: readonly PublishedAsset[];
}

/** What `screenshots/taken-at.json` says of a set that a release reads. */
export interface ShotSet {
    readonly version: string;
    readonly fight: string;
    readonly entries: readonly number[];
    readonly names: readonly string[];
}

/** One line a step prints, and whether what it says holds. */
interface CheckedRow {
    readonly isHeld: boolean;
    readonly says: string;
}

const CUT_COMMAND = {
    status: "status",
    check: "check",
    prepare: "prepare",
    publish: "publish",
    verify: "verify",
    awaitCheck: "await-check",
} as const;
const VERSION_OPERAND = {
    name: "version",
    summary: "the number the release ships as, as 1.2.3",
    minimum: 1,
    maximum: 1,
    choices: null,
    isPath: false,
} as const;
export const COMMAND_LINE = {
    task: "release:cut",
    summary:
        "A release cut step by step, in the order docs/releasing.md gives: where it stands, the checks, the release commit's changes, the pushes and what the tag turned into.",
    commands: [
        {
            name: CUT_COMMAND.status,
            summary: "where the release stands, here and on GitHub, and the step after it",
            operands: null,
        },
        {
            name: CUT_COMMAND.check,
            summary: "what must hold before the number moves: branch, tree, changelog, readings",
            operands: VERSION_OPERAND,
        },
        {
            name: CUT_COMMAND.prepare,
            summary: "the checks, the number, the pictures, the gate and the browser suite",
            operands: VERSION_OPERAND,
        },
        {
            name: CUT_COMMAND.publish,
            summary: "the maintainer's: develop, its check, main, the tag, the release, verify",
            operands: null,
        },
        {
            name: CUT_COMMAND.verify,
            summary:
                "what the tag turned into: both files, the notes, the metadata, the page, Greasy Fork",
            operands: { ...VERSION_OPERAND, minimum: 0 },
        },
        {
            name: CUT_COMMAND.awaitCheck,
            summary: "a workflow's: wait for check on develop's push of a commit; 1 unless green",
            operands: {
                name: "commit",
                summary: "the commit's full sha, as a workflow's GITHUB_SHA states it",
                minimum: 1,
                maximum: 1,
                choices: null,
                isPath: false,
            },
        },
    ],
    flags: [],
    operands: null,
    examples: [
        "deno task release:cut status",
        "deno task release:cut check 0.27.0",
        "deno task release:cut prepare 0.27.0",
        "deno task release:cut publish",
        "deno task release:cut verify 0.26.0",
        'deno task release:cut await-check "$GITHUB_SHA"',
    ],
} as const satisfies CommandLine;

const GITHUB_ADDRESS = "https://github.com/";
const GITHUB_API_ADDRESS = "https://api.github.com/repos/";
const PAGES_HOST_SUFFIX = ".github.io";
/** Spelled as each workflow's `name:`, which the test beside this holds level. */
export const WORKFLOW_NAME = { check: "check", release: "release", pages: "pages" } as const;
const RUN_STATUS_COMPLETED = "completed";
const RUN_CONCLUSION_SUCCESS = "success";
const RUNS_FIELDS = { runs: "workflow_runs" } as const;
const RUN_FIELDS = {
    name: "name",
    branch: "head_branch",
    status: "status",
    conclusion: "conclusion",
} as const;
const RELEASE_FIELDS = { body: "body", assets: "assets" } as const;
const ASSET_FIELDS = { name: "name", address: "browser_download_url" } as const;
/** Greasy Fork answers a script's page as JSON where `.json` follows it (read 2026-12-20). */
const GREASY_FORK_ANSWER_SUFFIX = ".json";
const GREASY_FORK_SCRIPT_FIELDS = { version: "version" } as const;
const SET_FIELDS = { version: "version", fight: "fight", shots: "shots" } as const;
const SHOT_FIELDS = { name: "name", entry: "entry" } as const;
/** The API's page; a commit carries one run per workflow and push, three workflows and a retry. */
const RUNS_PER_PAGE = 30;
const ASSETS_MAXIMUM = 16;
const SHOTS_MAXIMUM = 16;
const REMOTE_REFS_MAXIMUM = 16;
/**
 * `check` ran 3 to 4 minutes on `develop`, `release` 2 to 3 and `pages` 2 to 3 on a tag's push
 * (the API's last forty runs, 2026-12-12). Half a minute keeps a publish under the unauthenticated
 * API's sixty requests an hour, and two hours of rounds is a run that hangs.
 */
const POLL_EVERY_MILLISECONDS = 30_000;
const PUBLISH_ROUNDS_MAXIMUM = 240;
/** Forty minutes of rounds: a check that has not finished by then is one that hangs. */
const CHECK_ROUNDS_MAXIMUM = 80;
/** Set in a workflow, where the runners share an address and its sixty unauthenticated requests. */
const TOKEN_VARIABLE = "GITHUB_TOKEN";
const REMOTE = "origin";
const DEVELOP = "develop";
const MAIN = "main";
const DEVELOP_REF = `refs/heads/${DEVELOP}`;
const MAIN_REF = `refs/heads/${MAIN}`;
const TAG_PREFIX = "v";
const TAGS_REF_PREFIX = "refs/tags/";
/** The maintainer's hand-kept list, modified at will and never part of a release (G4). */
const KEPT_BY_HAND = "TODO.md";
const RELEASE_PATHS = [CHANGELOG_FILE, CONFIGURATION_FILE, SHOT_DIRECTORY];
const SIDECAR_PATH = `${SHOT_DIRECTORY}/${SIDECAR_NAME}`;
const UNRELEASED = "Niewydane";
const UNRELEASED_HEADING = `## [${UNRELEASED}]`;
const DECLARATION_OPENER = '"version": "';
const VERSION_PARTS = 3;
const VERSION_SEPARATOR = ".";
const DIGITS = "0123456789";
const STATUS_PATH_COLUMN = 3;
const HELD_MARK = "✓";
const UNHELD_MARK = "✗";
const LABEL_WIDTH = 20;
const SHA_SHORT_LENGTH = 10;
/** `HH:MM:SS`, which `toTimeString` opens with in the machine's zone. */
const CLOCK_LENGTH = 8;
const TAKT_SAYS: Readonly<Record<ReleaseTakt, string>> = {
    [RELEASE_TAKT.commit]: "develop does not hold the release commit yet",
    [RELEASE_TAKT.pushDevelop]: "develop is to be pushed",
    [RELEASE_TAKT.awaitCheck]: "check is to go green on develop's push",
    [RELEASE_TAKT.checkFailed]: "check went red on develop's push",
    [RELEASE_TAKT.pushMain]: "main is to be advanced to develop and pushed",
    [RELEASE_TAKT.pushTag]: "the tag is to be pushed",
    [RELEASE_TAKT.awaitRelease]: "the release run is to go green on the tag",
    [RELEASE_TAKT.releaseFailed]: "the release run went red on the tag",
    [RELEASE_TAKT.awaitPages]: "the page is to be published from main",
    [RELEASE_TAKT.pagesFailed]: "the page's run went red on main",
    [RELEASE_TAKT.released]: "released",
};
const FAILED_TAKTS: readonly ReleaseTakt[] = [
    RELEASE_TAKT.checkFailed,
    RELEASE_TAKT.releaseFailed,
    RELEASE_TAKT.pagesFailed,
];
const PUSH_TAKTS: readonly ReleaseTakt[] = [
    RELEASE_TAKT.pushDevelop,
    RELEASE_TAKT.pushMain,
    RELEASE_TAKT.pushTag,
];
/** Step 1's and step 5's lines a person reads, which no machine can (`docs/releasing.md`). */
const READ_BEFORE = [
    "every [Niewydane] entry against the last tag's tree, and every change since it against the entries",
    "both READMEs, sentence by sentence, and the band the published page opens with",
];
const READ_AFTER = [
    "install the published file, open a fight and the panel's options: they state the number",
    "the published page's panel states the number in its options",
];

/**
 * The step a release waits on, from where it stands. A tag pushed is past every push; a commit
 * that is no release yet is before every one.
 */
export function prepareNextTakt(state: Readonly<ReleaseState>): ReleaseTakt {
    assert(state.localDevelop.length > 0, "a release stands on a commit");
    if (state.remoteTag !== null) {
        if (state.release === RUN_VERDICT.red) return RELEASE_TAKT.releaseFailed;
        if (state.release !== RUN_VERDICT.green) return RELEASE_TAKT.awaitRelease;
        if (state.pages === RUN_VERDICT.red) return RELEASE_TAKT.pagesFailed;
        if (state.pages !== RUN_VERDICT.green) return RELEASE_TAKT.awaitPages;
        return RELEASE_TAKT.released;
    }
    if (state.gaps.length > 0) return RELEASE_TAKT.commit;
    if (state.remoteDevelop !== state.localDevelop) return RELEASE_TAKT.pushDevelop;
    if (state.check === RUN_VERDICT.red) return RELEASE_TAKT.checkFailed;
    if (state.check !== RUN_VERDICT.green) return RELEASE_TAKT.awaitCheck;
    if (state.remoteMain !== state.localDevelop) return RELEASE_TAKT.pushMain;
    return RELEASE_TAKT.pushTag;
}

/** Where the release stands, and the step after it. Reads, and changes nothing. */
async function writeReleaseStatus(): Promise<void> {
    const version = parseDeclaredVersion(readTextFile(CONFIGURATION_FILE));
    const state = await readReleaseState(version);
    const takt = prepareNextTakt(state);
    const unreleased = lookupChangelogSection(readTextFile(CHANGELOG_FILE), UNRELEASED) ?? "";
    const lines = [
        formatLabelled("declared", version),
        formatLabelled("last tag", readLastTag() ?? "none"),
        formatLabelled("branch", readGitText(["rev-parse", "--abbrev-ref", "HEAD"])),
        formatLabelled("stray changes", formatStrayChanges(readStrayChanges([KEPT_BY_HAND]))),
        formatLabelled(UNRELEASED_HEADING, unreleased.length > 0 ? "has entries" : "empty"),
        formatLabelled("develop", formatRefPair(state.localDevelop, state.remoteDevelop)),
        formatLabelled("main on GitHub", formatShortSha(state.remoteMain)),
        formatLabelled(`tag ${formatTagName(version)}`, formatShortSha(state.remoteTag)),
        formatLabelled("check on develop", state.check),
        formatLabelled("release run", state.release),
        formatLabelled("pages run", state.pages),
        formatLabelled("stands at", TAKT_SAYS[takt]),
    ];
    console.log(lines.join("\n"));
    if (takt === RELEASE_TAKT.released) {
        const step = unreleased.length > 0
            ? `deno task release:cut check <the number after ${version}>`
            : "nothing waits to be released";
        console.log(formatLabelled("next", step));
    } else if (takt === RELEASE_TAKT.commit) {
        console.log(state.gaps.map((gap) => formatLabelled("not a release", gap)).join("\n"));
        console.log(
            formatLabelled("next", `deno task release:cut prepare ${version}, then commit`),
        );
    } else {
        console.log(formatLabelled("next", "the maintainer runs deno task release:cut publish"));
    }
}

/**
 * The refs on GitHub, what develop's commit holds, and the runs on the commits the refs name. Runs
 * are asked once a commit, because a release commit is develop's, main's and the tag's at once.
 */
async function readReleaseState(version: string): Promise<ReleaseState> {
    const tagRef = `${TAGS_REF_PREFIX}${formatTagName(version)}`;
    const localDevelop = readGitText(["rev-parse", DEVELOP_REF]);
    const refs = parseRemoteRefs(
        readGitText(["ls-remote", HOMEPAGE, DEVELOP_REF, MAIN_REF, tagRef]),
    );
    const remoteDevelop = refs.get(DEVELOP_REF) ?? null;
    const remoteMain = refs.get(MAIN_REF) ?? null;
    const remoteTag = refs.get(tagRef) ?? null;
    const gaps = composeReleaseGaps(
        readGitText(["show", `${DEVELOP_REF}:${CONFIGURATION_FILE}`]),
        readGitText(["show", `${DEVELOP_REF}:${CHANGELOG_FILE}`]),
        readGitText(["show", `${DEVELOP_REF}:${SIDECAR_PATH}`]),
        version,
    );
    const runsBySha = new Map<string, readonly WorkflowRun[]>();
    for (const sha of [remoteDevelop, remoteMain, remoteTag]) {
        if (sha === null) continue;
        if (runsBySha.has(sha)) continue;
        runsBySha.set(sha, await readWorkflowRuns(sha));
    }
    assert(runsBySha.size <= 3, "runs are asked once a commit, for three refs at most");
    const developRuns = remoteDevelop === localDevelop ? runsBySha.get(localDevelop) ?? [] : [];
    const tagRuns = remoteTag === null ? [] : runsBySha.get(remoteTag) ?? [];
    const mainRuns = remoteMain === null ? [] : runsBySha.get(remoteMain) ?? [];
    return {
        localDevelop,
        remoteDevelop,
        remoteMain,
        remoteTag,
        gaps,
        check: decodeRunVerdict(developRuns, WORKFLOW_NAME.check, DEVELOP),
        release: decodeRunVerdict(tagRuns, WORKFLOW_NAME.release, formatTagName(version)),
        pages: decodeRunVerdict(mainRuns, WORKFLOW_NAME.pages, MAIN),
    };
}

/** Every run of every workflow on a commit, newest first. */
async function readWorkflowRuns(sha: string): Promise<readonly WorkflowRun[]> {
    assert(sha.length > 0, "runs are asked for a commit");
    const address = `${composeApiAddress()}/actions/runs?head_sha=${sha}&per_page=${RUNS_PER_PAGE}`;
    const text = await readAnswerText(address);
    if (text === null) throw new ReleaseCutError(`${address} answered that there is no such list`);
    return requireWorkflowRuns(parseAnswerJson(text, address));
}

/** `owner/name`, off the address the banner already states. */
function composeApiAddress(): string {
    assert(HOMEPAGE.startsWith(GITHUB_ADDRESS), "the repository lives on GitHub");
    return `${GITHUB_API_ADDRESS}${HOMEPAGE.slice(GITHUB_ADDRESS.length)}`;
}

/**
 * An answer's whole text, or null where the address answers that nothing is there. The network is
 * a tool's boundary (E5); a body broken off after its status rejects in `text()`, not in `fetch`.
 */
async function readAnswerText(address: string): Promise<string | null> {
    assert(address.startsWith("https://"), "an address is asked over TLS");
    let response: Response;
    try {
        response = await fetch(address, { headers: composeApiHeaders(address) });
    } catch (failure) {
        throw new ReleaseCutError(`${address} did not answer`, { cause: failure });
    }
    if (response.status === 404) {
        await response.body?.cancel();
        return null;
    }
    if (!response.ok) throw new ReleaseCutError(`${address} answered ${response.status}`);
    try {
        return await response.text();
    } catch (failure) {
        throw new ReleaseCutError(`${address} broke off its answer`, { cause: failure });
    }
}

/** A workflow's token, and only to the API: a file or a page is asked for as anybody asks. */
function composeApiHeaders(address: string): Record<string, string> {
    assert(address.startsWith("https://"), "a token goes nowhere but over TLS");
    const token = Deno.env.get(TOKEN_VARIABLE) ?? "";
    if (token.length === 0) return {};
    if (!address.startsWith(GITHUB_API_ADDRESS)) return {};
    return { authorization: `Bearer ${token}` };
}

function parseAnswerJson(text: string, address: string): unknown {
    assert(address.length > 0, "an answer is parsed beside where it came from");
    const parsed = parseJson(text);
    if (parsed instanceof Error) {
        throw new ReleaseCutError(`${address} answered no JSON`, { cause: parsed });
    }
    return parsed;
}

/** The newest `v…` tag this clone holds, or null where it holds none. */
function readLastTag(): string | null {
    const tags = readGitText(["tag", "--list", `${TAG_PREFIX}*`, "--sort=-v:refname"]);
    const newest = tags.split("\n")[0] ?? "";
    return newest.length > 0 ? newest : null;
}

function readGitText(args: readonly string[]): string {
    assert(args.length > 0, "git is asked something");
    const asked = new Deno.Command("git", { args: [...args], stderr: "piped" }).outputSync();
    if (!asked.success) {
        const said = new TextDecoder().decode(asked.stderr).trim();
        throw new ReleaseCutError(`git would not answer ${args.join(" ")}: ${said}`);
    }
    // Only the end: `git status --porcelain` opens a line with a column that may be a space.
    return new TextDecoder().decode(asked.stdout).trimEnd();
}

/** The changes the tree holds outside the paths named, as `git status` spells each. */
function readStrayChanges(allowed: readonly string[]): string[] {
    const porcelain = readGitText(["status", "--porcelain", "--untracked-files=all"]);
    return lookupStrayChanges(porcelain, allowed);
}

function formatStrayChanges(stray: readonly string[]): string {
    if (stray.length === 0) return `none beside ${KEPT_BY_HAND}`;
    return stray.join(", ");
}

function formatTagName(version: string): string {
    assert(version.length > 0, "a tag names a number");
    return `${TAG_PREFIX}${version}`;
}

function formatLabelled(label: string, text: string): string {
    assert(label.length > 0, "a line is labelled");
    return `${label.padEnd(LABEL_WIDTH)}${text}`;
}

function formatRefPair(local: string, remote: string | null): string {
    assert(local.length > 0, "a local ref names a commit");
    if (remote === local) return `pushed, ${formatShortSha(local)}`;
    return `${formatShortSha(local)} here, ${formatShortSha(remote)} on GitHub`;
}

function formatShortSha(sha: string | null): string {
    if (sha === null) return "not on GitHub";
    return sha.slice(0, SHA_SHORT_LENGTH);
}

function readTextFile(path: string): string {
    assert(path.length > 0, "a file is read from somewhere");
    try {
        return Deno.readTextFileSync(path);
    } catch (failure) {
        throw new ReleaseCutError(`${path} cannot be read`, { cause: failure });
    }
}

/** `git ls-remote`'s answer, a ref to the commit it names. */
export function parseRemoteRefs(text: string): Map<string, string> {
    const lines = text.split("\n").filter((line) => line.length > 0);
    if (lines.length > REMOTE_REFS_MAXIMUM) {
        throw new ReleaseCutError(
            `git ls-remote named ${lines.length} refs, past the ${REMOTE_REFS_MAXIMUM} asked`,
        );
    }
    const refs = new Map<string, string>();
    for (const line of lines) {
        const separator = line.indexOf("\t");
        if (separator <= 0) throw new ReleaseCutError(`git ls-remote answered a line with no ref`);
        refs.set(line.slice(separator + 1), line.slice(0, separator));
    }
    return refs;
}

/**
 * What develop's commit lacks of a release at `version`: the declaration, the section, the
 * changelog with nothing left unreleased, and the pictures taken at the number, unmarked.
 */
export function composeReleaseGaps(
    configuration: string,
    changelog: string,
    sidecar: string,
    version: string,
): string[] {
    assert(version.length > 0, "a release is looked for at a number");
    const gaps: string[] = [];
    const declared = parseDeclaredVersion(configuration);
    if (declared !== version) gaps.push(`${CONFIGURATION_FILE} declares ${declared}`);
    const section = lookupChangelogSection(changelog, version) ?? "";
    if (section.length === 0) gaps.push(`${CHANGELOG_FILE} has no section for ${version}`);
    if (lookupChangelogSection(changelog, UNRELEASED) !== null) {
        gaps.push(`${CHANGELOG_FILE} still holds ${UNRELEASED_HEADING}`);
    }
    const taken = requireShotSet(sidecar).version;
    if (taken !== version) gaps.push(`the pictures were taken at ${taken}`);
    return gaps;
}

/** A workflow's newest run on a branch or tag; the API lists the newest first. */
export function decodeRunVerdict(
    runs: readonly WorkflowRun[],
    workflow: string,
    branch: string,
): RunVerdict {
    assert(workflow.length > 0, "a run is looked for by its workflow");
    const named = runs.filter((run) => run.name === workflow);
    const run = named.find((candidate) => candidate.branch === branch);
    if (run === undefined) return RUN_VERDICT.absent;
    if (run.status !== RUN_STATUS_COMPLETED) return RUN_VERDICT.going;
    if (run.conclusion === RUN_CONCLUSION_SUCCESS) return RUN_VERDICT.green;
    return RUN_VERDICT.red;
}

/** The API's list of runs, narrowed run by run. */
export function requireWorkflowRuns(answer: unknown): WorkflowRun[] {
    if (!isRecord(answer)) throw new ReleaseCutError("the runs answered are no record");
    const listed = getListField(answer, RUNS_FIELDS, "runs", RUNS_PER_PAGE);
    if (listed instanceof Error) {
        throw new ReleaseCutError("the runs answered are no list a page holds", { cause: listed });
    }
    const runs = (listed ?? []).map((run): WorkflowRun => {
        if (!isRecord(run)) throw new ReleaseCutError("a run answered is no record");
        // The API states `"conclusion": null` while a run goes, which the field readers take for
        // the wrong type, so a conclusion is read only off a run that completed.
        const name = requireText(run, RUN_FIELDS, "name");
        const branch = requireText(run, RUN_FIELDS, "branch");
        const status = requireText(run, RUN_FIELDS, "status");
        const isCompleted = status === RUN_STATUS_COMPLETED;
        const conclusion = isCompleted ? requireText(run, RUN_FIELDS, "conclusion") : null;
        return { name, branch, status, conclusion };
    });
    assert(runs.length <= RUNS_PER_PAGE, "no more runs than a page holds");
    return runs;
}

/** A field that is text and is there; an answer without it is not the answer asked for. */
function requireText<Field extends string>(
    record: UnknownRecord,
    keys: FieldKeys<Field>,
    field: Field,
): string {
    const text = getTextField(record, keys, field);
    if (text instanceof Error) throw new ReleaseCutError(`${field} is no text`, { cause: text });
    if (text === null) throw new ReleaseCutError(`${field} is not stated`);
    return text;
}

/** `screenshots/taken-at.json`, narrowed to what a release reads of it. */
export function requireShotSet(text: string): ShotSet {
    const parsed = parseJson(text);
    if (parsed instanceof Error) {
        throw new ReleaseCutError(`${SIDECAR_PATH} is no JSON`, { cause: parsed });
    }
    if (!isRecord(parsed)) throw new ReleaseCutError(`${SIDECAR_PATH} is no record`);
    const shots = getListField(parsed, SET_FIELDS, "shots", SHOTS_MAXIMUM);
    if (shots instanceof Error) {
        throw new ReleaseCutError(`${SIDECAR_PATH} lists no pictures`, { cause: shots });
    }
    const entries: number[] = [];
    const names: string[] = [];
    for (const shot of shots ?? []) {
        if (!isRecord(shot)) throw new ReleaseCutError(`a picture in ${SIDECAR_PATH} is no record`);
        const fedThrough = shot[SHOT_FIELDS.entry];
        if (typeof fedThrough !== "number") {
            throw new ReleaseCutError(`a picture in ${SIDECAR_PATH} names no entry`);
        }
        entries.push(fedThrough);
        names.push(requireText(shot, SHOT_FIELDS, "name"));
    }
    return {
        version: requireText(parsed, SET_FIELDS, "version"),
        fight: requireText(parsed, SET_FIELDS, "fight"),
        entries,
        names,
    };
}

/** The paths of `git status --porcelain` that no path named holds, itself or as a directory. */
export function lookupStrayChanges(porcelain: string, allowed: readonly string[]): string[] {
    const paths = porcelain.split("\n")
        .filter((line) => line.length > STATUS_PATH_COLUMN)
        .map((line) => line.slice(STATUS_PATH_COLUMN));
    return paths.filter((path) => {
        const holding = allowed.filter((kept) => path === kept || path.startsWith(`${kept}/`));
        return holding.length === 0;
    });
}

/** `x.y.z`, three whole numbers with no leading nought, or null where the text is not one. */
export function parseReleaseVersion(text: string): readonly number[] | null {
    const parts = text.split(VERSION_SEPARATOR);
    if (parts.length !== VERSION_PARTS) return null;
    const numbers: number[] = [];
    for (const digits of parts) {
        if (digits.length === 0) return null;
        if (![...digits].every((character) => DIGITS.includes(character))) return null;
        if (digits.length > 1) {
            if (digits.startsWith("0")) return null;
        }
        numbers.push(Number(digits));
    }
    assertStrictEquals(numbers.length, VERSION_PARTS, "a version is read in all its parts");
    return numbers;
}

/** Whether a version comes after another: by major, then minor, then patch. */
export function isVersionAfter(
    candidate: readonly number[],
    earlier: readonly number[],
): boolean {
    assertStrictEquals(candidate.length, VERSION_PARTS, "a version has its three parts");
    assertStrictEquals(earlier.length, VERSION_PARTS, "and so does the one it is held against");
    for (let index = 0; index < VERSION_PARTS; index += 1) {
        const ahead = candidate[index] ?? 0;
        const behind = earlier[index] ?? 0;
        if (ahead !== behind) return ahead > behind;
    }
    return false;
}

/**
 * Step 2's changes, left in the tree for a person to commit: the checks, the changelog and the
 * declaration at the number, the pictures, then the gate and the browser suite over them.
 */
function writePreparedRelease(version: string): void {
    const isHeld = writeReleaseCheck(version, [KEPT_BY_HAND, ...RELEASE_PATHS]);
    if (!isHeld) throw new ReleaseCutError("a check above does not hold, and nothing was changed");
    // The changelog and the declaration at the number, each once however often this runs.
    {
        const changelog = readTextFile(CHANGELOG_FILE);
        if (lookupChangelogSection(changelog, version) === null) {
            const date = formatReleaseDate(new Date());
            writeTextFile(CHANGELOG_FILE, composeChangelogRelease(changelog, version, date));
        }
        const configuration = readTextFile(CONFIGURATION_FILE);
        if (parseDeclaredVersion(configuration) !== version) {
            writeTextFile(CONFIGURATION_FILE, composeDeclaredVersion(configuration, version));
        }
    }
    const before = requireShotSet(readGitText(["show", `HEAD:${SIDECAR_PATH}`]));
    if (!executeCommand("deno", ["task", "panel:screenshots", "--release"])) {
        throw new ReleaseCutError("the pictures were not taken; the number stays in the tree");
    }
    const after = requireShotSet(readTextFile(SIDECAR_PATH));
    if (after.version !== version) {
        throw new ReleaseCutError(`the pictures state ${after.version}, not ${version}`);
    }
    console.log(
        [
            formatLabelled("fight", formatChange(before.fight, after.fight)),
            formatLabelled(
                "entries",
                formatChange(before.entries.join(" "), after.entries.join(" ")),
            ),
            "open every one before the commit (docs/releasing.md, step 2):",
            ...after.names.map((name) => `  ${SHOT_DIRECTORY}/${name}`),
        ].join("\n"),
    );
    executeGit(["add", "--", ...RELEASE_PATHS]);
    if (!executeCommand("deno", ["task", "check"])) {
        throw new ReleaseCutError("the gate is red; the release's changes stay in the tree");
    }
    if (!executeCommand("deno", ["task", "test:end-to-end"])) {
        throw new ReleaseCutError(
            "the browser suite is red; the release's changes stay in the tree",
        );
    }
    console.log(
        [
            `${version} is ready to commit:`,
            `  git commit -m "build(release): ${version}, and what it is"`,
            "then the maintainer runs: deno task release:cut publish",
        ].join("\n"),
    );
}

/**
 * The checks of step 1, each printed, and whether all hold. `stray` names what the tree may hold
 * changed: a check before the number moves allows only the hand-kept list, a prepare run again its
 * own changes.
 */
function writeReleaseCheck(version: string, stray: readonly string[]): boolean {
    const rows: CheckedRow[] = [];
    const branch = readGitText(["rev-parse", "--abbrev-ref", "HEAD"]);
    rows.push({
        isHeld: branch === DEVELOP,
        says: `on ${branch}, and a release is cut on ${DEVELOP}`,
    });
    // The number: well formed, past the last tag, and not a tag already.
    {
        const parsed = parseReleaseVersion(version);
        const lastTag = readLastTag();
        const tagged = lastTag === null
            ? null
            : parseReleaseVersion(lastTag.slice(TAG_PREFIX.length));
        if (parsed === null) {
            rows.push({ isHeld: false, says: `${version} is no x.y.z` });
        } else if (tagged === null) {
            rows.push({ isHeld: true, says: `${version}, and no tag stands before it` });
        } else {
            const isAfter = isVersionAfter(parsed, tagged);
            rows.push({ isHeld: isAfter, says: `${version} against the last tag, ${lastTag}` });
        }
        const tag = formatTagName(version);
        const local = readGitText(["tag", "--list", tag]);
        const remote = readGitText(["ls-remote", HOMEPAGE, `${TAGS_REF_PREFIX}${tag}`]);
        rows.push({ isHeld: local.length === 0, says: `${tag} is not a tag in this clone` });
        rows.push({ isHeld: remote.length === 0, says: `${tag} is not a tag on GitHub` });
    }
    const strayChanges = readStrayChanges(stray);
    rows.push({
        isHeld: strayChanges.length === 0,
        says: `the tree holds no change outside ${stray.join(", ")}: ${
            formatStrayChanges(strayChanges)
        }`,
    });
    // Something to release: entries waiting, or the section a prepare already moved them to.
    {
        const changelog = readTextFile(CHANGELOG_FILE);
        const waiting = lookupChangelogSection(changelog, UNRELEASED) ?? "";
        const moved = lookupChangelogSection(changelog, version) ?? "";
        rows.push({
            isHeld: waiting.length + moved.length > 0,
            says: `${CHANGELOG_FILE} has entries under ${UNRELEASED_HEADING} or ${version}`,
        });
    }
    console.log(`${COMMAND_LINE.task}: the readings, as W10 asks`);
    const isCurrent = executeCommand("deno", ["task", "--quiet", "margonem:readings", "status"]);
    rows.push({ isHeld: isCurrent, says: "every reading of the game is current" });
    // The decoding, counted over the recordings rather than worded.
    {
        const status = tallyDecodingStatus(replayRecordedMaterial(readRecordedMaterial([])));
        const unread = status.unreadKeysByFrequency.map(([key]) => key);
        rows.push({
            isHeld: unread.length === 0,
            says: `every key is read over ${status.recordings} recordings` +
                (unread.length === 0 ? "" : `: ${unread.join(", ")} not`),
        });
    }
    console.log(rows.map(formatCheckedRow).join("\n"));
    console.log(["read by a person:", ...READ_BEFORE.map((line) => `  - ${line}`)].join("\n"));
    return rows.every((row) => row.isHeld);
}

function formatCheckedRow(row: Readonly<CheckedRow>): string {
    assert(row.says.length > 0, "a row says what it checked");
    return `${row.isHeld ? HELD_MARK : UNHELD_MARK} ${row.says}`;
}

/** A command run where a person sees it, and whether it succeeded: its exit code, never its text. */
function executeCommand(program: string, args: readonly string[]): boolean {
    assert(program.length > 0, "a command names its program");
    const ran = new Deno.Command(program, {
        args: [...args],
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
    }).outputSync();
    return ran.success;
}

function executeGit(args: readonly string[]): void {
    assert(args.length > 0, "git is asked to do something");
    if (!executeCommand("git", args)) throw new ReleaseCutError(`git ${args.join(" ")} failed`);
}

function writeTextFile(path: string, text: string): void {
    assert(text.length > 0, "a file is written with something in it");
    try {
        Deno.writeTextFileSync(path, text);
    } catch (failure) {
        throw new ReleaseCutError(`${path} cannot be written`, { cause: failure });
    }
}

/** A before and an after, said once where they are the same. */
function formatChange(before: string, after: string): string {
    if (before === after) return `${after}, as before`;
    return `${before} → ${after}: every alt in both READMEs is a claim to check again`;
}

/** `[Niewydane]` moved under the number and its date; refused where there is nothing to move. */
export function composeChangelogRelease(changelog: string, version: string, date: string): string {
    assert(version.length > 0, "a section is moved under a number");
    assert(date.length > 0, "and the day it ships");
    const lines = changelog.split("\n");
    if (lines.length > CHANGELOG_LINES_MAXIMUM) {
        throw new ReleaseCutError(
            `${CHANGELOG_FILE} runs past the ${CHANGELOG_LINES_MAXIMUM} lines read`,
        );
    }
    const unreleasedAt = lines.indexOf(UNRELEASED_HEADING);
    if (unreleasedAt < 0) {
        throw new ReleaseCutError(`${CHANGELOG_FILE} holds no ${UNRELEASED_HEADING} to release`);
    }
    if (lookupChangelogSection(changelog, version) !== null) {
        throw new ReleaseCutError(`${CHANGELOG_FILE} already has a section for ${version}`);
    }
    if ((lookupChangelogSection(changelog, UNRELEASED) ?? "").length === 0) {
        throw new ReleaseCutError(`${CHANGELOG_FILE}'s ${UNRELEASED_HEADING} says nothing`);
    }
    const released = lines.with(unreleasedAt, `## [${version}] — ${date}`).join("\n");
    assert(lookupChangelogSection(released, UNRELEASED) === null, "nothing is left unreleased");
    return released;
}

/** The day, in the zone of the machine cutting the release, as the changelog's headings write it. */
export function formatReleaseDate(moment: Date): string {
    assert(Number.isFinite(moment.getTime()), "a release ships on a day");
    const month = String(moment.getMonth() + 1).padStart(2, "0");
    const day = String(moment.getDate()).padStart(2, "0");
    return `${moment.getFullYear()}-${month}-${day}`;
}

/** `deno.json` declaring `version`, with every other byte of it as it was. */
export function composeDeclaredVersion(configuration: string, version: string): string {
    assert(version.length > 0, "a configuration is moved to a number");
    const opener = configuration.indexOf(DECLARATION_OPENER);
    if (opener < 0) throw new ReleaseCutError(`${CONFIGURATION_FILE} declares no version`);
    if (configuration.indexOf(DECLARATION_OPENER, opener + 1) >= 0) {
        throw new ReleaseCutError(`${CONFIGURATION_FILE} declares a version twice`);
    }
    const start = opener + DECLARATION_OPENER.length;
    const end = configuration.indexOf('"', start);
    if (end < 0) throw new ReleaseCutError(`${CONFIGURATION_FILE}'s version is never closed`);
    const declared = `${configuration.slice(0, start)}${version}${configuration.slice(end)}`;
    assertStrictEquals(parseDeclaredVersion(declared), version, "the number is what is declared");
    assert(isSameBesideVersion(configuration, declared), "and nothing else moved");
    return declared;
}

/**
 * Steps 4 and 5: each round reads where the release stands and takes the step it waits on, so a
 * publish stopped anywhere is run again and goes on from there.
 */
async function writePublishedRelease(): Promise<boolean> {
    const branch = readGitText(["rev-parse", "--abbrev-ref", "HEAD"]);
    if (branch !== DEVELOP) {
        throw new ReleaseCutError(`on ${branch}: a release is pushed from ${DEVELOP}`);
    }
    const stray = readStrayChanges([KEPT_BY_HAND]);
    if (stray.length > 0) throw new ReleaseCutError(`the tree holds changes: ${stray.join(", ")}`);
    const version = parseDeclaredVersion(readTextFile(CONFIGURATION_FILE));
    const tag = formatTagName(version);
    let taktBefore: ReleaseTakt | null = null;
    for (let round = 0; round < PUBLISH_ROUNDS_MAXIMUM; round += 1) {
        const state = await readReleaseState(version);
        const takt = prepareNextTakt(state);
        if (takt !== taktBefore) console.log(`${formatClock(new Date())} ${TAKT_SAYS[takt]}`);
        if (takt === RELEASE_TAKT.released) return await writeReleaseVerification(version);
        if (takt === RELEASE_TAKT.commit) {
            throw new ReleaseCutError(
                `develop is no release of ${version}: ${state.gaps.join("; ")}`,
            );
        }
        if (FAILED_TAKTS.includes(takt)) {
            throw new ReleaseCutError(`${TAKT_SAYS[takt]}: ${composeApiAddress()}/actions`);
        }
        if (PUSH_TAKTS.includes(takt)) {
            // ⚠️ A push the remote does not show is `Everything up-to-date` from a `main` never advanced.
            if (takt === taktBefore) {
                throw new ReleaseCutError(
                    `pushed, and GitHub does not show it: ${TAKT_SAYS[takt]}`,
                );
            }
        }
        taktBefore = takt;
        if (takt === RELEASE_TAKT.pushDevelop) {
            executeGit(["push", REMOTE, DEVELOP]);
        } else if (takt === RELEASE_TAKT.pushMain) {
            // Refuses anything but a fast-forward, which `git branch -f` would take silently.
            executeGit(["fetch", ".", `${DEVELOP}:${MAIN}`]);
            executeGit(["push", REMOTE, MAIN]);
        } else if (takt === RELEASE_TAKT.pushTag) {
            if (readGitText(["tag", "--list", tag]).length === 0) executeGit(["tag", tag, DEVELOP]);
            executeGit(["push", REMOTE, `${TAGS_REF_PREFIX}${tag}`]);
        } else {
            await delay(POLL_EVERY_MILLISECONDS);
        }
    }
    throw new ReleaseCutError(`${version} was not released in ${PUBLISH_ROUNDS_MAXIMUM} rounds`);
}

function formatClock(moment: Date): string {
    assert(Number.isFinite(moment.getTime()), "a step is said at a moment");
    return moment.toTimeString().slice(0, CLOCK_LENGTH);
}

/**
 * Step 5's checks a machine can make, each printed, and whether all hold: the release and its two
 * files, its notes, the metadata it serves, the page's run and the number on the page.
 */
async function writeReleaseVerification(version: string): Promise<boolean> {
    const tag = formatTagName(version);
    const rows: CheckedRow[] = [];
    const address = `${composeApiAddress()}/releases/tags/${tag}`;
    const answered = await readAnswerText(address);
    if (answered === null) {
        rows.push({ isHeld: false, says: `GitHub holds no release for ${tag}` });
    } else {
        const release = requirePublishedRelease(parseAnswerJson(answered, address));
        const notes = composeReleaseNotes(readTextFile(CHANGELOG_FILE), version);
        rows.push({
            isHeld: release.body.trim() === notes.trim(),
            says: `the release's notes are ${CHANGELOG_FILE}'s section and the install note`,
        });
        for (const name of [USERSCRIPT_NAME, METADATA_NAME]) {
            const asset = release.assets.find((candidate) => candidate.name === name);
            rows.push({ isHeld: asset !== undefined, says: `${name} is attached` });
        }
        const metadata = release.assets.find((candidate) => candidate.name === METADATA_NAME);
        if (metadata !== undefined) {
            const served = await readAnswerText(metadata.address);
            rows.push({
                isHeld: served === encodeUserscriptBanner(version),
                says: `${METADATA_NAME} is the banner of ${version}, which installed copies poll`,
            });
        } else {
            assert(rows.some((row) => !row.isHeld), "a missing file is already a row that fails");
        }
    }
    const state = await readReleaseState(version);
    rows.push({
        isHeld: state.pages === RUN_VERDICT.green,
        says: `the page's run on main is ${state.pages}`,
    });
    const pagesAddress = composePagesAddress(HOMEPAGE);
    const page = await readAnswerText(pagesAddress) ?? "";
    rows.push({
        isHeld: page.includes(formatSiteVersionLine(version)),
        says: `${pagesAddress} states ${version} in its band`,
    });
    // Greasy Fork takes the release from GitHub's webhook as it is published (ADR 0082).
    const scriptAddress = `${INSTALL_ADDRESS}${GREASY_FORK_ANSWER_SUFFIX}`;
    const scriptAnswer = await readAnswerText(scriptAddress);
    const served = scriptAnswer === null
        ? null
        : requirePublishedScriptVersion(parseAnswerJson(scriptAnswer, scriptAddress));
    rows.push({
        isHeld: served === version,
        says: served === version
            ? `Greasy Fork serves ${version}`
            : `Greasy Fork serves ${
                served ?? "nothing"
            }, not ${version}: read the webhook's deliveries`,
    });
    console.log(rows.map(formatCheckedRow).join("\n"));
    console.log(["read by a person:", ...READ_AFTER.map((line) => `  - ${line}`)].join("\n"));
    return rows.every((row) => row.isHeld);
}

/** The API's release, narrowed to its notes and its files. */
export function requirePublishedRelease(answer: unknown): PublishedRelease {
    if (!isRecord(answer)) throw new ReleaseCutError("the release answered is no record");
    const listed = getListField(answer, RELEASE_FIELDS, "assets", ASSETS_MAXIMUM);
    if (listed instanceof Error) {
        throw new ReleaseCutError("the release's files are no list", { cause: listed });
    }
    const assets = (listed ?? []).map((asset): PublishedAsset => {
        if (!isRecord(asset)) throw new ReleaseCutError("a file of the release is no record");
        return {
            name: requireText(asset, ASSET_FIELDS, "name"),
            address: requireText(asset, ASSET_FIELDS, "address"),
        };
    });
    const body = getTextField(answer, RELEASE_FIELDS, "body");
    if (body instanceof Error) {
        throw new ReleaseCutError("the release's notes are no text", { cause: body });
    }
    return { body: body ?? "", assets };
}

/** Greasy Fork's answer for the script, narrowed to the version it serves. */
export function requirePublishedScriptVersion(answer: unknown): string {
    if (!isRecord(answer)) throw new ReleaseCutError("Greasy Fork's script answered is no record");
    return requireText(answer, GREASY_FORK_SCRIPT_FIELDS, "version");
}

/** Where GitHub Pages serves a repository: the owner's host, then the repository's name. */
export function composePagesAddress(homepage: string): string {
    assert(homepage.startsWith(GITHUB_ADDRESS), "the page is served for a repository on GitHub");
    const [owner, name] = homepage.slice(GITHUB_ADDRESS.length).split("/");
    if (owner === undefined) throw new ReleaseCutError(`${homepage} names no owner`);
    if (name === undefined) throw new ReleaseCutError(`${homepage} names no repository`);
    return `https://${owner.toLowerCase()}${PAGES_HOST_SUFFIX}/${name}/`;
}

/**
 * Whether `check` went green on develop's push of a commit, waited for while it runs. A workflow
 * publishing that commit asks this instead of running the gate again over the same tree.
 */
async function writeAwaitedCheck(sha: string): Promise<boolean> {
    assert(sha.length > 0, "a check is awaited on a commit");
    for (let round = 0; round < CHECK_ROUNDS_MAXIMUM; round += 1) {
        const verdict = decodeRunVerdict(await readWorkflowRuns(sha), WORKFLOW_NAME.check, DEVELOP);
        console.log(`${formatClock(new Date())} check on ${DEVELOP}'s push of ${sha}: ${verdict}`);
        if (verdict === RUN_VERDICT.green) return true;
        if (verdict === RUN_VERDICT.red) return false;
        await delay(POLL_EVERY_MILLISECONDS);
    }
    console.log(`no verdict in ${CHECK_ROUNDS_MAXIMUM} rounds: push ${DEVELOP} first (G7)`);
    return false;
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    if (asked.command === CUT_COMMAND.status) {
        await writeReleaseStatus();
    } else if (asked.command === CUT_COMMAND.check) {
        const version = asked.operands[0];
        assert(version !== undefined, "a check is asked for a number");
        if (!writeReleaseCheck(version, [KEPT_BY_HAND])) Deno.exitCode = 1;
    } else if (asked.command === CUT_COMMAND.prepare) {
        const version = asked.operands[0];
        assert(version !== undefined, "a release is prepared at a number");
        writePreparedRelease(version);
    } else if (asked.command === CUT_COMMAND.publish) {
        if (!await writePublishedRelease()) Deno.exitCode = 1;
    } else if (asked.command === CUT_COMMAND.awaitCheck) {
        const sha = asked.operands[0];
        assert(sha !== undefined, "a check is awaited on a commit");
        if (!await writeAwaitedCheck(sha)) Deno.exitCode = 1;
    } else {
        assert(asked.command === CUT_COMMAND.verify, "every command declared is run");
        const declared = parseDeclaredVersion(readTextFile(CONFIGURATION_FILE));
        if (!await writeReleaseVerification(asked.operands[0] ?? declared)) Deno.exitCode = 1;
    }
}
