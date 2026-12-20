/**
 * A release cut by `tools/release-cut.ts`, held on what GitHub and git answered and on the tree's
 * own past: the changelog and the declaration a release commit moved are re-made from its parent.
 * The answers are transcripts, cut to the fields the tool reads with `jq`, 2026-12-12:
 * `curl -s "$api/actions/runs?head_sha=$(git rev-parse v0.25.0^{commit})&per_page=30" | jq -c
 * '{workflow_runs: [.workflow_runs[] | {name, head_branch, status, conclusion}]}'`, the same over
 * `?branch=KamilGrocholski-patch-1` and over `4265e34b` while its `check` went (2026-12-13), and
 * `$api/releases/tags/v0.25.0 | jq -c '{body: .body[0:40], assets: [.assets[] | {name,
 * browser_download_url}]}'`.
 */

import { assert, assertEquals, assertStrictEquals, assertThrows } from "@std/assert";
import { HOMEPAGE } from "#/tools/build-userscript.ts";
import {
    composeChangelogRelease,
    composeDeclaredVersion,
    composePagesAddress,
    composeReleaseGaps,
    decodeRunVerdict,
    formatReleaseDate,
    isVersionAfter,
    lookupStrayChanges,
    parseReleaseVersion,
    parseRemoteRefs,
    prepareNextTakt,
    RELEASE_TAKT,
    ReleaseCutError,
    type ReleaseState,
    requirePublishedRelease,
    requirePublishedScriptVersion,
    requireShotSet,
    requireWorkflowRuns,
    RUN_VERDICT,
    WORKFLOW_NAME,
} from "#/tools/release-cut.ts";

const SHA_RELEASE = "885880116832bbe006bb4614dc03d3b5cb2fe7db";
const SHA_EARLIER = "47bc86c915dd004dd7d9731434bfa960db55f1ca";
const LS_REMOTE_TRANSCRIPT = [
    "c13f4ec73f4832d56f5efde4aa741c4dee1b8ecd\trefs/heads/develop",
    "47bc86c915dd004dd7d9731434bfa960db55f1ca\trefs/heads/main",
    "885880116832bbe006bb4614dc03d3b5cb2fe7db\trefs/tags/v0.25.0",
    "",
].join("\n");
const RUNS_ON_RELEASE_TRANSCRIPT =
    '{"workflow_runs":[{"name":"release","head_branch":"v0.25.0","status":"completed","conclusion":"success"},{"name":"check","head_branch":"v0.25.0","status":"completed","conclusion":"success"},{"name":"pages","head_branch":"main","status":"completed","conclusion":"success"},{"name":"check","head_branch":"main","status":"completed","conclusion":"success"},{"name":"check","head_branch":"develop","status":"completed","conclusion":"success"}]}';
const RUNS_FAILED_TRANSCRIPT =
    '{"workflow_runs":[{"name":"check","head_branch":"KamilGrocholski-patch-1","status":"completed","conclusion":"failure"},{"name":"check","head_branch":"KamilGrocholski-patch-1","status":"completed","conclusion":"failure"}]}';
const RUNS_GOING_TRANSCRIPT =
    '{"workflow_runs":[{"name":"check","head_branch":"develop","status":"in_progress","conclusion":null}]}';
const RELEASE_TRANSCRIPT =
    '{"body":"- **Nowość** — Zakończona walka otwiera ","assets":[{"name":"margometer.meta.js","browser_download_url":"https://github.com/KamilGrocholski/margometer/releases/download/v0.25.0/margometer.meta.js"},{"name":"margometer.user.js","browser_download_url":"https://github.com/KamilGrocholski/margometer/releases/download/v0.25.0/margometer.user.js"}]}';
