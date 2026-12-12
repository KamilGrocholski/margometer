/**
 * What a key states about itself over the recordings: how often it occurs, where it sits, and what
 * it carries beside itself. The messages are the ones the add-on's chain took out of each payload
 * (`tools/recorded-material.ts`), and which keys a placement stands on is what
 * `src/core/protocol-key.ts` reads them as. The `_Shape:_` line in `docs/protocol-keys.md` is this
 * measurement written down, and `tests/tools/fight-protocol-key-shapes.test.ts` holds the two together.
 */

import { assert, assertStrictEquals } from "@std/assert";
import { formatInteger, parseDecimal, parseInteger } from "#/libs/number-text.ts";
import { isOneOf, type VocabularyWord } from "#/libs/vocabulary.ts";
import { KEY_FAMILY, type KeyMeaning, lookupKeyMeaning } from "#/src/core/protocol-key.ts";
import { parseProtocolMessage } from "#/src/core/fight-decoder.ts";
import { RECORDINGS_DIRECTORY } from "#/tests/recording-sources.ts";
import { BACKTICK, parseBacktickedPhrases, REGISTER_PATH } from "./help-claim-register.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import {
    readRecordedMaterial,
    RECORDING_SUFFIX,
    RECORDINGS_MAXIMUM,
    type ReplayedFight,
    replayRecordedMaterial,
} from "./recorded-material.ts";
import { type CommandLine, readCommandLine } from "./command-line.ts";

/** A key stated in a shape no phrase says, or a register line this tool cannot read. */
export class ProtocolKeyShapeError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("ProtocolKeyShape", reason, options);
    }
}

/**
 * Where every occurrence of a key sits, strongest first, which is the order a claim is picked in.
 * The last two are a chain: a blow's damage is the damage family, and `+oth_dmg` is damage a
 * message reports with no blow of its own carrying it.
 */
export const KEY_PLACEMENT = {
    alone: "alone in its message",
    onAnnouncement: "on a skill announcement",
    onBlow: "on a blow",
    onDamage: "on a message reporting damage",
    anywhere: "anywhere",
} as const;
export type KeyPlacement = VocabularyWord<typeof KEY_PLACEMENT>;

/** What the key states beside itself, read through `libs/number-text.ts` rather than by eye. */
export const KEY_VALUE = {
    none: "no value",
    whole: "a whole number",
    number: "a number",
    text: "text",
} as const;
export type KeyValue = VocabularyWord<typeof KEY_VALUE>;

/** One key, as the recordings state it: the three claims the register writes on one line. */
export interface KeyShape {
    key: string;
    occurrences: number;
    placement: KeyPlacement;
    value: KeyValue;
}

/** One `### \`key\`` heading of the register. A `null` shape is an entry stating no `_Shape:_`. */
export interface RegisteredKey {
    key: string;
    line: number;
    verdict: string;
    shape: KeyShape | null;
}

/** A sentence of an entry's prose counting a key's occurrences, and the recordings it names. */
export interface ProseCountClaim {
    key: string;
    /** The line the paragraph opens on, which is where a reader goes to fix the sentence. */
    line: number;
    sentence: string;
    recordings: string[];
}

/** What a key has been seen doing so far: narrowed by every occurrence, never widened. */
interface ShapeTally {
    occurrences: number;
    placements: Set<KeyPlacement>;
    values: Set<KeyValue>;
}

/**
 * The family entry, the one heading naming no key: the client has no case label for the family's
 * members, and the register mirrors that rather than writing an entry per member.
 */
export const DAMAGE_FAMILY_HEADING = "?dmg*";

