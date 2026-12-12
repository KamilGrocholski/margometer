/**
 * How tall the card a person's row opens stands, measured in lines over the recordings. The card
 * is the panel's own (`src/ui/panel-element.ts`, which also owns what a line costs), composed for
 * every ranking row of the fight the runtime's chain replays, with no game to name a key the
 * repository has no word for: a card the game translates may run longer. The counts stay here
 * (**V5**).
 */

import { assert, assertExists, assertStrictEquals } from "@std/assert";
import { formatInteger } from "#/libs/number-text.ts";
import { CARD_LINE, presentRankingCard, tallyCardSize } from "#/src/ui/panel-element.ts";
import { NOTHING_SUSPECT, presentScreen, type RankingRow } from "#/src/ui/panel-content.ts";
import { type PanelMetric, SCREEN_ORDER, SIDE_CHOICE } from "#/src/ui/panel-screen.ts";
import { TYPE_STEP_DEFAULT } from "#/src/ui/panel-choice.ts";
import {
    formatRecordingName,
    readRecordedMaterial,
    RECORDING_OPERANDS,
    type ReplayedFight,
    replayRecordedMaterial,
} from "./recorded-material.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import { type CommandLine, FLAG_VALUE, hasCommandFlag, readCommandLine } from "./command-line.ts";

/** A card measurement asked for past its bound, or handed a recording by number. */
export class CardHeightError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("CardHeight", reason, options);
    }
}

/** One card, and where it was opened from, so a figure can be gone and looked at. */
export interface CardHeight {
    recording: string;
    screen: PanelMetric;
    name: string;
    lines: number;
    groups: number;
    notes: number;
}

/**
 * Past the corpus by a wide margin: 315 ranking rows over `captures/` on 2026-09-25 times the four
 * screens is 1,260. The bound is loud rather than a clamp, because a walk that stopped counting
 * would report a median over the cards it reached and read like one over all of them.
 */
export const CARDS_MAXIMUM = 65_536;
/** How many of the tallest `--tallest` names, which is a screenful and not a bound on anything. */
const TALLEST_LISTED = 12;

export const COMMAND_LINE = {
    task: "panel:card-height",
    summary: "How tall, in lines, the card a ranking row opens stands over the recordings.",
    commands: [],
    flags: [
        {
            name: "tallest",
            value: FLAG_VALUE.none,
            valueName: null,
            choices: null,
            summary: "the tallest cards, with whom and where",
        },
    ],
    operands: RECORDING_OPERANDS,
    examples: [
        "deno task panel:card-height",
        "deno task panel:card-height --tallest",
        "deno task panel:card-height captures/<file>.json",
    ],
} as const satisfies CommandLine;

/** Every card the ranking of every screen opens, in the order the screens and rows are drawn. */
export function calculateCardHeights(replayed: readonly ReplayedFight[]): CardHeight[] {
    const heights: CardHeight[] = [];
    for (const replayedFight of replayed) {
        for (const height of calculateFightCardHeights(replayedFight)) {
            addCardHeight(heights, height);
        }
    }
    assert(heights.length >= replayed.length, "every fight opens at least one card");
    return heights;
}

function calculateFightCardHeights(replayed: ReplayedFight): CardHeight[] {
    const { view, figures } = replayed.reading;
    const heights: CardHeight[] = [];
    for (const screen of SCREEN_ORDER) {
        const reading = presentScreen(
            figures.statistics,
            view.roster,
            screen,
            SIDE_CHOICE.everyone,
            view.readerSide,
            NOTHING_SUSPECT,
        );
        for (const row of reading.rows) heights.push(calculateCardHeight(replayed, screen, row));
    }
    assert(heights.length > 0, "a fight replayed ranks somebody to open a card on");
    return heights;
}

function calculateCardHeight(
    replayed: ReplayedFight,
    screen: PanelMetric,
    row: RankingRow,
): CardHeight {
    assert(Number.isSafeInteger(row.combatantId), "a ranking row names somebody by number");
    const reading = presentRankingCard(row, screen, replayed.reading.view.readerSide, null);
    const size = tallyCardSize(reading, TYPE_STEP_DEFAULT);
    assert(size.lines > 0, "a card drawn at all stands at least one line");
    const notes = reading.groups
        .flatMap((group) => group.lines)
        .filter((line) => line.kind === CARD_LINE.note).length;
    return {
        recording: formatRecordingName(replayed.fight.path),
        screen,
        name: reading.name,
        lines: size.lines,
        groups: size.groups,
        notes,
    };
}

/**
 * One card more, or refused at the bound. ⚠️ Held card by card: a fight opens its cards a row on
 * every screen at a time, so a count checked per fight would stand past the bound before it saw it.
 */
export function addCardHeight(heights: CardHeight[], height: CardHeight): void {
    assert(heights.length <= CARDS_MAXIMUM, "a run never stood past its bound");
    if (heights.length >= CARDS_MAXIMUM) {
        throw new CardHeightError(`more cards than the ${CARDS_MAXIMUM} a run holds`);
    }
    heights.push(height);
}

export function formatHeightReport(heights: readonly CardHeight[]): string[] {
    assert(heights.length > 0, "a report is written over cards that were measured");
    const lines = heights.map((height) => height.lines).toSorted((count, otherCount) =>
        count - otherCount
    );
    const notes = heights.map((height) => height.notes).toSorted((count, otherCount) =>
        count - otherCount
    );
    const tallest = lines.at(-1);
    assertExists(tallest, "the tallest card is one of the cards measured");
    const said = [
        `cards          ${formatInteger(heights.length)}`,
        `lines median   ${formatInteger(getMedian(lines))}`,
        `lines tallest  ${formatInteger(tallest)}`,
        `notes median   ${formatInteger(getMedian(notes))}`,
    ];
    const countByLines = new Map<number, number>();
    for (const height of heights) {
        countByLines.set(height.lines, (countByLines.get(height.lines) ?? 0) + 1);
    }
    const counted = [...countByLines].toSorted((tally, otherTally) => tally[0] - otherTally[0]);
    assertStrictEquals(
        counted.length,
        countByLines.size,
        "a distribution states every height once",
    );
    said.push(
        "heights        " +
            counted.map(([lineCount, cardCount]) => `${lineCount}:${cardCount}`).join(" "),
    );
    return said;
}

/** The middle of an ordered run, and the lower of the two where it has an even count. */
function getMedian(ordered: readonly number[]): number {
    assert(ordered.length > 0, "a median is taken of something");
    const median = ordered[Math.floor((ordered.length - 1) / 2)];
    assertExists(median, "the middle of an ordered run is inside it");
    return median;
}

export function formatTallestReport(heights: readonly CardHeight[]): string[] {
    assert(heights.length > 0, "the tallest cards are listed out of cards that were measured");
    const ordered = heights.toSorted((height, otherHeight) => otherHeight.lines - height.lines);
    return ordered.slice(0, TALLEST_LISTED).map((height) =>
        `${
            formatInteger(height.lines)
        } lines  ${height.screen}  ${height.name}  ${height.recording}`
    );
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    const material = readRecordedMaterial(asked.operands);
    const heights = calculateCardHeights(replayRecordedMaterial(material));
    console.log(`material ${material.material}`);
    for (const line of formatHeightReport(heights)) console.log(line);
    if (hasCommandFlag(asked, "tallest")) {
        for (const line of formatTallestReport(heights)) console.log(line);
    }
}