/** `greasyfork.org/pl/scripts/610629-margometer.json`, 2026-12-20, cut to the fields around it. */
const GREASY_FORK_SCRIPT_TRANSCRIPT =
    '{"id":610629,"name":"MargoMeter","url":"https://greasyfork.org/scripts/610629-margometer","code_url":"https://update.greasyfork.org/scripts/610629/MargoMeter.user.js","code_size":799436,"license":"MIT License","version":"0.26.1","locale":"pl","deleted":false}';
const PORCELAIN_TRANSCRIPT = [
    " M TODO.md",
    " M deno.json",
    " M screenshots/panel-card.png",
    " M tools/build-userscript.ts",
    "?? tools/release-cut.ts",
    "",
].join("\n");
/** A release commit nobody touched past its heading and its number, and its parent. */
const RELEASED_TAG = "v0.25.0";
const RELEASED_VERSION = "0.25.0";
const RELEASED_DATE = "2026-12-08";
const RELEASED_STATE: ReleaseState = {
    localDevelop: SHA_RELEASE,
    remoteDevelop: SHA_RELEASE,
    remoteMain: SHA_RELEASE,
    remoteTag: SHA_RELEASE,
    gaps: [],
    check: RUN_VERDICT.green,
    release: RUN_VERDICT.green,
    pages: RUN_VERDICT.green,
};
const UNRELEASED_CHANGELOG = [
    "# Zmiany",
    "",
    "## [Niewydane]",
    "",
    "- **Poprawka** — Coś działa.",
    "",
    "## [0.1.0] — 2026-07-01",
    "",
    "- **Nowość** — Pierwsze.",
].join("\n");
const SIDECAR = JSON.stringify({
    commit: SHA_RELEASE,
    version: RELEASED_VERSION,
    fight: "a-fight",
    takenAt: "2026-12-08T20:00:00.000Z",
    shots: [{ name: "panel-ranking.png", entry: 78 }, { name: "panel-over.png", entry: 120 }],
});

Deno.test("each step a release waits on is the one its state names, in G7's order", () => {
    const cases: [Partial<ReleaseState>, string][] = [
        [{}, RELEASE_TAKT.released],
        [{ pages: RUN_VERDICT.going }, RELEASE_TAKT.awaitPages],
        [{ pages: RUN_VERDICT.absent }, RELEASE_TAKT.awaitPages],
        [{ pages: RUN_VERDICT.red }, RELEASE_TAKT.pagesFailed],
        [{ release: RUN_VERDICT.going }, RELEASE_TAKT.awaitRelease],
        [{ release: RUN_VERDICT.red, pages: RUN_VERDICT.red }, RELEASE_TAKT.releaseFailed],
        [{ remoteTag: null }, RELEASE_TAKT.pushTag],
        [{ remoteTag: null, remoteMain: SHA_EARLIER }, RELEASE_TAKT.pushMain],
        [{ remoteTag: null, remoteMain: null }, RELEASE_TAKT.pushMain],
        [{ remoteTag: null, check: RUN_VERDICT.going }, RELEASE_TAKT.awaitCheck],
        [{ remoteTag: null, check: RUN_VERDICT.absent }, RELEASE_TAKT.awaitCheck],
        [{ remoteTag: null, check: RUN_VERDICT.red }, RELEASE_TAKT.checkFailed],
        [{ remoteTag: null, remoteDevelop: SHA_EARLIER }, RELEASE_TAKT.pushDevelop],
        [{ remoteTag: null, gaps: ["deno.json declares 0.24.0"] }, RELEASE_TAKT.commit],
        [{ gaps: ["deno.json declares 0.24.0"] }, RELEASE_TAKT.released],
    ];
    for (const [changed, takt] of cases) {
        const state = { ...RELEASED_STATE, ...changed };
        assertStrictEquals(prepareNextTakt(state), takt, JSON.stringify(changed));
    }
    const stepsNamed = new Set(cases.map(([, takt]) => takt));
    assertStrictEquals(stepsNamed.size, Object.keys(RELEASE_TAKT).length, "every step is reached");
});