const KEY_PLACEMENTS = Object.values(KEY_PLACEMENT);
const KEY_VALUES = Object.values(KEY_VALUE);
/** The three families a message announcing a skill is recognised by. */
const ANNOUNCEMENT_FAMILIES: readonly KeyMeaning["kind"][] = [
    KEY_FAMILY.skillName,
    KEY_FAMILY.customSkillName,
    KEY_FAMILY.skillId,
];
const HEADING_OPENER = "### ";
/** What stands between a heading's key and its verdict. */
const VERDICT_DASH = "—";
/** The sentence in the preamble naming every verdict an entry may carry. */
const VERDICTS_STATED = "**A verdict is one of ";
/** Read over the text with its wrapping taken out: `deno fmt` breaks the sentence over lines. */
const COUNT_RULE_STATED = "**A count of occurrences in prose ";
const BOLD = "**";
const SHAPE_MARKER = "_Shape:_";
const OCCURRENCE_WORD = "occurrences";
/** The stem covering `occurrence` and `occurrences` at once. */
const OCCURRENCE_STEM = "occurrence";
/** Words standing where a figure would: `both` and `single` spell a count without a digit. */
const COUNT_WORDS = [
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "both",
    "single",
];
/** What a sentence wraps a word in: markdown emphasis, and the punctuation around a clause. */
const WORD_EDGES = "*_`.,;:()[]\"'";
const SENTENCE_END = ". ";
/** Past the claims the register carries, and past what a document of its size could state. */
export const CLAIMS_MAXIMUM = 1024;
/**
 * Past the words of any sentence the register writes: 104 at most over its 129 entries, read
 * 2026-10-07. A sentence naming many recordings is words as well, so this stands past
 * `RECORDINGS_MAXIMUM`, the most one sentence may name.
 */
export const WORDS_MAXIMUM = 16_384;
const CLAIM_SEPARATOR = ";";
export const CLAIMS_PER_LINE = 3;
/** The corpus carries 119 keys, 2026-09-25: this is past what a protocol change would add. */
export const KEYS_MAXIMUM = 4096;
const KEY_COLUMN = 26;
const PLACEMENT_COLUMN = 30;
const VALUE_COLUMN = 15;
const COUNT_WIDTH = 7;

export const COMMAND_LINE = {
    task: "fight:protocol-key-shapes",
    summary:
        "What every protocol key states about itself over the recordings, beside the Shape line docs/protocol-keys.md writes for it.",
    commands: [],
    flags: [],
    operands: null,
    examples: [
        "deno task fight:protocol-key-shapes",
    ],
} as const satisfies CommandLine;

/** Every key the recordings carry, and the three claims each earns, in code-unit order of key. */
export function tallyKeyShapes(
    replayed: readonly ReplayedFight[],
    keysMaximum = KEYS_MAXIMUM,
): KeyShape[] {
    assert(replayed.length > 0, "a measurement is taken over something");
    assert(keysMaximum <= KEYS_MAXIMUM, "a tally is bounded no further than its own bound");
    const tallies = new Map<string, ShapeTally>();
    for (const { fight, reading } of replayed) {
        for (const message of reading.messagesByPayload.flat()) {
            // Add what one message says of each key it carries.
            const parsed = parseProtocolMessage(message);
            if (parsed instanceof Error) {
                throw new ProtocolKeyShapeError(
                    `${fight.path}: the grammar refused a message, ${parsed.name}`,
                    { cause: parsed },
                );
            }
            const parameters = parsed.parameters;
            const placements = decodeKeyPlacements(
                new Set(parameters.map((parameter) => parameter.key)),
            );
            for (const parameter of parameters) {
                const keyValue = decodeKeyValue(parameter.value);
                const tally = tallies.get(parameter.key);
                if (tally === undefined) {
                    tallies.set(parameter.key, {
                        occurrences: 1,
                        placements: new Set(placements),
                        values: new Set([keyValue]),
                    });
                    continue;
                }
                tally.occurrences += 1;
                tally.values.add(keyValue);
                for (const placement of [...tally.placements]) {
                    if (!placements.has(placement)) tally.placements.delete(placement);
                }
            }
            // Past the bound by no more than one message's keys, which the grammar bounds.
            if (tallies.size > keysMaximum) {
                throw new ProtocolKeyShapeError(
                    `the recordings carry more keys than the ${keysMaximum} tallied`,
                );
            }
        }
    }
    const shapes: KeyShape[] = [];
    for (const key of [...tallies.keys()].sort()) {
        const tally = tallies.get(key);
        assert(tally !== undefined, "a key listed off the tallies has one");
        shapes.push({
            key,
            occurrences: tally.occurrences,
            placement: decodeShapePlacement(key, tally.placements),
            value: decodeShapeValue(key, tally.values),
        });
    }
    assertStrictEquals(shapes.length, tallies.size, "every key tallied is a shape");
    return shapes;
}

