/**
 * What a tool takes on its command line, declared once, and the help written from that
 * declaration. `--help` answers the help; a word the declaration does not hold answers what was not
 * understood and the help after it, on the error stream with exit code 64, so a typo is shown what
 * the tool takes instead of running something else (ADR 0078). A tool's `COMMAND_LINE` is the only
 * place its flags, commands and operands are spelled, and `deno.json` describes its task in the
 * declaration's own summary.
 */

import { assert } from "@std/assert";
import { existsSync } from "@std/fs";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";

/**
 * A command line the tool did not understand: a word it does not take, a value outside what a flag
 * takes, a command missing. Returned rather than thrown, because its mark is the tool's help.
 */
export class CommandLineError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("CommandLine", reason, options);
    }
}

/** What a flag is followed by: nothing, one value, or a value each time it is given. */
export const FLAG_VALUE = { none: "none", one: "one", many: "many" } as const;
export type FlagValue = VocabularyWord<typeof FLAG_VALUE>;

export interface CommandLine {
    /** The `deno task` the tool runs as, which the help's usage line starts with. */
    readonly task: string;
    /** One sentence: what the tool is and what it is for. `deno.json` describes its task in it. */
    readonly summary: string;
    /** None, or the commands one of which comes first. */
    readonly commands: readonly CommandDeclaration[];
    readonly flags: readonly FlagDeclaration[];
    /** What follows the flags where the tool takes no command; a command declares its own. */
    readonly operands: OperandDeclaration | null;
    readonly examples: readonly string[];
}

export interface CommandDeclaration {
    readonly name: string;
    readonly summary: string;
    readonly operands: OperandDeclaration | null;
}

export interface FlagDeclaration {
    readonly name: string;
    readonly value: FlagValue;
    /** What the help calls the value: `--port <port>`. Null where the flag takes none. */
    readonly valueName: string | null;
    /** The only values the flag takes, or null where any is taken. */
    readonly choices: readonly string[] | null;
    readonly summary: string;
}

export interface OperandDeclaration {
    readonly name: string;
    readonly summary: string;
    readonly minimum: number;
    readonly maximum: number;
    readonly choices: readonly string[] | null;
    /** A file on disk, so one that is not there is refused before anything runs. */
    readonly isPath: boolean;
}

/** A command line understood against its declaration, or the help asked for. */
export interface CommandLineReading<Line extends CommandLine> {
    readonly line: Line;
    readonly isHelpAsked: boolean;
    readonly command: CommandName<Line> | null;
    readonly switches: ReadonlySet<string>;
    readonly values: ReadonlyMap<string, readonly string[]>;
    readonly operands: readonly string[];
}

type CommandName<Line extends CommandLine> = Line["commands"][number]["name"];
/** Any name where the line is not a literal one; the run's assertion then holds what the type cannot. */
type FlagName<Line extends CommandLine, Value extends FlagValue> = string extends
    Line["flags"][number]["name"] ? string
    : Extract<Line["flags"][number], { readonly value: Value }>["name"];

/** Past any line a person types, and past every recording a tool may be handed at once. */
export const ARGUMENTS_MAXIMUM = 2_000;
export const HELP_FLAG = "--help";
const HELP_FLAG_SHORT = "-h";
const FLAG_OPENER = "--";
const SHORT_FLAG_OPENER = "-";
/** Everything after it is an operand, even a word starting with a dash. */
const FLAGS_END = "--";
const VALUE_SEPARATOR = "=";
/** `sysexits.h`'s `EX_USAGE`: 1, 2 and 3 are verdicts `margonem:readings` and others exit with. */
const EXIT_REFUSED = 64;
const INDENT = "  ";
/** Where a description starts after a flag or a command, so they read as one column. */
const COLUMN_WIDTH = 30;

/**
 * The command line this process was started with, understood. Help asked is printed and the
 * process ends; a line not understood is printed with the help, and the process ends refused.
 */