Deno.test("the refs git ls-remote answered are read by name, and a line with none is refused", () => {
    const refs = parseRemoteRefs(LS_REMOTE_TRANSCRIPT);
    assertStrictEquals(refs.size, 3);
    assertStrictEquals(refs.get("refs/tags/v0.25.0"), SHA_RELEASE);
    assertStrictEquals(refs.get("refs/heads/main"), SHA_EARLIER);
    assertStrictEquals(parseRemoteRefs("").size, 0, "a ref GitHub does not hold is no line");
    assertThrows(() => parseRemoteRefs(`${SHA_RELEASE}\n`), ReleaseCutError, "no ref");
    const many = Array.from({ length: 17 }, (_, index) => `${SHA_RELEASE}\trefs/tags/v${index}`);
    assertThrows(() => parseRemoteRefs(many.join("\n")), ReleaseCutError, "past the 16");
    assertStrictEquals(parseRemoteRefs(many.slice(1).join("\n")).size, 16, "and 16 are read");
});

Deno.test("a workflow's run is green, red, going or absent, on its own branch or tag", () => {
    const runs = requireWorkflowRuns(JSON.parse(RUNS_ON_RELEASE_TRANSCRIPT));
    assertStrictEquals(runs.length, 5);
    assertStrictEquals(decodeRunVerdict(runs, WORKFLOW_NAME.check, "develop"), RUN_VERDICT.green);
    assertStrictEquals(decodeRunVerdict(runs, WORKFLOW_NAME.release, RELEASED_TAG), "green");
    assertStrictEquals(decodeRunVerdict(runs, WORKFLOW_NAME.pages, "main"), RUN_VERDICT.green);
    assertStrictEquals(
        decodeRunVerdict(runs, WORKFLOW_NAME.release, "v0.26.0"),
        RUN_VERDICT.absent,
        "a run on another tag is not this one's",
    );
    assertStrictEquals(decodeRunVerdict(runs, WORKFLOW_NAME.pages, "develop"), RUN_VERDICT.absent);
    const failed = requireWorkflowRuns(JSON.parse(RUNS_FAILED_TRANSCRIPT));
    assertStrictEquals(
        decodeRunVerdict(failed, WORKFLOW_NAME.check, "KamilGrocholski-patch-1"),
        RUN_VERDICT.red,
    );
    const going = requireWorkflowRuns(JSON.parse(RUNS_GOING_TRANSCRIPT));
    assertStrictEquals(decodeRunVerdict(going, WORKFLOW_NAME.check, "develop"), RUN_VERDICT.going);
    assertStrictEquals(decodeRunVerdict([], WORKFLOW_NAME.check, "develop"), RUN_VERDICT.absent);
});

Deno.test("an answer that is not a list of runs is refused rather than read as none", () => {
    assertThrows(() => requireWorkflowRuns([]), ReleaseCutError, "no record");
    assertThrows(() => requireWorkflowRuns({ workflow_runs: {} }), ReleaseCutError, "no list");
    assertThrows(() => requireWorkflowRuns({ workflow_runs: [{}] }), ReleaseCutError, "name");
    assertEquals(requireWorkflowRuns({ total_count: 0, workflow_runs: [] }), []);
    assertEquals(requireWorkflowRuns({}), [], "no list stated is no run");
});

Deno.test("each workflow a release waits on is named as its file names it", () => {
    for (const name of Object.values(WORKFLOW_NAME)) {
        const workflow = Deno.readTextFileSync(`.github/workflows/${name}.yml`);
        assert(workflow.split("\n").includes(`name: ${name}`), `${name}.yml is named ${name}`);
    }
});

Deno.test("a release's files and notes are read off its answer, and a file is no record refused", () => {
    const release = requirePublishedRelease(JSON.parse(RELEASE_TRANSCRIPT));
    assertStrictEquals(release.body, "- **Nowość** — Zakończona walka otwiera ");
    assertEquals(release.assets.map((asset) => asset.name), [
        "margometer.meta.js",
        "margometer.user.js",
    ]);
    assert(release.assets.every((asset) => asset.address.includes(`/download/${RELEASED_TAG}/`)));
    assertEquals(requirePublishedRelease({}), { body: "", assets: [] });
    assertThrows(() => requirePublishedRelease({ assets: [7] }), ReleaseCutError, "no record");
    assertThrows(() => requirePublishedRelease({ body: 7 }), ReleaseCutError, "no text");
});