/** Every placement that holds for one message, judged on the keys the whole message carries. */
function decodeKeyPlacements(carried: ReadonlySet<string>): Set<KeyPlacement> {
    assert(carried.size > 0, "a placement is asked of a message carrying a key");
    const families = new Set([...carried].map((key) => lookupKeyMeaning(key)?.kind ?? null));
    const placements = new Set<KeyPlacement>([KEY_PLACEMENT.anywhere]);
    if (carried.size === 1) placements.add(KEY_PLACEMENT.alone);
    if (ANNOUNCEMENT_FAMILIES.some((family) => families.has(family))) {
        placements.add(KEY_PLACEMENT.onAnnouncement);
    }
    if (families.has(KEY_FAMILY.damage)) {
        placements.add(KEY_PLACEMENT.onBlow);
        placements.add(KEY_PLACEMENT.onDamage);
    } else if (families.has(KEY_FAMILY.namedDamage)) {
        placements.add(KEY_PLACEMENT.onDamage);
    }
    return placements;
}

/** The most specific of the four one occurrence states. `null` is no value, never empty text. */
function decodeKeyValue(stated: string | null): KeyValue {
    if (stated === null) return KEY_VALUE.none;
    if (parseInteger(stated) !== null) return KEY_VALUE.whole;
    if (parseDecimal(stated) !== null) return KEY_VALUE.number;
    return KEY_VALUE.text;
}

/** The strongest phrase still standing, which is what the register writes. */
function decodeShapePlacement(key: string, placements: ReadonlySet<KeyPlacement>): KeyPlacement {
    assert(placements.has(KEY_PLACEMENT.anywhere), "the floor is never narrowed away");
    const strongest = KEY_PLACEMENTS.find((placement) => placements.has(placement));
    assert(strongest !== undefined, `${key} sits somewhere, if only at the floor`);
    return strongest;
}

/**
 * The one phrase holding for every occurrence. A whole number is a number, so a key stating both
 * is `a number`; a value on some occurrences and none on others is a shape this vocabulary cannot
 * say, and is refused rather than filed under the nearest word.
 */
function decodeShapeValue(key: string, values: ReadonlySet<KeyValue>): KeyValue {
    assert(values.size > 0, "a claim is made about a key something was seen of");
    const [only] = values;
    assert(only !== undefined, "a set holding something has a first member");
    if (values.size === 1) return only;
    if (values.has(KEY_VALUE.none)) {
        throw new ProtocolKeyShapeError(`${key} states a value on some occurrences and not others`);
    }
    return values.has(KEY_VALUE.text) ? KEY_VALUE.text : KEY_VALUE.number;
}

/**
 * Every entry the register opens, with the claim under it. The `_Shape:_` line is taken from the
 * entry it stands in and never from the next one, so an omission reads as one.
 */
export function parseRegisteredKeys(text: string): RegisteredKey[] {
    assert(text.length > 0, "a register read for its entries says something");
    const entries: RegisteredKey[] = [];
    for (const [offset, line] of text.split("\n").entries()) {
        const heading = parseRegisterHeading(line, offset + 1);
        if (heading !== null) {
            if (entries.length === KEYS_MAXIMUM) {
                throw new ProtocolKeyShapeError(
                    `the register opens more than ${KEYS_MAXIMUM} keys`,
                );
            }
            entries.push(heading);
            continue;
        }
        const open = entries.at(-1);
        if (open === undefined) continue;
        if (open.shape !== null) continue;
        open.shape = parseShapeLine(open.key, line);
    }
    assert(entries.length <= KEYS_MAXIMUM, "a register states no more entries than the bound");
    return entries;
}

/**
 * The key and verdict a `### ` heading states, or null where the line is not one. The verdict
 * keeps every word after the dash: `not a battle key` is four of them.
 */
function parseRegisterHeading(line: string, lineNumber: number): RegisteredKey | null {
    assert(lineNumber > 0, "a line number is one-based");
    if (!line.startsWith(HEADING_OPENER)) return null;
    const rest = line.slice(HEADING_OPENER.length);
    if (!rest.startsWith(BACKTICK)) return null;
    const close = rest.indexOf(BACKTICK, BACKTICK.length);
    if (close === -1) return null;
    const key = rest.slice(BACKTICK.length, close);
    if (key.length === 0) return null;
    const verdict = rest.slice(close + BACKTICK.length).split(VERDICT_DASH).join("").trim();
    return { key, line: lineNumber, verdict, shape: null };
}