export function readCommandLine<const Line extends CommandLine>(
    line: Line,
): CommandLineReading<Line> {
    const reading = parseCommandLine(line, Deno.args);
    if (reading instanceof CommandLineError) refuseCommandLine(line, reading);
    if (reading.isHelpAsked) {
        console.log(formatCommandHelp(line));
        Deno.exit(0);
    }
    const declaration = lookupOperandDeclaration(line, reading.command);
    if (declaration === null) return reading;
    if (!declaration.isPath) return reading;
    const missing = reading.operands.filter((operand) => !existsSync(operand));
    if (missing.length > 0) {
        refuseCommandLine(line, new CommandLineError(`${missing.join(", ")}: no such file`));
    }
    return reading;
}

/** What the command, or the line where there is none, takes after its flags. */
function lookupOperandDeclaration(
    line: CommandLine,
    command: string | null,
): OperandDeclaration | null {
    if (command === null) return line.operands;
    const declared = line.commands.find((candidate) => candidate.name === command);
    assert(declared !== undefined, "a command understood is a command declared");
    return declared.operands;
}

/** What was not understood, then the help, on the error stream; the process ends refused. */
export function refuseCommandLine(line: CommandLine, failure: CommandLineError): never {
    assert(failure.message.length > 0, "a refusal says what was not understood");
    console.error(`${line.task}: ${failure.message}\n`);
    console.error(formatCommandHelp(line));
    Deno.exit(EXIT_REFUSED);
}

/**
 * The arguments read against the declaration. `@std/cli`'s `parseArgs` is not used: it reads `12`
 * as a number and `--no-cases` as a negation, and an operand here is a path or a word as typed.
 */
export function parseCommandLine<const Line extends CommandLine>(
    line: Line,
    args: readonly string[],
): CommandLineReading<Line> | CommandLineError {
    assert(line.task.length > 0, "a command line belongs to a task");
    if (line.commands.length > 0) assert(line.operands === null, "a command declares its operands");
    else assert(line.commands.length === 0, "a line with no commands declares its own operands");
    if (args.length > ARGUMENTS_MAXIMUM) {
        return new CommandLineError(`more than ${ARGUMENTS_MAXIMUM} arguments`);
    }
    const flagsEnd = args.indexOf(FLAGS_END);
    const flagged = flagsEnd < 0 ? args : args.slice(0, flagsEnd);
    if (flagged.includes(HELP_FLAG) || flagged.includes(HELP_FLAG_SHORT)) {
        return {
            line,
            isHelpAsked: true,
            command: null,
            switches: new Set(),
            values: new Map(),
            operands: [],
        };
    }
    const switches = new Set<string>();
    const values = new Map<string, string[]>();
    const words: string[] = [];
    let index = 0;
    while (index < flagged.length) {
        assert(index < ARGUMENTS_MAXIMUM, "a line is walked inside its bound");
        const argument = flagged[index];
        assert(argument !== undefined, "an argument walked stands inside the line");
        index += 1;
        if (!argument.startsWith(SHORT_FLAG_OPENER)) {
            words.push(argument);
            continue;
        }
        if (!argument.startsWith(FLAG_OPENER)) {
            return new CommandLineError(`${argument} is not a flag this reads`);
        }
        // One flag: its declaration, and the value it is followed by.
        {
            const separator = argument.indexOf(VALUE_SEPARATOR);
            const name = argument.slice(FLAG_OPENER.length, separator < 0 ? undefined : separator);
            const inline = separator < 0 ? null : argument.slice(separator + 1);
            const flag = line.flags.find((declared) => declared.name === name);
            if (flag === undefined) {
                return new CommandLineError(`${FLAG_OPENER}${name} is not a flag this reads`);
            }
            if (flag.value === FLAG_VALUE.none) {
                if (inline !== null) {
                    return new CommandLineError(`${FLAG_OPENER}${name} takes no value`);
                }
                switches.add(name);
                continue;
            }
            const stated = inline ?? flagged[index];
            if (stated === undefined) {
                return new CommandLineError(
                    `${FLAG_OPENER}${name} needs a ${flag.valueName ?? "value"} after it`,
                );
            }
            if (inline === null) index += 1;
            if (stated.length === 0) {
                return new CommandLineError(`${FLAG_OPENER}${name} was given an empty value`);
            }
            if (flag.choices !== null) {
                if (!flag.choices.includes(stated)) {
                    return new CommandLineError(
                        `${FLAG_OPENER}${name} ${stated} is not one of ${flag.choices.join(", ")}`,
                    );
                }
            }
            const given = values.get(name) ?? [];
            if (flag.value === FLAG_VALUE.one) {
                if (given.length > 0) {
                    return new CommandLineError(`${FLAG_OPENER}${name} is given once`);
                }
            }
            values.set(name, [...given, stated]);
        }
    }
    if (flagsEnd >= 0) words.push(...args.slice(flagsEnd + 1));
    let command: CommandName<Line> | null = null;
    if (line.commands.length > 0) {
        const named = words.shift();
        const choices = line.commands.map((declared) => declared.name).join(", ");
        if (named === undefined) return new CommandLineError(`no command given: ${choices}`);
        if (!isCommandName(line, named)) {
            return new CommandLineError(`${named} is not a command this reads: ${choices}`);
        }
        command = named;
    }
    const operands = lookupOperandDeclaration(line, command);
    const refused = calculateOperandRefusal(operands, words);
    if (refused !== null) return refused;
    return { line, isHelpAsked: false, command, switches, values, operands: words };
}

