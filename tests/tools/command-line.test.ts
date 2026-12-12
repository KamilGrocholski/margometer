/**
 * A command line read against its declaration: the help asked for anywhere, every word the
 * declaration does not hold refused with what it was, and the help written from the same record.
 */

import {
    assert,
    assertEquals,
    assertInstanceOf,
    assertStrictEquals,
    assertStringIncludes,
} from "@std/assert";
import {
    ARGUMENTS_MAXIMUM,
    type CommandLine,
    CommandLineError,
    FLAG_VALUE,
    formatCommandHelp,
    getCommandFlagValue,
    getCommandFlagValues,
    hasCommandFlag,
    parseCommandLine,
} from "#/tools/command-line.ts";

const REPORT = {
    task: "sample:report",
    summary: "What a sample adds up to.",
    commands: [],
    flags: [
        {
            name: "cases",
            value: FLAG_VALUE.none,
            valueName: null,
            choices: null,
            summary: "the cases behind it",
        },
        {
            name: "screen",
            value: FLAG_VALUE.one,
            valueName: "screen",
            choices: ["damage", "healing"],
            summary: "one screen",
        },
        {
            name: "region",
            value: FLAG_VALUE.many,
            valueName: "region",
            choices: null,
            summary: "a region, as often as asked",
        },
    ],
    operands: {
        name: "recording.json",
        summary: "the recordings; none is every one",
        minimum: 0,
        maximum: 3,
        choices: null,
        isPath: true,
    },
    examples: ["deno task sample:report --cases"],
} as const satisfies CommandLine;

const READINGS = {
    task: "sample:readings",
    summary: "Readings of a sample.",
    commands: [
        { name: "status", summary: "what stands", operands: null },
        {
            name: "fetch",
            summary: "fetch one channel",
            operands: {
                name: "channel",
                summary: "where from",
                minimum: 1,
                maximum: 1,
                choices: ["production", "development"],
                isPath: false,
            },
        },
    ],
    flags: [],
    operands: null,
    examples: [],
} as const satisfies CommandLine;

Deno.test("the help is asked for anywhere before the flags end, in either spelling", () => {
    for (const args of [["--help"], ["-h"], ["--cases", "--help"], ["--oops", "-h"]]) {
        const reading = parseCommandLine(REPORT, args);
        assert(!(reading instanceof CommandLineError), `${args.join(" ")} asks for the help`);
        assertStrictEquals(reading.isHelpAsked, true, "and is read as asking");
    }
    const past = parseCommandLine(REPORT, ["--", "--help"]);
    assert(!(past instanceof CommandLineError), "a word past the end of the flags is an operand");
    assertStrictEquals(past.isHelpAsked, false, "and asks for nothing");
    assertEquals(past.operands, ["--help"], "it is kept as typed");
});

Deno.test("a word the declaration does not hold is refused, saying which", () => {
    expectRefused(REPORT, ["--oops"], "--oops is not a flag this reads");
    expectRefused(REPORT, ["-x"], "-x is not a flag this reads");
    expectRefused(REPORT, ["--cases=yes"], "--cases takes no value");
    expectRefused(REPORT, ["--screen"], "--screen needs a screen after it");
    expectRefused(REPORT, ["--screen="], "--screen was given an empty value");
    expectRefused(REPORT, ["--screen", "mana"], "mana is not one of damage, healing");
    expectRefused(REPORT, ["--screen", "damage", "--screen=healing"], "--screen is given once");
    expectRefused(READINGS, [], "no command given: status, fetch");
    expectRefused(READINGS, ["stauts"], "stauts is not a command this reads");
    expectRefused(READINGS, ["status", "now"], "now: this takes nothing but flags");
    expectRefused(READINGS, ["fetch"], "needs at least 1 channel");
    expectRefused(REPORT, ["a.json", ""], "an empty recording.json");
    expectRefused(READINGS, ["fetch", "beta"], "beta is not one of production, development");
});

function expectRefused(line: CommandLine, args: readonly string[], reason: string): void {
    const reading = parseCommandLine(line, args);
    assertInstanceOf(reading, CommandLineError, `${args.join(" ")} is refused`);
    assertStringIncludes(reading.message, reason, "the refusal says what was not understood");
}

Deno.test("operands are taken from none up to the declared most, and refused past it", () => {
    const none = parseCommandLine(REPORT, []);
    assert(!(none instanceof CommandLineError), "none is taken");
    assertEquals(none.operands, [], "and read as none");
    const single = parseCommandLine(REPORT, ["a.json"]);
    assert(!(single instanceof CommandLineError), "one is taken");
    assertEquals(single.operands, ["a.json"], "and read as typed");
    const most = parseCommandLine(REPORT, ["a.json", "b.json", "c.json"]);
    assert(!(most instanceof CommandLineError), "the most declared is taken");
    expectRefused(REPORT, ["a.json", "b.json", "c.json", "d.json"], "takes at most 3");
    const numbered = parseCommandLine(REPORT, ["12"]);
    assert(!(numbered instanceof CommandLineError), "a number is an operand as typed");
    assertEquals(numbered.operands, ["12"], "and stays text");
});

Deno.test("a line is read inside its bound and refused one past it", () => {
    const atBound = Array.from({ length: ARGUMENTS_MAXIMUM }, () => "--cases");
    assert(!(parseCommandLine(REPORT, atBound) instanceof CommandLineError), "at the bound");
    expectRefused(REPORT, [...atBound, "--cases"], `more than ${ARGUMENTS_MAXIMUM} arguments`);
});

Deno.test("flags are read by their declared names, in every spelling of a value", () => {
    const reading = parseCommandLine(REPORT, [
        "--cases",
        "--screen=healing",
        "--region",
        "list",
        "--region=card",
        "a.json",
    ]);
    assert(!(reading instanceof CommandLineError), "the line is understood");
    assertStrictEquals(hasCommandFlag(reading, "cases"), true, "the switch given");
    assertStrictEquals(getCommandFlagValue(reading, "screen"), "healing", "the one value");
    assertEquals(
        getCommandFlagValues(reading, "region"),
        ["list", "card"],
        "every value, in order",
    );
    assertEquals(reading.operands, ["a.json"], "and the operand beside them");
    const bare = parseCommandLine(REPORT, []);
    assert(!(bare instanceof CommandLineError), "nothing given is understood");
    assertStrictEquals(hasCommandFlag(bare, "cases"), false, "a switch not given");
    assertStrictEquals(getCommandFlagValue(bare, "screen"), null, "a value not given");
    assertEquals(getCommandFlagValues(bare, "region"), [], "values not given");
    const fetched = parseCommandLine(READINGS, ["fetch", "development"]);
    assert(!(fetched instanceof CommandLineError), "a command and its operand are understood");
    assertStrictEquals(fetched.command, "fetch", "the command");
    assertEquals(fetched.operands, ["development"], "and what follows it");
});

Deno.test("the help names the task, says what it is for and lists every word it takes", () => {
    const help = formatCommandHelp(REPORT);
    assertStringIncludes(help, "What a sample adds up to.");
    assertStringIncludes(
        help,
        "deno task sample:report [--cases] [--screen <screen>] [--region <region> …] " +
            "[recording.json …]",
    );
    assertStringIncludes(help, "one of: damage, healing");
    assertStringIncludes(help, "--help, -h");
    assertStringIncludes(help, "deno task sample:report --cases");
    const commands = formatCommandHelp(READINGS);
    assertStringIncludes(commands, "deno task sample:readings <command>");
    assertStringIncludes(commands, "fetch <channel>");
    assertStringIncludes(commands, "one of: production, development");
});