/**
 * The three claims one `_Shape:_` line makes, or null where the line is not one. The vocabulary
 * section writes the same claims under a bold marker, and is deliberately not read.
 */
function parseShapeLine(key: string, line: string): KeyShape | null {
    assert(key.length > 0, "a claim read off a line belongs to a key");
    if (!line.startsWith(SHAPE_MARKER)) return null;
    const claims = line.slice(SHAPE_MARKER.length).split(CLAIM_SEPARATOR).map((claim) =>
        claim.trim()
    );
    if (claims.length !== CLAIMS_PER_LINE) {
        throw new ProtocolKeyShapeError(
            `${key} states ${claims.length} claims, not ${formatInteger(CLAIMS_PER_LINE)}`,
        );
    }
    const [counted, placement, valueClaim] = claims;
    assert(counted !== undefined, "a line split in three has a first claim");
    assert(placement !== undefined, "and a second");
    assert(valueClaim !== undefined, "and a third");
    return {
        key,
        occurrences: parseShapeLineOccurrences(key, counted),
        placement: parseShapeLinePlacement(key, placement),
        value: parseShapeLineValue(key, valueClaim),
    };
}

/** `398 occurrences`, and a refusal for anything else: a count read wrong is a claim moved. */
function parseShapeLineOccurrences(key: string, claim: string): number {
    const ending = ` ${OCCURRENCE_WORD}`;
    if (!claim.endsWith(ending)) {
        throw new ProtocolKeyShapeError(`${key} counts in a word this reader does not know`);
    }
    const counted = claim.slice(0, claim.length - ending.length);
    const occurrences = parseInteger(counted);
    if (occurrences === null) {
        throw new ProtocolKeyShapeError(`${key} states "${counted}" where a count goes`);
    }
    assert(Number.isSafeInteger(occurrences), "a count read off digits is whole");
    return occurrences;
}

/** A phrase outside the list is refused rather than read as silence. */
function parseShapeLinePlacement(key: string, claim: string): KeyPlacement {
    if (!isOneOf(KEY_PLACEMENTS, claim)) {
        throw new ProtocolKeyShapeError(
            `${key} sits "${claim}", which is not one of the ${
                formatInteger(KEY_PLACEMENTS.length)
            }`,
        );
    }
    return claim;
}

function parseShapeLineValue(key: string, claim: string): KeyValue {
    if (!isOneOf(KEY_VALUES, claim)) {
        throw new ProtocolKeyShapeError(
            `${key} carries "${claim}", which is not one of the ${
                formatInteger(KEY_VALUES.length)
            }`,
        );
    }
    return claim;
}

/**
 * The verdicts the register says it uses, read off the one sentence that states them rather than
 * spelled a second time here (**C15**): a verdict the document stops naming stops being legal.
 */
export function parseStatedVerdicts(text: string): string[] {
    assert(text.length > 0, "a register read for its vocabulary says something");
    for (const line of text.split("\n")) {
        if (!line.startsWith(VERDICTS_STATED)) continue;
        const stated = parseBacktickedPhrases(line);
        assert(stated.length > 0, "the sentence naming the verdicts names at least one");
        return stated;
    }
    throw new ProtocolKeyShapeError(
        `${REGISTER_PATH}: no sentence states which verdicts an entry may carry`,
    );
}

/**
 * What the register says a count in prose has to name, read off the register rather than written
 * down here (**C15**). The sentence going missing throws, so deleting it turns the rule off loudly.
 */
export function parseStatedCountRule(text: string): string {
    assert(text.length > 0, "a register read for its rule says something");
    const flowing = text.split("\n").map((line) => line.trim()).join(" ");
    const ruleAt = flowing.indexOf(COUNT_RULE_STATED);
    if (ruleAt === -1) {
        throw new ProtocolKeyShapeError(
            `${REGISTER_PATH}: no sentence states what a count written in prose has to name`,
        );
    }
    const opened = ruleAt + BOLD.length;
    const end = flowing.indexOf(BOLD, opened);
    if (end === -1) {
        throw new ProtocolKeyShapeError(`${REGISTER_PATH}: the count rule never closes its bold`);
    }
    assert(end > opened, "a rule that closes says something between its markers");
    return flowing.slice(opened, end);
}