function isCommandName<const Line extends CommandLine>(
    line: Line,
    candidate: string,
): candidate is CommandName<Line> {
    assert(line.commands.length > 0, "a command is looked for where commands are declared");
    return line.commands.some((declared) => declared.name === candidate);
}

/** Why the words after the flags are not what the declaration takes, or null where they are. */
function calculateOperandRefusal(
    declaration: OperandDeclaration | null,
    words: readonly string[],
): CommandLineError | null {
    assert(words.length <= ARGUMENTS_MAXIMUM, "the operands stay inside the line's bound");
    if (declaration === null) {
        if (words.length === 0) return null;
        return new CommandLineError(`${words.join(" ")}: this takes nothing but flags`);
    }
    assert(declaration.minimum <= declaration.maximum, "an operand's range is not empty");
    if (words.includes("")) return new CommandLineError(`an empty ${declaration.name}`);
    if (words.length < declaration.minimum) {
        return new CommandLineError(`needs at least ${declaration.minimum} ${declaration.name}`);
    }
    if (words.length > declaration.maximum) {
        return new CommandLineError(`takes at most ${declaration.maximum} ${declaration.name}`);
    }
    const choices = declaration.choices;
    if (choices === null) return null;
    const outside = words.filter((word) => !choices.includes(word));
    if (outside.length === 0) return null;
    return new CommandLineError(`${outside.join(", ")} is not one of ${choices.join(", ")}`);
}

/** The help: what the tool is for, how it is called, and every word it takes. */
export function formatCommandHelp(line: CommandLine): string {
    assert(line.summary.length > 0, "a tool says what it is for");
    const flags = line.flags.map(formatFlagUsage);
    const commandWord = line.commands.length > 0 ? ["<command>"] : [];
    const operandWord = line.operands === null ? [] : [formatOperandUsage(line.operands)];
    const usage = ["deno task", line.task, ...commandWord, ...flags, ...operandWord].join(" ");
    const lines = [line.task, "", line.summary, "", "Usage:", `${INDENT}${usage}`];
    if (line.commands.length > 0) {
        lines.push("", "Commands:");
        for (const command of line.commands) {
            const operands = command.operands === null
                ? ""
                : ` ${formatOperandUsage(command.operands)}`;
            lines.push(formatColumns(`${command.name}${operands}`, command.summary));
            if (command.operands !== null) {
                lines.push(...formatOperandRows(command.operands, INDENT));
            }
        }
    }
    if (line.operands !== null) {
        lines.push("", "Operands:", ...formatOperandRows(line.operands, ""));
    }
    lines.push("", "Options:");
    for (const flag of line.flags) {
        lines.push(formatColumns(formatFlagWord(flag), flag.summary));
        if (flag.choices !== null) {
            lines.push(formatColumns("", `one of: ${flag.choices.join(", ")}`));
        }
    }
    lines.push(formatColumns(`${HELP_FLAG}, ${HELP_FLAG_SHORT}`, "this help"));
    if (line.examples.length > 0) {
        lines.push("", "Examples:", ...line.examples.map((example) => `${INDENT}${example}`));
    }
    return lines.join("\n");
}

