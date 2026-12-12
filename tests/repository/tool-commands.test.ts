/**
 * N23 and E13's placement: a task says what it runs and runs the file named for it, a tool declares
 * its command line once and reads it through `tools/command-line.ts`, `deno.json` describes the task
 * in the declaration's own summary, an old name is only a pointer at a new one that no document
 * spells, and a tool's failure class stands in the file that throws it (ADR 0078).
 */

import { assert, assertEquals } from "@std/assert";
import { parse as parseJsonc } from "@std/jsonc";
import { isRecord } from "#/libs/unknown-value.ts";
import { composeSample, readSourceFiles, type SourceFile } from "#/tests/source-tree.ts";

/** A task as `deno.json` states it. */
interface DeclaredTask {
    name: string;
    description: string;
    command: string;
}

/** A tool's declaration, as its module exports it. */
interface DeclaredLine {
    path: string;
    task: string;
    summary: string;
}

const CONFIGURATION_PATH = "deno.json";
const TOOL_RUN = "deno run -A tools/";
const TASK_RUN = "deno task ";
const TOOL_SUFFIX = ".ts";
const TASK_SEPARATOR = ":";
const FILE_SEPARATOR = "-";
const ALIAS_OPENER = "Old name of ";
const ENTRY_MARK = "if (import.meta.main)";
const READ_MARK = "readCommandLine(COMMAND_LINE)";
const FAILURE_BASE = " extends MargoMeterToolError ";
const CLASS_OPENER = "export class ";
/** Documents that state the tree on their own day, or that nobody here writes. */
const DOCUMENTS_EXCUSED = ["docs/adr/", "captures/", "TODO.md", "node_modules/"];
const DOCUMENT_SUFFIX = ".md";

Deno.test("a task running a file named otherwise is flagged, and one named for it is not", () => {
    const tasks = [
        composeTask("fight:turns-taken", "deno run -A tools/fight-turns-taken.ts"),
        composeTask("preview:serve-fabricated", "deno run -A tools/preview-serve.ts --fabricated"),
        composeTask("fight:openers", "deno run -A tools/fight-turn-reading.ts"),
        composeTask("check", "deno fmt --check"),
    ];
    assertEquals(lookupMisnamedTasks(tasks), [
        "fight:openers runs tools/fight-turn-reading.ts",
    ], "the one whose file another name wears");
});

function composeTask(name: string, command: string): DeclaredTask {
    return { name, description: "Said.", command };
}

/** Every task that runs a tool whose name, `:` read as `-`, does not start with the file's. */
function lookupMisnamedTasks(tasks: readonly DeclaredTask[]): string[] {
    const misnamed: string[] = [];
    for (const task of tasks) {
        const path = lookupToolPath(task.command);
        if (path === null) continue;
        const stem = path.slice("tools/".length, -TOOL_SUFFIX.length);
        const spelled = task.name.replace(TASK_SEPARATOR, FILE_SEPARATOR);
        if (spelled.startsWith(stem)) continue;
        misnamed.push(`${task.name} runs ${path}`);
    }
    return misnamed;
}

/** The tool a command runs, or null where it runs none. */
function lookupToolPath(command: string): string | null {
    if (!command.startsWith(TOOL_RUN)) return null;
    const end = command.indexOf(TOOL_SUFFIX, TOOL_RUN.length);
    assert(end > 0, `${command} names its tool by its file`);
    return command.slice("deno run -A ".length, end + TOOL_SUFFIX.length);
}

Deno.test("every task in the tree runs the file named for it", () => {
    assertEquals(lookupMisnamedTasks(readDeclaredTasks()), [], "N23: a task names its file");
});

function readDeclaredTasks(): DeclaredTask[] {
    const configuration = parseJsonc(Deno.readTextFileSync(CONFIGURATION_PATH));
    assert(isRecord(configuration), `${CONFIGURATION_PATH} is a record`);
    const tasks = configuration.tasks;
    assert(isRecord(tasks), `${CONFIGURATION_PATH} declares its tasks`);
    return Object.entries(tasks).map(([name, declared]) => {
        assert(isRecord(declared), `${name} is declared with a description`);
        const description = declared.description;
        const command = declared.command;
        assert(typeof description === "string", `${name} says what it is for`);
        assert(typeof command === "string", `${name} says what it runs`);
        return { name, description, command };
    });
}