/**
 * Every sentence of the register's prose that counts occurrences of a key, with the recordings it
 * names. Walked as paragraphs, because `deno fmt` wraps a sentence over lines and a reader over
 * lines sees a count and its material as two separate claims.
 */
export function parseProseCountClaims(text: string): ProseCountClaim[] {
    assert(text.length > 0, "a register read for its prose says something");
    const claims: ProseCountClaim[] = [];
    let key = "";
    let paragraph = "";
    let opened = 0;
    for (const [offset, line] of text.split("\n").entries()) {
        const heading = parseRegisterHeading(line, offset + 1);
        if (heading !== null) {
            addProseCountClaims(claims, key, opened, paragraph);
            key = heading.key;
            paragraph = "";
            continue;
        }
        if (key.length === 0) continue;
        if (line.trim().length === 0) {
            addProseCountClaims(claims, key, opened, paragraph);
            paragraph = "";
            continue;
        }
        if (line.startsWith(SHAPE_MARKER)) continue;
        if (paragraph.length === 0) opened = offset + 1;
        paragraph = paragraph.length === 0 ? line.trim() : `${paragraph} ${line.trim()}`;
    }
    addProseCountClaims(claims, key, opened, paragraph);
    assert(claims.length <= CLAIMS_MAXIMUM, "a register states no more claims than the bound");
    return claims;
}

/** One paragraph's sentences, each asked whether it counts something the `_Shape:_` line owns. */
function addProseCountClaims(
    claims: ProseCountClaim[],
    key: string,
    line: number,
    paragraph: string,
): void {
    assert(claims.length <= CLAIMS_MAXIMUM, "a tally stays inside its stated bound");
    assert(line >= 0, "a paragraph knows which line it opened on");
    if (key.length === 0) return;
    if (paragraph.length === 0) return;
    for (const sentence of paragraph.split(SENTENCE_END)) {
        if (!isCountingSentence(sentence)) continue;
        if (claims.length === CLAIMS_MAXIMUM) {
            throw new ProtocolKeyShapeError(
                `the register makes more than ${CLAIMS_MAXIMUM} claims`,
            );
        }
        claims.push({ key, line, sentence, recordings: parseRecordingsNamed(sentence) });
    }
}

/** A count stands immediately before the word it counts, which is the one shape prose uses. */
function isCountingSentence(sentence: string): boolean {
    const words: string[] = [];
    for (const raw of sentence.split(" ")) {
        let start = 0;
        let end = raw.length;
        // Trim the word's edges: `**Both**` and `340,` are the words `both` and `340` to a count.
        {
            for (let position = 0; position < raw.length; position += 1) {
                if (!WORD_EDGES.includes(raw.charAt(position))) break;
                start = position + 1;
            }
            for (let position = raw.length; position > start; position -= 1) {
                if (!WORD_EDGES.includes(raw.charAt(position - 1))) break;
                end = position - 1;
            }
            assert(end >= start, "a word trimmed from both ends has not crossed itself");
        }
        const word = raw.slice(start, end);
        if (word.length === 0) continue;
        if (words.length === WORDS_MAXIMUM) {
            throw new ProtocolKeyShapeError(`a sentence runs past ${WORDS_MAXIMUM} words`);
        }
        words.push(word);
    }
    for (const [wordIndex, word] of words.entries()) {
        if (!word.toLowerCase().startsWith(OCCURRENCE_STEM)) continue;
        if (wordIndex === 0) continue;
        if (isCountWord(words[wordIndex - 1] ?? "")) return true;
    }
    return false;
}

/** Digits, or a word that spells a figure. `every` and `each` are neither, and are the point. */
function isCountWord(word: string): boolean {
    if (word.length === 0) return false;
    if (parseInteger(word) !== null) return true;
    return COUNT_WORDS.includes(word.toLowerCase());
}

/** Every recording path the sentence names, which is the material a count may rest on. */
function parseRecordingsNamed(sentence: string): string[] {
    const named: string[] = [];
    let pathAt = sentence.indexOf(RECORDINGS_DIRECTORY);
    for (let look = 0; look <= RECORDINGS_MAXIMUM; look += 1) {
        if (pathAt === -1) return named;
        const end = sentence.indexOf(RECORDING_SUFFIX, pathAt);
        if (end === -1) return named;
        named.push(sentence.slice(pathAt, end + RECORDING_SUFFIX.length));
        pathAt = sentence.indexOf(RECORDINGS_DIRECTORY, end);
    }
    throw new ProtocolKeyShapeError(
        `a sentence names more than the ${RECORDINGS_MAXIMUM} recordings a corpus holds`,
    );
}