Deno.test("the version Greasy Fork serves is read off its answer, and an answer without it refused", () => {
    assertStrictEquals(
        requirePublishedScriptVersion(JSON.parse(GREASY_FORK_SCRIPT_TRANSCRIPT)),
        "0.26.1",
    );
    assertThrows(() => requirePublishedScriptVersion([]), ReleaseCutError, "no record");
    assertThrows(() => requirePublishedScriptVersion({}), ReleaseCutError, "not stated");
    assertThrows(() => requirePublishedScriptVersion({ version: 26 }), ReleaseCutError, "no text");
});

Deno.test("the set a release reads is its number, its fight and each picture's entry", () => {
    const set = requireShotSet(SIDECAR);
    assertEquals(set, {
        version: RELEASED_VERSION,
        fight: "a-fight",
        entries: [78, 120],
        names: ["panel-ranking.png", "panel-over.png"],
    });
    const tree = requireShotSet(Deno.readTextFileSync("screenshots/taken-at.json"));
    assert(tree.names.length > 0, "the tree's own set is read");
    assertThrows(() => requireShotSet("{"), ReleaseCutError, "no JSON");
    assertThrows(() => requireShotSet('{"version":"1.0.0","fight":"f","shots":[{"name":"n"}]}'));
    assertThrows(() => requireShotSet('{"fight":"f","shots":[]}'), ReleaseCutError, "version");
});

Deno.test("a release commit has no gap, and each thing it lacks is named", () => {
    const configuration = '{\n    "version": "0.25.0"\n}\n';
    const changelog = composeChangelogRelease(UNRELEASED_CHANGELOG, RELEASED_VERSION, "d");
    assertEquals(composeReleaseGaps(configuration, changelog, SIDECAR, RELEASED_VERSION), []);
    assertEquals(composeReleaseGaps(configuration, changelog, SIDECAR, "0.26.0"), [
        "deno.json declares 0.25.0",
        "CHANGELOG.md has no section for 0.26.0",
        "the pictures were taken at 0.25.0",
    ]);
    assertEquals(
        composeReleaseGaps(configuration, UNRELEASED_CHANGELOG, SIDECAR, RELEASED_VERSION),
        [
            "CHANGELOG.md has no section for 0.25.0",
            "CHANGELOG.md still holds ## [Niewydane]",
        ],
    );
    const marked = SIDECAR.replace(`"${RELEASED_VERSION}"`, `"${RELEASED_VERSION}-dev"`);
    assertEquals(composeReleaseGaps(configuration, changelog, marked, RELEASED_VERSION), [
        "the pictures were taken at 0.25.0-dev",
    ]);
});

Deno.test("the changes git status names outside the paths kept are stray, and inside are not", () => {
    assertEquals(lookupStrayChanges(PORCELAIN_TRANSCRIPT, ["TODO.md"]), [
        "deno.json",
        "screenshots/panel-card.png",
        "tools/build-userscript.ts",
        "tools/release-cut.ts",
    ]);
    assertEquals(
        lookupStrayChanges(PORCELAIN_TRANSCRIPT, ["TODO.md", "deno.json", "screenshots", "tools"]),
        [],
    );
    assertEquals(lookupStrayChanges(" M screenshots-old/a.png\n", ["screenshots"]), [
        "screenshots-old/a.png",
    ], "a directory holds what is under it, not what shares its prefix");
    assertEquals(lookupStrayChanges("", ["TODO.md"]), [], "a clean tree");
});