function formatFlagUsage(flag: FlagDeclaration): string {
    assert(flag.name.length > 0, "a flag is named");
    return `[${formatFlagWord(flag)}]`;
}

/** The flag as typed: its name, what follows it, and a mark where it is given as often as asked. */
function formatFlagWord(flag: FlagDeclaration): string {
    assert(flag.name.length > 0, "a flag is named");
    const valueWord = flag.valueName === null ? "" : ` <${flag.valueName}>`;
    const repeats = flag.value === FLAG_VALUE.many ? " …" : "";
    return `${FLAG_OPENER}${flag.name}${valueWord}${repeats}`;
}

function formatOperandUsage(operand: OperandDeclaration): string {
    assert(operand.maximum > 0, "an operand declared is one that may be given");
    const repeats = operand.maximum > 1 ? " …" : "";
    if (operand.minimum === 0) return `[${operand.name}${repeats}]`;
    return `<${operand.name}>${repeats}`;
}

function formatOperandRows(operand: OperandDeclaration, indent: string): string[] {
    assert(operand.summary.length > 0, "an operand says what it is");
    const rows = [formatColumns(`${indent}${operand.name}`, operand.summary)];
    if (operand.choices !== null) {
        rows.push(formatColumns("", `one of: ${operand.choices.join(", ")}`));
    }
    return rows;
}

function formatColumns(left: string, right: string): string {
    assert(right.length > 0, "a row says something beside its name");
    const padded = left.padEnd(COLUMN_WIDTH - INDENT.length);
    if (left.length < COLUMN_WIDTH - INDENT.length) return `${INDENT}${padded}${right}`;
    return `${INDENT}${left}\n${INDENT}${" ".repeat(COLUMN_WIDTH - INDENT.length)}${right}`;
}

/** Whether a flag taking no value was given. */
export function hasCommandFlag<const Line extends CommandLine>(
    reading: CommandLineReading<Line>,
    name: FlagName<Line, typeof FLAG_VALUE.none>,
): boolean {
    assert(isFlagDeclared(reading.line, name, FLAG_VALUE.none), "a switch read is one declared");
    return reading.switches.has(name);
}

function isFlagDeclared(line: CommandLine, name: string, valueKind: FlagValue): boolean {
    assert(name.length > 0, "a flag is read by its name");
    const flag = line.flags.find((declared) => declared.name === name);
    if (flag === undefined) return false;
    return flag.value === valueKind;
}

/** The value a flag taking one was given, or null where it was not given. */
export function getCommandFlagValue<const Line extends CommandLine>(
    reading: CommandLineReading<Line>,
    name: FlagName<Line, typeof FLAG_VALUE.one>,
): string | null {
    assert(isFlagDeclared(reading.line, name, FLAG_VALUE.one), "a value read is one declared");
    const given = reading.values.get(name) ?? [];
    assert(given.length <= 1, "a flag taking one value was given at most one");
    return given[0] ?? null;
}

/** Every value a flag taking many was given, in the order typed. */
export function getCommandFlagValues<const Line extends CommandLine>(
    reading: CommandLineReading<Line>,
    name: FlagName<Line, typeof FLAG_VALUE.many>,
): readonly string[] {
    assert(isFlagDeclared(reading.line, name, FLAG_VALUE.many), "values read are ones declared");
    return reading.values.get(name) ?? [];
}