/** The line the register writes, formatted from a measurement so nobody types one by hand. */
export function formatShapeLine(shape: KeyShape): string {
    assert(shape.key.length > 0, "a line is written for a key");
    assert(shape.occurrences > 0, "and about a key something was seen of");
    const counted = formatInteger(shape.occurrences);
    return `${SHAPE_MARKER} ${counted} ${OCCURRENCE_WORD}; ${shape.placement}; ${shape.value}`;
}

/** Each measured key beside what the register states of it, and how many disagree. */
export function formatShapeReport(
    shapes: readonly KeyShape[],
    material: string,
    register: string,
): string {
    assert(material.length > 0, "a report names the material it was taken over");
    const entries = parseRegisteredKeys(register);
    const stated = new Map(
        entries.map((registeredKey) => [registeredKey.key, registeredKey.shape]),
    );
    const named = new Set(entries.map((registeredKey) => registeredKey.key));
    const lines = [
        `what a key states about itself, over ${material}`,
        "",
        `${"key".padEnd(KEY_COLUMN)} ${"occurs".padStart(COUNT_WIDTH)}` +
        ` ${"where".padEnd(PLACEMENT_COLUMN)} ${"carries".padEnd(VALUE_COLUMN)} register`,
    ];
    let disagreed = 0;
    for (const shape of shapes) {
        let note: string;
        if (isDocumentedByFamily(shape.key, named)) {
            note = `— ${DAMAGE_FAMILY_HEADING}`;
        } else {
            note = formatShapeReportNote(shape, stated.get(shape.key));
            if (note.length > 0) disagreed += 1;
        }
        const counted = formatInteger(shape.occurrences).padStart(COUNT_WIDTH);
        lines.push(
            `${shape.key.padEnd(KEY_COLUMN)} ${counted} ${
                shape.placement.padEnd(PLACEMENT_COLUMN)
            }` +
                ` ${shape.value.padEnd(VALUE_COLUMN)} ${note}`,
        );
    }
    assert(disagreed <= shapes.length, "no more disagreements than rows");
    const total = formatInteger(shapes.length);
    lines.push("", `${formatInteger(disagreed)} of ${total} disagree with ${REGISTER_PATH}`);
    return `${lines.join("\n")}\n`;
}

/** Nothing where the register agrees; where it does not, what it says, so a fix is one paste. */
function formatShapeReportNote(shape: KeyShape, stated: KeyShape | null | undefined): string {
    if (stated === undefined) return "— no entry";
    if (stated === null) return "— entry states no shape";
    assertStrictEquals(stated.key, shape.key, "a claim is compared with the key it is about");
    const said = `— states ${
        formatInteger(stated.occurrences)
    }; ${stated.placement}; ${stated.value}`;
    if (stated.occurrences !== shape.occurrences) return said;
    if (stated.placement !== shape.placement) return said;
    if (stated.value !== shape.value) return said;
    return "";
}

/**
 * A carried key the family entry documents rather than one of its own. The `thirdatt` pair is read
 * as the family and carries entries, which is why this asks the register and not only the reading.
 */
export function isDocumentedByFamily(key: string, registered: ReadonlySet<string>): boolean {
    assert(key.length > 0, "a key is asked about by name");
    assert(registered.has(DAMAGE_FAMILY_HEADING), "and against a register that opens the family");
    if (registered.has(key)) return false;
    return lookupKeyMeaning(key)?.kind === KEY_FAMILY.damage;
}

if (import.meta.main) {
    void readCommandLine(COMMAND_LINE);
    const replayed = replayRecordedMaterial(readRecordedMaterial([]));
    const material = `${formatInteger(replayed.length)} recordings in ${RECORDINGS_DIRECTORY}`;
    const report = formatShapeReport(
        tallyKeyShapes(replayed),
        material,
        Deno.readTextFileSync(REGISTER_PATH),
    );
    console.log(report.trimEnd());
}