Deno.test("a version is three whole numbers, and is after another by its first that differs", () => {
    assertEquals(parseReleaseVersion("0.26.1"), [0, 26, 1]);
    assertEquals(parseReleaseVersion("0.0.0"), [0, 0, 0]);
    assertEquals(parseReleaseVersion("10.0.1"), [10, 0, 1]);
    for (const refused of ["", "1.2", "1.2.3.4", "01.2.3", "1.02.3", "1..3", "1.2.x", "v1.2.3"]) {
        assertStrictEquals(parseReleaseVersion(refused), null, refused);
    }
    const version = (text: string) => parseReleaseVersion(text) ?? [];
    assert(isVersionAfter(version("0.26.1"), version("0.26.0")), "a patch");
    assert(isVersionAfter(version("0.27.0"), version("0.26.9")), "a minor over any patch");
    assert(isVersionAfter(version("1.0.0"), version("0.99.99")), "a major over the rest");
    assert(!isVersionAfter(version("0.26.0"), version("0.26.0")), "the same is not after");
    assert(!isVersionAfter(version("0.25.9"), version("0.26.0")), "nor is an earlier one");
    assert(isVersionAfter(version("0.10.0"), version("0.9.0")), "by number, not by text");
});

Deno.test("a release commit's changelog is its parent's, moved under the number and the day", () => {
    const parent = readGitText(`${RELEASED_TAG}~1:CHANGELOG.md`);
    const released = readGitText(`${RELEASED_TAG}:CHANGELOG.md`);
    assertStrictEquals(composeChangelogRelease(parent, RELEASED_VERSION, RELEASED_DATE), released);
});

function readGitText(object: string): string {
    const asked = new Deno.Command("git", { args: ["show", object], stderr: "piped" }).outputSync();
    assert(asked.success, `git shows ${object}`);
    return new TextDecoder().decode(asked.stdout);
}

Deno.test("a changelog with nothing to release, or released already, is refused", () => {
    const moved = composeChangelogRelease(UNRELEASED_CHANGELOG, "0.2.0", "2026-07-02");
    assert(moved.includes("\n## [0.2.0] — 2026-07-02\n\n- **Poprawka** — Coś działa.\n"));
    assertThrows(() => composeChangelogRelease(moved, "0.3.0", "d"), ReleaseCutError, "no ##");
    const quiet = UNRELEASED_CHANGELOG.replace("- **Poprawka** — Coś działa.", "");
    assertThrows(() => composeChangelogRelease(quiet, "0.2.0", "d"), ReleaseCutError, "nothing");
    assertThrows(
        () => composeChangelogRelease(UNRELEASED_CHANGELOG, "0.1.0", "d"),
        ReleaseCutError,
        "already",
    );
});

Deno.test("a release commit's deno.json is its parent's with the number alone moved", () => {
    const parent = readGitText(`${RELEASED_TAG}~1:deno.json`);
    const released = readGitText(`${RELEASED_TAG}:deno.json`);
    assertStrictEquals(composeDeclaredVersion(parent, RELEASED_VERSION), released);
    assertThrows(() => composeDeclaredVersion("{}", "1.0.0"), ReleaseCutError, "no version");
    assertThrows(
        () => composeDeclaredVersion('{"version": "1", "a": {"version": "2"}}', "1.0.0"),
        ReleaseCutError,
        "twice",
    );
});

Deno.test("a release's day is written in the machine's zone, padded as the headings are", () => {
    assertStrictEquals(formatReleaseDate(new Date(2026, 0, 5, 0, 0)), "2026-01-05");
    assertStrictEquals(formatReleaseDate(new Date(2026, 11, 31, 23, 59)), "2026-12-31");
});

Deno.test("the page is served on the owner's host, lower-cased, under the repository", () => {
    assertStrictEquals(
        composePagesAddress(HOMEPAGE),
        "https://kamilgrocholski.github.io/margometer/",
    );
    assertThrows(() => composePagesAddress("https://github.com/"), ReleaseCutError, "repository");
});