Deno.test("an old name pointing nowhere or saying otherwise is flagged, and a pointer is not", () => {
    const tasks = [
        composeTask("fight:turns-taken", "deno run -A tools/fight-turns-taken.ts"),
        {
            name: "fight:turns",
            description: "Old name of fight:turns-taken.",
            command: "deno task fight:turns-taken",
        },
        {
            name: "fight:gone",
            description: "Old name of fight:nowhere.",
            command: "deno task fight:nowhere",
        },
        { name: "fight:said", description: "Turns.", command: "deno task fight:turns-taken" },
    ];
    assertEquals(lookupBrokenAliases(tasks), [
        "fight:gone points at fight:nowhere, which runs no tool",
        "fight:said does not say it is the old name of fight:turns-taken",
    ], "both, and the pointer passes");
});

/** Every task running another that is not a pointer at a tool, saying so. */
function lookupBrokenAliases(tasks: readonly DeclaredTask[]): string[] {
    const running = new Map(tasks.map((task) => [task.name, task.command]));
    const broken: string[] = [];
    for (const task of tasks) {
        if (!task.command.startsWith(TASK_RUN)) continue;
        const target = task.command.slice(TASK_RUN.length);
        const runs = running.get(target) ?? "";
        const isToolOrSuite = runs.startsWith(TOOL_RUN) || !runs.startsWith(TASK_RUN);
        if (!running.has(target) || !isToolOrSuite) {
            broken.push(`${task.name} points at ${target}, which runs no tool`);
            continue;
        }
        if (task.description === `${ALIAS_OPENER}${target}.`) continue;
        broken.push(`${task.name} does not say it is the old name of ${target}`);
    }
    return broken;
}

Deno.test("every old name in the tree points at a task that runs something", () => {
    assertEquals(lookupBrokenAliases(readDeclaredTasks()), [], "an alias is only a pointer");
});

Deno.test("a document spelling an old name is flagged, and one spelling the new is not", () => {
    const aliases = ["fight:turns", "preview"];
    const document = composeSample([
        "Run `deno task fight:turns --cases`, then `deno task preview:serve`.",
        "`deno task preview` serves it, and `fight:turns-taken` grades it.",
    ]);
    assertEquals(lookupSpelledAliases(document, aliases), [
        "sample.ts: deno task fight:turns",
        "sample.ts: deno task preview",
    ], "each old name once, and neither new one");
});

/** Every old name a document runs, which a reader would learn instead of the new one. */
function lookupSpelledAliases(document: SourceFile, aliases: readonly string[]): string[] {
    const spelled: string[] = [];
    for (const alias of aliases) {
        const said = `${TASK_RUN}${alias}`;
        let from = document.text.indexOf(said);
        while (from >= 0) {
            const after = document.text.charAt(from + said.length);
            if (!isTaskNameCharacter(after)) {
                spelled.push(`${document.path}: ${said}`);
                break;
            }
            from = document.text.indexOf(said, from + said.length);
        }
    }
    return spelled;
}

function isTaskNameCharacter(character: string): boolean {
    if (character === TASK_SEPARATOR) return true;
    if (character === FILE_SEPARATOR) return true;
    return character.toLowerCase() !== character.toUpperCase();
}

Deno.test("no document in the tree runs a task by its old name", async () => {
    const aliases = readDeclaredTasks()
        .filter((task) => task.description.startsWith(ALIAS_OPENER))
        .map((task) => task.name);
    assert(aliases.length > 0, "the old names are read");
    const documents = await readDocuments();
    assert(documents.length > 0, "the documents are read");
    const spelled = documents.flatMap((document) => lookupSpelledAliases(document, aliases));
    assertEquals(spelled, [], "N23: the tree spells the new names");
});

async function readDocuments(): Promise<SourceFile[]> {
    const listed = await new Deno.Command("git", { args: ["ls-files"], stdout: "piped" }).output();
    assert(listed.success, "git lists what it tracks");
    const paths = new TextDecoder().decode(listed.stdout).split("\n").filter((path) => {
        if (!path.endsWith(DOCUMENT_SUFFIX)) return false;
        return !DOCUMENTS_EXCUSED.some((excused) => path.startsWith(excused));
    });
    return paths.map((path) => ({ path, text: Deno.readTextFileSync(path) }));
}

