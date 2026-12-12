/**
 * What `CHANGELOG.md` says about a version, as the body of its release, and the version this tree
 * declares, for a workflow to compare with the tag. A function with a test rather than a line of
 * shell in a workflow: a line that runs only when a tag is pushed has its typo found at the most
 * expensive moment (`develop ADR 0018`). The declaration is read by `tools/build-userscript.ts`.
 */

import { assert } from "@std/assert";
import * as errors from "#/libs/errors.ts";
import {
    CONFIGURATION_FILE,
    METADATA_NAME,
    parseDeclaredVersion,
    USERSCRIPT_NAME,
} from "./build-userscript.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import { type CommandLine, readCommandLine } from "./command-line.ts";

/** A release with no section to say what it is, or a changelog that cannot be read. */
export class ChangelogError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("Changelog", reason, options);
    }
}

export const CHANGELOG_FILE = "CHANGELOG.md";
const VERSION_HEADING_OPENER = "## [";
const SECTION_OPENER = "## ";
/** Far past any changelog a person keeps; a file longer than this is not one. */
export const CHANGELOG_LINES_MAXIMUM = 100_000;
/**
 * A release attaches both of our files and the two source archives GitHub adds and will not let
 * anybody remove. `margometer.meta.js` then reads as a second script to install, and installing it
 * gives a header with no code: an add-on that appears to install and does nothing.
 */
const RELEASE_INSTALL_NOTE = [
    "---",
    "",
    `**Instalacja:** kliknij **\`${USERSCRIPT_NAME}\`** poniżej — Tampermonkey rozpozna plik`,
    "i zaproponuje instalację. Zainstalowana kopia sama sprawdza, czy jest nowsza wersja.",
    "",
    `\`${METADATA_NAME}\` to plik służbowy dla Tampermonkey, nie do klikania: niesie sam`,
    "nagłówek, bez ani jednej linii kodu.",
].join("\n");

const NOTES_COMMAND = { version: "version", notes: "notes" } as const;
export const COMMAND_LINE = {
    task: "release:notes",
    summary:
        "The version this tree declares, and the section CHANGELOG.md carries for a version, as the body of its release.",
    commands: [
        { name: NOTES_COMMAND.version, summary: "the version deno.json declares", operands: null },
        {
            name: NOTES_COMMAND.notes,
            summary: "the release body for a version",
            operands: {
                name: "version",
                summary: "the version whose section is printed, as 1.2.3",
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
        "deno task release:notes version",
        "deno task release:notes notes 0.26.0",
    ],
} as const satisfies CommandLine;

/** The section's body, or a refusal: a release saying nothing about itself is worse than a late one. */
export function composeReleaseNotes(changelog: string, version: string): string {
    assert(version.length > 0, "a release is composed for a version that is named");
    const section = lookupChangelogSection(changelog, version);
    if (section === null) {
        throw new ChangelogError(`${CHANGELOG_FILE} has no section for ${version}`);
    }
    if (section.length === 0) {
        throw new ChangelogError(`${CHANGELOG_FILE}'s section for ${version} says nothing`);
    }
    return `${section}\n\n${RELEASE_INSTALL_NOTE}\n`;
}

/**
 * The body under a version's heading, without it, or null where the file has none.
 *
 * ⚠️ **Found by the heading, never by the number.** A version stands inside entries too, so a
 * search for the bare number lands in a neighbour's section and the release announces its tail.
 */
export function lookupChangelogSection(changelog: string, version: string): string | null {
    assert(version.length > 0, "a section is asked for by the version it is about");
    const lines = changelog.split("\n");
    if (lines.length > CHANGELOG_LINES_MAXIMUM) {
        throw new ChangelogError(
            `${CHANGELOG_FILE} runs to ${lines.length} lines, past the ${CHANGELOG_LINES_MAXIMUM} read`,
        );
    }
    const opener = `${VERSION_HEADING_OPENER}${version}]`;
    const start = lines.findIndex((line) => line.startsWith(opener));
    if (start === -1) return null;
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => line.startsWith(SECTION_OPENER));
    const section = (end === -1 ? rest : rest.slice(0, end)).join("\n").trim();
    assert(!section.includes(`\n${SECTION_OPENER}`), "a section stops where the next one opens");
    return section;
}

/** A file this tool reads, or a refusal naming it: a missing changelog is a release unwritten. */
function readReleaseFile(path: string): string {
    assert(path.length > 0, "a file is read from somewhere");
    const text = errors.attempt(() => Deno.readTextFileSync(path));
    if (text instanceof Error) throw new ChangelogError(`${path} cannot be read`, { cause: text });
    return text;
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    if (asked.command === NOTES_COMMAND.version) {
        console.log(parseDeclaredVersion(readReleaseFile(CONFIGURATION_FILE)));
    } else {
        assert(asked.command === NOTES_COMMAND.notes, "every command declared is run");
        const version = asked.operands[0];
        assert(version !== undefined, "notes are asked for a version");
        console.log(composeReleaseNotes(readReleaseFile(CHANGELOG_FILE), version));
    }
}