Deno.test("a tool with no declaration or another task's is flagged, and a declared one is not", () => {
    const tasks = [
        {
            ...composeTask("fight:turns-taken", "deno run -A tools/fight-turns-taken.ts"),
            description: "Turns.",
        },
        composeTask("fight:said", "deno run -A tools/fight-said.ts"),
    ];
    const lines = [
        { path: "tools/fight-turns-taken.ts", task: "fight:turns-taken", summary: "Turns." },
        { path: "tools/fight-said.ts", task: "fight:said", summary: "Said otherwise." },
        { path: "tools/fight-other.ts", task: "fight:turns-taken", summary: "Turns." },
    ];
    assertEquals(lookupUndescribedLines(lines, tasks), [
        "tools/fight-said.ts: fight:said is described otherwise than its summary",
        "tools/fight-other.ts: fight:turns-taken runs another file",
    ], "the summary told apart, and the task another file runs");
});

/** Every declaration whose task runs another file, or whose summary `deno.json` does not repeat. */
function lookupUndescribedLines(
    lines: readonly DeclaredLine[],
    tasks: readonly DeclaredTask[],
): string[] {
    const byName = new Map(tasks.map((task) => [task.name, task]));
    const undescribed: string[] = [];
    for (const line of lines) {
        const task = byName.get(line.task);
        if (task === undefined) {
            undescribed.push(`${line.path}: ${line.task} is no task`);
            continue;
        }
        if (lookupToolPath(task.command) !== line.path) {
            undescribed.push(`${line.path}: ${line.task} runs another file`);
            continue;
        }
        if (task.description === line.summary) continue;
        undescribed.push(`${line.path}: ${line.task} is described otherwise than its summary`);
    }
    return undescribed;
}

Deno.test("every tool declares its command line, reads it, and is described by its summary", async () => {
    const tools = readSourceFiles(["tools"]).filter((file) => file.text.includes(ENTRY_MARK));
    assert(tools.length > 0, "the tools are read");
    const unread = tools.filter((file) => !file.text.includes(READ_MARK)).map((file) => file.path);
    assertEquals(unread, [], "N23: a tool reads its line through its declaration");
    const lines: DeclaredLine[] = [];
    for (const file of tools) {
        const module: unknown = await import(`#/${file.path}`);
        assert(isRecord(module), `${file.path} is a module`);
        const declared = module.COMMAND_LINE;
        assert(isRecord(declared), `${file.path} exports its COMMAND_LINE`);
        const task = declared.task;
        const summary = declared.summary;
        assert(typeof task === "string", `${file.path} names its task`);
        assert(typeof summary === "string", `${file.path} says what it is for`);
        lines.push({ path: file.path, task, summary });
    }
    assertEquals(lookupUndescribedLines(lines, readDeclaredTasks()), [], "N23: one summary");
});

Deno.test("a failure class nobody in its file throws is flagged, and one thrown there is not", () => {
    const sample = composeSample([
        "export class TurnCountError extends MargoMeterToolError {}",
        "export class BorrowedError extends MargoMeterToolError {}",
        'throw new TurnCountError("counted wrong");',
    ]);
    assertEquals(
        lookupMisplacedFailures(sample),
        ["sample.ts: BorrowedError"],
        "the one not thrown",
    );
});

/** Every failure class a file declares and never raises, which belongs in the file that does. */
function lookupMisplacedFailures(file: SourceFile): string[] {
    const misplaced: string[] = [];
    let from = file.text.indexOf(FAILURE_BASE);
    while (from >= 0) {
        const opener = file.text.lastIndexOf(CLASS_OPENER, from);
        assert(opener >= 0, "a failure class is declared by its name");
        const name = file.text.slice(opener + CLASS_OPENER.length, from);
        if (!file.text.includes(`new ${name}(`)) misplaced.push(`${file.path}: ${name}`);
        from = file.text.indexOf(FAILURE_BASE, from + FAILURE_BASE.length);
    }
    return misplaced;
}

Deno.test("every failure a tool declares stands in the file that throws it", () => {
    const misplaced = readSourceFiles(["tools"]).flatMap(lookupMisplacedFailures);
    assertEquals(misplaced, [], "E13: a failure stands where it is raised");
});
