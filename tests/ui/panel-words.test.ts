/**
 * What the reader reads, held to what it must never say.
 *
 * Reading a sentence back from the module that wrote it would hold the two to be the same and
 * neither to be right, so nothing here compares a word to itself. What is checked is what a
 * sentence can be wrong about whatever it says: that it carries none of our vocabulary, no key of
 * the game's and no English word, that it closes as the others of its kind close, and that a count
 * is spelled the way Polish spells one.
 */

import {
    assert,
    assertEquals,
    assertExists,
    assertStrictEquals,
    assertStringIncludes,
} from "@std/assert";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import { CHARGED_SKILL_STATE } from "#/src/core/charged-skill.ts";
import {
    CARD_WORDS,
    CAVEAT,
    CAVEATS,
    CHOICE_REFUSED_ANSWER,
    CLIENT_LABEL_CHARACTERS_MAXIMUM,
    COUNTED_NOUN_WORDS,
    DEFENCE_WORD_BY_KEY,
    DESTROYED_WORD_BY_KEY,
    DETAILS_NOTES,
    DETAILS_WORDS,
    ELEMENT_WORD_BY_KEY,
    EVERY_SLOT_PINNED_ANSWER,
    FIGHT_CARD_WORDS,
    formatCardSubtitle,
    formatChargedSkillSubtitle,
    formatCountedNoun,
    formatDamageKind,
    formatDefect,
    formatDestroyed,
    formatFigure,
    formatGrammarRefusedSuspicion,
    formatJoinedInProgressSuspicion,
    formatKeptUnread,
    formatLostMessageSuspicion,
    formatNamesReachedByGap,
    formatNoParameterRowSuspicion,
    formatNoParameterSuspicion,
    formatPlace,
    formatShareRounded,
    formatSharesApportioned,
    formatShelfSize,
    formatShelfTime,
    formatSideCounts,
    formatTurnOrdinal,
    formatTurnsLeft,
    formatUndrawn,
    formatUnknownKeyRowSuspicion,
    formatUnknownKeySuspicion,
    formatUnplacedHealRowSuspicion,
    formatUnplacedHealSuspicion,
    formatUses,
    formatWholeUngrouped,
    getCaveatForKind,
    getCaveatForUnannounced,
    getDirectionWordsForMetric,
    getLetterForShelfOutcome,
    getNoteForCaveat,
    getNoteForNoKind,
    getNoteForOpenedUnnamedStanding,
    getNoteForUnnamedEnd,
    getWordsForCardMetric,
    getWordsForChargedSkill,
    getWordsForHealthSource,
    getWordsForHelperAbsence,
    getWordsForNothing,
    getWordsForNoun,
    getWordsForOutcome,
    getWordsForPin,
    getWordsForPinnedScope,
    getWordsForPinnedStanding,
    getWordsForShelfOutcome,
    getWordsForSide,
    getWordsForStorage,
    getWordsForStorageMeaning,
    getWordsForTurnState,
    getWordsForTypeStep,
    getWordsForUnannounced,
    getWordsForWindow,
    HEALTH_LOSS_WORD_BY_KEY,
    HEALTH_SOURCE_WORD_BY_KEY,
    HELPER_WORDS,
    LEGENDARY_BONUS_WORD_BY_KEY,
    LOST_CAUSE_WORDS,
    MOVE_REFUSED_ANSWER,
    NEITHER_END_WORDS,
    PANEL_DEFECT_KIND,
    PANEL_REGION,
    PANEL_WORDS,
    PIN_REFUSED_ANSWER,
    presentTooltipRows,
    PROC_SUB_WORD_BY_KEY,
    PROC_WORD_BY_KEY,
    PROFESSION_WORD_BY_KEY,
    REGION_WORDS,
    ROWS_BESIDE_THE_STATUSES,
    STATUS_WORD_BY_KEY,
    STORE_MADE_ROOM_ANSWER,
    STORE_REFUSED_ANSWER,
} from "#/src/ui/panel-words.ts";
import { OUTCOME_RESULT, type OutcomeResult } from "#/src/core/battle-event.ts";
import { getElementsAbsorbed } from "#/src/core/protocol-key.ts";
import { initBrowserClock } from "#/src/ports/browser-time.ts";
import { PANEL_WINDOWS, STORAGE_CHOICES, TYPE_STEPS } from "#/src/ui/panel-choice.ts";
import { PINNED_CASES, SIDE_RELATION, UNNAMED_END } from "#/src/ui/panel-content.ts";
import { PANEL_NOUN, SCREEN_ORDER, SIDE_CHOICES } from "#/src/ui/panel-screen.ts";
import { HELPER_ABSENCE, STANDING_TURN_STATE } from "#/src/ui/panel-helper.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { FROZEN_HELP_PHRASES } from "#/frozen/help-phrases.ts";
import { FROZEN_PROTOCOL_KEYS } from "#/frozen/protocol-keys.ts";

/**
 * How a kind of text closes, which tells a reader what it is: a sentence closes on a full stop, a
 * lead-in on the colon that opens what follows, a label, a name or a hint on no mark at all, and
 * a unit as its abbreviation is spelled, which is no punctuation.
 */
const ENDING = {
    fullStop: "fullStop",
    colon: "colon",
    bare: "bare",
    spelled: "spelled",
} as const;
type Ending = VocabularyWord<typeof ENDING>;

/** One text the panel draws, the vocabulary it came from, and the way its kind closes. */
interface Said {
    source: string;
    ending: Ending;
    text: string;
}

/** What a sentence or a lead-in may close on, and so what a label may not. */
const CLOSING_MARKS = ".:;,!?…";

/** What a block may run to: a row per status the client names, and the rows beside them. */
const TOOLTIP_ROWS_MAXIMUM = FROZEN_STATUS_BITS.bits.length + ROWS_BESIDE_THE_STATUSES;

/** Words this repository chose for itself. A reader is told what is missing, never our reason. */
const OUR_VOCABULARY = [
    "decoder",
    "payload",
    "roster",
    "unattributed",
    "half-named",
    "unaccounted",
    "suspect",
    "undrawn",
    "combatant",
    "protocol",
    // The same words as a Polish sentence would carry them, matched by stem so every case is.
    "dekoder",
    "protok",
    "ładun",
    "pakiet",
    "parser",
    "klucz gry",
];
/**
 * Keys the game chose. A reader is told what happened, never what it arrived under.
 *
 * ⚠️ **Seven of these were kept by hand against a table that grows.** `frozen/protocol-keys.ts` is
 * every key the client branches on, re-lifted by `deno task margonem:protocol-keys`, and a sentence naming one
 * of them would have gone unread unless somebody had thought to add it here. What is taken from
 * that table is every key **whose shape Polish does not have** — an underscore, a digit, a capital
 * — because these are matched as substrings and `blok` is a word a Polish sentence may say.
 */
const HAND_KEPT_KEYS = [
    "dmg",
    "tspell",
    "skillid",
    "healall_per",
    "legbon",
    "oth_dmg",
    "endbattle",
];
const MARGONEM_CLIENT_KEYS = getUnmistakableKeys();
/** What a count in these sentences is stated out of. Any figure past the counts below will do. */
const SAID_OUT_OF = 412;

/**
 * ⚠️ **Three tables hold sentences beside labels, so each key's ending is decided here**, and a key
 * the module adds fails `deno check` until somebody says which it is. A hint shown on hover — a
 * `title` — is a label: none of the panel's closes on a mark. A note under a figure, and what an
 * empty list says, are sentences.
 */
const PANEL_WORD_ENDINGS: Record<keyof typeof PANEL_WORDS, Ending> = {
    title: ENDING.bare,
    withoutActor: ENDING.bare,
    withoutTarget: ENDING.bare,
    unknown: ENDING.bare,
    unknownHowMany: ENDING.bare,
    nothingYet: ENDING.fullStop,
    noFightYet: ENDING.fullStop,
    fightUnread: ENDING.fullStop,
    keptUnread: ENDING.fullStop,
    keptUnreadNote: ENDING.fullStop,
    noSides: ENDING.bare,
    fights: ENDING.bare,
    backFromFights: ENDING.bare,
    options: ENDING.bare,
    backFromOptions: ENDING.bare,
    storage: ENDING.bare,
    typeSize: ENDING.bare,
    windowSize: ENDING.bare,
    version: ENDING.bare,
    resizeHint: ENDING.fullStop,
    sizeOwn: ENDING.bare,
    sizeDefault: ENDING.bare,
    sizeReset: ENDING.bare,
    ourSide: ENDING.bare,
    theirSide: ENDING.bare,
    withoutSide: ENDING.bare,
    wholeFight: ENDING.bare,
    openFights: ENDING.bare,
    openOptions: ENDING.bare,
    back: ENDING.bare,
    shelfEmpty: ENDING.fullStop,
    dealtTo: ENDING.bare,
    takenFrom: ENDING.bare,
    damageKind: ENDING.bare,
    healthSource: ENDING.bare,
    skills: ENDING.bare,
    withoutKind: ENDING.bare,
    eitherKind: ENDING.bare,
    restOfKinds: ENDING.bare,
    outsideRanking: ENDING.bare,
    outsideRow: ENDING.bare,
    outsideNote: ENDING.fullStop,
    restNote: ENDING.fullStop,
    share: ENDING.bare,
    shareOfFigure: ENDING.bare,
    collapse: ENDING.bare,
    expand: ENDING.bare,
    saveFight: ENDING.bare,
};
const CARD_WORD_ENDINGS: Record<keyof typeof CARD_WORDS, Ending> = {
    wholeFight: ENDING.bare,
    raw: ENDING.bare,
    blows: ENDING.bare,
    blowsWithoutSkill: ENDING.bare,
    skillUses: ENDING.bare,
    turns: ENDING.bare,
    turnsWithLost: ENDING.bare,
    prevented: ENDING.bare,
    blowsCritical: ENDING.bare,
    blowsCriticalOffhand: ENDING.bare,
    striking: ENDING.bare,
    struck: ENDING.bare,
    scope: ENDING.fullStop,
    insideSection: ENDING.fullStop,
    destroyed: ENDING.bare,
    legendary: ENDING.bare,
    legendaryHeld: ENDING.colon,
    legendaryReached: ENDING.bare,
    gesture: ENDING.bare,
    gestureBack: ENDING.bare,
    gestureBackAnywhere: ENDING.bare,
    cut: ENDING.fullStop,
};
const HELPER_WORD_ENDINGS: Record<keyof typeof HELPER_WORDS, Ending> = {
    title: ENDING.bare,
    collapse: ENDING.bare,
    expand: ENDING.bare,
    now: ENDING.bare,
    nothingHappens: ENDING.fullStop,
    provocation: ENDING.bare,
    castSeparator: ENDING.bare,
    turnsLeft: ENDING.bare,
    chargedSkill: ENDING.bare,
};

/**
 * Words English has and Polish does not, none of which a Polish sentence may carry. ⚠️ **Not
 * `a`, `i`, `do`, `no`, `by`, `on`, `to`, `we` or `was`**, each a Polish word as well, and not
 * `panel`, which the defects open on. Over `captures/` on 2026-10-06 the game sent none of these
 * but inside a key, in markup or in the redaction note, and no skill or map name carries one.
 */
const ENGLISH_WORDS = [
    "the",
    "and",
    "of",
    "is",
    "not",
    "with",
    "for",
    "from",
    "this",
    "that",
    "it",
    "are",
    "be",
    "or",
    "has",
    "have",
    "will",
    "can",
    "damage",
    "fight",
    "heal",
    "healing",
    "health",
    "turn",
    "turns",
    "unknown",
    "none",
    "total",
    "side",
    "player",
    "dealt",
    "taken",
    "given",
    "missing",
    "failed",
    "error",
    "warning",
    "attack",
    "enemy",
    "source",
    "window",
    "options",
    "back",
    "save",
    "pinned",
    "crit",
];

/**
 * Every table of words the module exports, walked for its values rather than named one by one.
 *
 * **Written as a record so each table carries its own name**, which is what the holder check at
 * the foot of this file holds the source reader to. A list of values knows none, and the reader
 * was then held by a count instead — a floor of forty against fifty-eight declarations, which a
 * reader finding only the tables without an underscore would have walked straight past.
 */
const TABLES = {
    CARD_WORDS,
    FIGHT_CARD_WORDS,
    DEFENCE_WORD_BY_KEY,
    ELEMENT_WORD_BY_KEY,
    HEALTH_LOSS_WORD_BY_KEY,
    HEALTH_SOURCE_WORD_BY_KEY,
    LEGENDARY_BONUS_WORD_BY_KEY,
    PROC_SUB_WORD_BY_KEY,
    PROC_WORD_BY_KEY,
    PROFESSION_WORD_BY_KEY,
    HELPER_WORDS,
    DETAILS_WORDS,
    LOST_CAUSE_WORDS,
    STATUS_WORD_BY_KEY,
};

/** Every member of each closed set, read off its vocabulary, so a fifth state is read too. */
const PANEL_NOUNS = Object.values(PANEL_NOUN);
const TURN_STATES = Object.values(STANDING_TURN_STATE);
const PANEL_OUTCOMES = Object.values(OUTCOME_RESULT);
const CHARGED_STATES = Object.values(CHARGED_SKILL_STATE);
const HELPER_ABSENCES = Object.values(HELPER_ABSENCE);

/** The calendar the shelf's dates are counted over, which is nobody's constant to share. */
const MONTH_FIRST = 1;
const MONTHS_IN_YEAR = 12;

/** A fighter with nothing standing on them, so a test says only what it is about. */
const NOTHING_CARRIED = {
    turnsTaken: 0,
    provokedBy: null,
    provokedCount: 0,
    statuses: [],
    holytouchHealsReceived: null,
    hasSpentLastheal: false,
    hasJoinedInProgress: false,
};

/**
 * ⚠️ **A hand-kept list of sentences falls behind the module it lists, and this one had.** Nine
 * of the twenty word tables in `src/ui/panel-words.ts` stood outside both checks above, measured
 * 2026-09-11 — about forty sentences, the card's whole vocabulary among them. So the module is
 * read for every declaration holding text, and each is held to putting one of its own words into
 * `getSentences`. What is registered below holds text no reader reads.
 */
const HOLDS_NO_WORD: Record<string, string> = {
    CLIENT_ID_BY_UNWORDED_KEY: "ids the running client answers to, spelled by it",
    THOUSAND_SEPARATOR: "the space a figure groups on, written as its escape",
    PANEL_DEFECT_KIND: "what the defects are called here, which the panel never says",
    PANEL_REGION: "what the regions are called here; their words are in `REGION_WORDS`",
    CAVEAT: "what the caveats are called here; the sentences are in `CAVEAT_NOTES`",
    UNANNOUNCED_CAVEATS: "which of those a closing row owes, which is a key and not a word",
    formatDefect: "the branch a region takes, and a branch is not a word",
    formatCardSubtitle: "the default for a card nobody is a side of",
    STATUS_CATEGORY: "the client's own filing for a status id, which is a category and not a word",
};

const QUOTES = "\"'`";
const HOLDER_OPENERS = ["export const ", "const ", "export function ", "function "];
const HOLDER_CLOSERS = ["type ", "export type ", "interface ", "export interface "];

/** Everything one fighter can be at once, so a test about order has every row to order. */
const CARRYING_EVERYTHING = {
    turnsTaken: 14,
    provokedBy: { name: "Gracz 2", turnsElapsed: 1, turnsStated: 3 },
    provokedCount: 10,
    statuses: [
        { bit: 3, percent: null },
        { bit: 5, percent: 14 },
        { bit: 6, percent: 20 },
    ],
    holytouchHealsReceived: 1,
    hasSpentLastheal: true,
    hasJoinedInProgress: false,
};

Deno.test("every word the panel says says something", () => {
    const sentences = getSentences();
    assert(sentences.length > 10, "the panel has words to say");
    for (const sentence of sentences) {
        assertStrictEquals(sentence.trim(), sentence, `${sentence} carries space it does not need`);
    }
});

function getSentences(): string[] {
    return getSaid().map((said) => said.text);
}

/**
 * Every text the panel draws, each with the vocabulary it came from and the way its kind closes.
 * The checks above read the texts and the ending check reads the kinds, so a word reaching one
 * reaches both.
 */
function getSaid(): Said[] {
    const saids: Said[] = [];
    const add = (source: string, ending: Ending, texts: readonly string[]) => {
        for (const text of texts) saids.push({ source, ending, text });
    };
    for (const [key, ending] of Object.entries(PANEL_WORD_ENDINGS)) {
        add(`PANEL_WORDS.${key}`, ending, [String(PANEL_WORDS[key as keyof typeof PANEL_WORDS])]);
    }
    for (const [key, ending] of Object.entries(CARD_WORD_ENDINGS)) {
        add(`CARD_WORDS.${key}`, ending, [String(CARD_WORDS[key as keyof typeof CARD_WORDS])]);
    }
    for (const [key, ending] of Object.entries(HELPER_WORD_ENDINGS)) {
        add(`HELPER_WORDS.${key}`, ending, [
            String(HELPER_WORDS[key as keyof typeof HELPER_WORDS]),
        ]);
    }
    for (const noun of Object.values(COUNTED_NOUN_WORDS)) {
        add("COUNTED_NOUN_WORDS", ENDING.bare, [noun.one, noun.few, noun.many]);
    }
    // What a half-named row says, for the same reason: the tables behind these are keyed and a
    // walk over `PANEL_WORDS` reaches none of them.
    for (const end of Object.values(UNNAMED_END)) {
        add("UNNAMED_END_NOTES", ENDING.fullStop, [
            getNoteForUnnamedEnd(end, PANEL_NOUN.damage),
            getNoteForUnnamedEnd(end, PANEL_NOUN.healing),
        ]);
    }
    for (const pinnedCase of PINNED_CASES) {
        add("PINNED_PLACING_NOTES", ENDING.fullStop, [getWordsForPinnedStanding(pinnedCase)]);
        add("PINNED_SCOPE_NOTES", ENDING.fullStop, [getWordsForPinnedScope(pinnedCase)]);
    }
    // The same rows one level down, and the row no kind was stated for: keyed tables again.
    for (const metric of SCREEN_ORDER) {
        const note = getNoteForOpenedUnnamedStanding(metric) ?? "";
        add("OPENED_UNNAMED_STANDING_NOTES", ENDING.fullStop, [note]);
    }
    for (const noun of PANEL_NOUNS) add("NO_KIND_NOTES", ENDING.fullStop, [getNoteForNoKind(noun)]);
    // The sentence each caveated figure owes, for the same reason: `CAVEAT_NOTES` is keyed by the
    // caveat and no walk over a table above reaches it.
    for (const caveat of CAVEATS) add("CAVEAT_NOTES", ENDING.fullStop, [getNoteForCaveat(caveat)]);
    add("NEITHER_END_WORDS.label", ENDING.bare, [NEITHER_END_WORDS.label]);
    add("NEITHER_END_WORDS.note", ENDING.fullStop, [NEITHER_END_WORDS.note]);
    // ⚠️ **What the panel says it could not do**, which `DEFECT_WORDS` carries and its own
    // docblock cites **L3** for. `PANEL_WORDS` does not hold them and a walk over it reached
    // none: measured 2026-09-11 by putting `oth_dmg` into one, which the checks below read past.
    // The region kind takes a region, so every one of those is asked as well.
    for (const kind of Object.values(PANEL_DEFECT_KIND)) {
        add("formatDefect", ENDING.fullStop, [formatDefect(kind, null, 1)]);
        for (const region of Object.values(PANEL_REGION)) {
            add("formatDefect", ENDING.fullStop, [formatDefect(kind, region, 2)]);
        }
    }
    add("suspicions", ENDING.fullStop, getSentencesFromSuspicions());
    add("DETAILS_NOTES", ENDING.fullStop, Object.values(DETAILS_NOTES));
    // ⚠️ **Every table the module keeps, and every word it hands out that a table does not.**
    // Measured 2026-09-18 by putting `oth_dmg` into the first worded value of every table in
    // `src/ui/panel-words.ts` and running this file: all but one lit, and the one that did not
    // is `CLIENT_ID_BY_UNWORDED_KEY`, which `HOLDS_NO_WORD` excuses by name. The two holding
    // sentences beside labels are walked key by key above.
    for (const [name, table] of Object.entries(TABLES)) {
        if (table === CARD_WORDS) continue;
        if (table === HELPER_WORDS) continue;
        const words = table instanceof Map ? [...table.values()] : Object.values(table);
        add(name, ENDING.bare, words.map((word) => String(word)));
    }
    for (const [statistic, held] of DESTROYED_WORD_BY_KEY) {
        add("DESTROYED_WORD_BY_KEY", ENDING.bare, [held.name]);
        add("DESTROYED_WORD_BY_KEY", ENDING.spelled, [held.unit, formatDestroyed(statistic, 12)]);
    }
    add("answers", ENDING.fullStop, [
        STORE_REFUSED_ANSWER,
        STORE_MADE_ROOM_ANSWER,
        EVERY_SLOT_PINNED_ANSWER,
        CHOICE_REFUSED_ANSWER,
        MOVE_REFUSED_ANSWER,
        PIN_REFUSED_ANSWER,
    ]);
    saids.push(...getSaidFromChoices());
    for (const region of Object.values(PANEL_REGION)) {
        add("formatUndrawn", ENDING.fullStop, [formatUndrawn(region)]);
    }
    // A word that says nothing where there is nothing to say is not a sentence: `held` is the
    // state with a turn to draw, and a shelf neither live nor ended has no word to stand under.
    return saids.filter((said) => said.text.length > 0);
}

/** Every sentence a suspicion is said in, the fight's and a row's both. */
function getSentencesFromSuspicions(): string[] {
    const sentences: string[] = [formatJoinedInProgressSuspicion()];
    for (const count of [1, 2, 5]) {
        const whom = formatNamesReachedByGap(["Gracz 1", "Gracz 2"], 2);
        sentences.push(formatLostMessageSuspicion(count, SAID_OUT_OF));
        sentences.push(formatUnknownKeySuspicion(count, SAID_OUT_OF, whom));
        sentences.push(formatNoParameterSuspicion(count, SAID_OUT_OF, whom));
        sentences.push(formatGrammarRefusedSuspicion(count, SAID_OUT_OF));
        sentences.push(formatUnplacedHealSuspicion(count, SAID_OUT_OF, whom));
        sentences.push(formatUnknownKeyRowSuspicion(count));
        sentences.push(formatNoParameterRowSuspicion(count));
        sentences.push(formatUnplacedHealRowSuspicion(count));
        // And the other shape of the same words: a gap reaching more rows than a sentence lists.
        sentences.push(
            formatUnknownKeySuspicion(count, SAID_OUT_OF, formatNamesReachedByGap([], 7)),
        );
    }
    return sentences;
}

/** Every word handed out per screen, side, noun, choice, state or ending. */
function getSaidFromChoices(): Said[] {
    const saids: Said[] = [];
    const add = (source: string, ending: Ending, texts: readonly string[]) => {
        for (const text of texts) saids.push({ source, ending, text });
    };
    for (const metric of SCREEN_ORDER) {
        add("NOTHING_WORDS", ENDING.fullStop, [getWordsForNothing(metric)]);
        add("UNANNOUNCED_WORDS", ENDING.bare, [getWordsForUnannounced(metric)]);
        add("DIRECTION_WORDS", ENDING.bare, [getDirectionWordsForMetric(metric)]);
        add("CARD_METRIC_WORDS", ENDING.bare, [getWordsForCardMetric(metric)]);
    }
    for (const noun of PANEL_NOUNS) add("NOUN_WORDS", ENDING.bare, [getWordsForNoun(noun)]);
    for (const choice of SIDE_CHOICES) add("SIDE_WORDS", ENDING.bare, [getWordsForSide(choice)]);
    for (const choice of STORAGE_CHOICES) {
        add("STORAGE_WORDS", ENDING.bare, [getWordsForStorage(choice)]);
        add("STORAGE_MEANING_WORDS", ENDING.fullStop, [getWordsForStorageMeaning(choice)]);
    }
    for (const step of TYPE_STEPS) add("TYPE_STEP_WORDS", ENDING.bare, [getWordsForTypeStep(step)]);
    for (const window of PANEL_WINDOWS) {
        add("WINDOW_WORDS", ENDING.bare, [getWordsForWindow(window)]);
    }
    for (const state of TURN_STATES) {
        add("TURN_STATE_WORDS", ENDING.fullStop, [getWordsForTurnState(state)]);
    }
    // What the window beside the panel says where it draws no fight: the panel's own sentences,
    // so they close as the panel's do.
    for (const absence of HELPER_ABSENCES) {
        add("HELPER_ABSENCE_WORDS", ENDING.fullStop, [getWordsForHelperAbsence(absence)]);
    }
    for (const outcome of PANEL_OUTCOMES) {
        add("OUTCOME_WORDS", ENDING.bare, [getWordsForOutcome(outcome)]);
        add("getWordsForShelfOutcome", ENDING.bare, [getWordsForShelfOutcome(outcome, false)]);
        add("OUTCOME_LETTERS", ENDING.bare, [getLetterForShelfOutcome(outcome)]);
    }
    add("getWordsForShelfOutcome", ENDING.bare, [getWordsForShelfOutcome(null, true)]);
    add("getWordsForPin", ENDING.bare, [getWordsForPin(true), getWordsForPin(false)]);
    // What is composed rather than held: a word spelled into a template is reached by no walk
    // over the tables above, and `tura` and `teraz` are both spelled that way.
    add("formatTurnOrdinal", ENDING.bare, [formatTurnOrdinal(3)]);
    add("formatShelfTime", ENDING.bare, [formatShelfTime(null, true)]);
    // Every month, because the twelve are spelled into the same template and a walk over the
    // tables reaches none of them either.
    for (let month = MONTH_FIRST; month <= MONTHS_IN_YEAR; month += 1) {
        const moment = { day: 1, month, hour: 0, minute: 0 };
        add("formatShelfTime", ENDING.bare, [formatShelfTime(moment, false)]);
    }
    add("formatSideCounts", ENDING.bare, [formatSideCounts([4, 4], 2)]);
    add("formatShelfSize", ENDING.bare, [formatShelfSize([4, 4])]);
    const subtitle = formatCardSubtitle("w", 120, SIDE_RELATION.reader);
    add("formatCardSubtitle", ENDING.bare, [String(subtitle)]);
    add("presentTooltipRows", ENDING.bare, getSentencesFromTooltip());
    // ⚠️ **Both ends of a charge, because one of them hid behind the card.** `przerwane` reached
    // no check at all and `wykonane` passed as a tail of `Tury wykonane`, which is the shape the
    // holder check below no longer accepts (`develop ADR 0109`).
    for (const state of CHARGED_STATES) {
        add("CHARGED_SKILL_WORDS", ENDING.bare, [getWordsForChargedSkill(state)]);
        add("formatChargedSkillSubtitle", ENDING.bare, [formatChargedSkillSubtitle("Cios", state)]);
    }
    return saids;
}

/**
 * ⚠️ **The rows the add-on writes into the game's own tooltip, which no table above reaches.**
 * `TOOLTIP_WORDS` is not exported and a walk over the exported tables read none of it; measured
 * 2026-09-22 by putting `oth_dmg` into each of its values and running this file, which lit
 * nothing. A reader meets these words outside the panel, so **L3** has more to hold here, not
 * less.
 *
 * **The client is stubbed rather than left null.** Asked nothing, a row falls back to the key as
 * the game wrote it — `develop ADR 0024`'s third rung — and a key is exactly what the check below
 * forbids, so a null here would flag the one thing this module is allowed to do.
 */
function getSentencesFromTooltip(): string[] {
    const said = (id: string): string => (id.length > 0 ? "Efekt" : "");
    const sentences: string[] = [];
    for (const bit of [3, 4]) {
        sentences.push(...presentTooltipRows(
            {
                ...NOTHING_CARRIED,
                turnsTaken: 14,
                provokedBy: { name: "Gracz 2", turnsElapsed: 1, turnsStated: 3 },
                provokedCount: 2,
                statuses: [{ bit, percent: 39 }],
                holytouchHealsReceived: 1,
                hasSpentLastheal: true,
            },
            said,
            FROZEN_STATUS_BITS.bits,
        ));
    }
    return sentences;
}

/**
 * The four words are written out here rather than read back, which is what the docblock above
 * asks of every sentence in this file — and until this test there was nothing at all holding
 * them. A word swapped for another outcome's passed the whole gate: the header test reads the
 * string out of the module that writes it, and the browser suite only ever runs a fight that was
 * won, so `REMIS` and `UCIECZKA` are in its list without ever being drawn.
 */
Deno.test("each way a fight can end has its own word, and no two share one", () => {
    const said: Record<OutcomeResult, string> = {
        won: "wygrana",
        lost: "przegrana",
        drawn: "remis",
        fled: "ucieczka",
    };
    for (const [outcome, word] of Object.entries(said)) {
        assertStrictEquals(
            getWordsForOutcome(outcome as OutcomeResult),
            word,
            `${outcome} is the word a reader reads for it`,
        );
    }
    const words = Object.values(said);
    assertStrictEquals(new Set(words).size, words.length, "and no ending borrows another's word");
});

/**
 * Written out for the reason the words are, and held to the words besides: a shelf row's letter
 * is the one thing on it a reader who cannot tell its ink apart has to go on (ADR 0046).
 */
Deno.test("each way a fight can end has its own letter, the first of its word", () => {
    const said: Record<OutcomeResult, string> = { won: "W", lost: "P", drawn: "R", fled: "U" };
    for (const [outcome, letter] of Object.entries(said)) {
        const ending = outcome as OutcomeResult;
        assertStrictEquals(getLetterForShelfOutcome(ending), letter, `${outcome} is drawn as it`);
        assertStrictEquals(
            getWordsForOutcome(ending).slice(0, 1).toUpperCase(),
            letter,
            `which is the word ${outcome} is said in, cut to its first letter`,
        );
    }
    const letters = Object.values(said);
    assertStrictEquals(new Set(letters).size, letters.length, "and no two endings share one");
});

/**
 * The rows the add-on puts outside its own root, so they are read here twice over: L3 holds them
 * like every other sentence, and this holds the things only they have to answer for.
 */
Deno.test("the block handed to the game says whose it is, and carries no markup", () => {
    const said = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            statuses: [{ bit: 6, percent: null }],
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    const title = said[0];
    assertExists(title, "a status carried composes a row");
    assertStrictEquals(
        title,
        "MargoMeter",
        "the name stands alone, over the rows and not inside one",
    );
    for (const row of said) {
        assertStrictEquals(
            row.includes("<"),
            false,
            "and no row opens markup in somebody else's string",
        );
        assertStrictEquals(row.includes("&"), false, "nor an entity in one");
    }
});

/**
 * ⚠️ **Only the first row carries the name.** The client's own `<br>` puts the rows under one
 * another inside one tooltip, so repeating it would say it once per row to the same reader.
 */
Deno.test("the add-on names itself once, however many rows it has", () => {
    const said = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            turnsTaken: 14,
            statuses: [{ bit: 6, percent: null }],
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(said.length, 3, "the name, a status and a count of turns");
    assertStrictEquals(said.filter((row) => row.includes("MargoMeter")).length, 1, "named once");
});

/**
 * ⚠️ **A figure stands only where `core/carried-figure.ts` said one may.** Null is the common
 * answer, and the row is then the status with whatever length may be said of it.
 */
Deno.test("a status with no figure to its name says no share beside it", () => {
    const bare = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            statuses: [{ bit: 6, percent: null }],
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(bare[1]?.includes("%"), false, "no figure where none may be said");
    const figured = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            statuses: [{ bit: 6, percent: 39 }],
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStringIncludes(figured[1] ?? "", "39%", "and the figure where one may");
});

/**
 * The turns a length has left, wherever the tooltip or Pomocnik draws one (ADR 0040), and the two
 * ends it refuses. A figure **below** nought and one past what is stated are both a subtraction
 * somebody got backwards — neither is a figure, so neither is drawn as one. Nought itself is
 * drawn: a shout holds somebody through the turn its length runs out on, and a charge lands on the
 * turn none is left.
 */
Deno.test("a length says the turns it has left, and refuses what is not inside it", () => {
    assertStrictEquals(formatTurnsLeft(4, 5), "1 tura", "one left, in its own form");
    assertStrictEquals(formatTurnsLeft(0, 5), "5 tur", "the whole of it, just begun");
    assertStrictEquals(formatTurnsLeft(1, 3), "2 tury", "two to four take the second form");
    assertStrictEquals(formatTurnsLeft(5, 5), "0 tur", "and none is drawn");
    assertStrictEquals(formatTurnsLeft(-1, 5), PANEL_WORDS.unknown, "below none is not");
    assertStrictEquals(formatTurnsLeft(6, 5), PANEL_WORDS.unknown, "nor more than there was");
    assertStrictEquals(formatTurnsLeft(1.5, 5), PANEL_WORDS.unknown, "nor half a turn");
});

/**
 * ⚠️ **No status row counts turns** (`develop ADR 0112`). The mask says a status stands and never
 * since when; a count off it read `38 tur` beside a five-turn poison, a length from the help sat at
 * a floor while hits the payload never announces renewed it, and one from a cast named a moment the
 * bit does not. What stands is said, with the figure a cast over the bearer comes to.
 */
Deno.test("a status says that it stands, and never for how long", () => {
    for (let bit = 0; bit < FROZEN_STATUS_BITS.bits.length; bit += 1) {
        for (const percent of [null, 20]) {
            const said = presentTooltipRows(
                { ...NOTHING_CARRIED, statuses: [{ bit, percent }] },
                null,
                FROZEN_STATUS_BITS.bits,
            );
            assertStrictEquals(said.length, 2, "the name, and the status under it");
            assertStrictEquals(
                said[1]?.includes("tur"),
                false,
                `bit ${bit} carries no count of turns`,
            );
            assertStrictEquals(said[1]?.includes("·"), false, "and nothing set apart beside it");
        }
    }
});

/**
 * **W5: zero is a boundary, and here it is the one that was wrong.** A bit lit on a turn the
 * bearer has not finished has stood for none of them, and `0 tur` in somebody else's tooltip
 * reads as none left. Where no cast dates it there is nothing true to put there, so the row says
 * the status and stops.
 */
Deno.test("a status nothing dates, just lit, says no length at all", () => {
    const said = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            statuses: [{ bit: 6, percent: null }],
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(said.length, 2, "the name, and the status still said under it");
    assertStrictEquals(said[1]?.includes("0"), false, "and no count of nought is said beside it");
});

/**
 * ⚠️ **A block is read down its left edge**, so a row that names a thing and then says something
 * about it is punctuated the same way in every row that does it, and the way the game punctuates
 * its own rows above ours, `Pancerz: 120` (ADR 0039). A row punctuated unlike its neighbours shows
 * only where the whole block stands together, so the test draws it whole.
 */
Deno.test("every row that names a thing and qualifies it is punctuated alike", () => {
    const said = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            provokedBy: { name: "Gracz 2", turnsElapsed: 1, turnsStated: 3 },
            statuses: [{ bit: 3, percent: null }],
            holytouchHealsReceived: 1,
            hasSpentLastheal: true,
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    const bare = FROZEN_STATUS_BITS.bits[3];
    const carrying = said.slice(1).filter((row) => row !== bare);
    assertStrictEquals(
        carrying.length,
        3,
        "the okrzyk and both legendary bonuses, and not the status that says only that it stands",
    );
    for (const row of carrying) {
        assertStringIncludes(row, ": ", `${row} stands its name apart from what it says`);
    }
});

/** The okrzyk from either end: what holds somebody, and how many somebody holds. */
Deno.test("a provocation is said at the end it is read from", () => {
    const held = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            provokedBy: { name: "Gracz 2", turnsElapsed: 1, turnsStated: 3 },
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(
        held[1],
        "Sprowokowany przez: Gracz 2 (2 tury)",
        "the held fighter is told who holds them, and how many of their turns it still has",
    );
    const left = (turnsElapsed: number) =>
        presentTooltipRows(
            {
                ...NOTHING_CARRIED,
                provokedBy: { name: "Gracz 2", turnsElapsed, turnsStated: 3 },
            },
            null,
            FROZEN_STATUS_BITS.bits,
        )[1];
    assertStrictEquals(
        left(3),
        "Sprowokowany przez: Gracz 2 (0 tur)",
        "the last turn it holds them",
    );
    assertStrictEquals(
        left(2),
        "Sprowokowany przez: Gracz 2 (1 tura)",
        "one is one, in its own form",
    );
    assertStrictEquals(left(0), "Sprowokowany przez: Gracz 2 (3 tury)", "and all of it, just cast");
    assertStrictEquals(
        left(4),
        `Sprowokowany przez: Gracz 2 (${PANEL_WORDS.unknown})`,
        "past what the table gives it",
    );
    assertStrictEquals(
        left(-1),
        `Sprowokowany przez: Gracz 2 (${PANEL_WORDS.unknown})`,
        "below none",
    );
    const shouting = (provokedCount: number) =>
        presentTooltipRows({ ...NOTHING_CARRIED, provokedCount }, null, FROZEN_STATUS_BITS.bits)[1];
    assertStrictEquals(
        shouting(10),
        "Prowokuje: 10 postaci",
        "the shouter is told how many, not whom",
    );
    assertStrictEquals(shouting(1), "Prowokuje: 1 postać", "one is one, in the noun's own form");
    assertStrictEquals(shouting(2), "Prowokuje: 2 postacie", "two to four take the second");
    assertStrictEquals(shouting(12), "Prowokuje: 12 postaci", "and a teen never does");
    assertStrictEquals(shouting(22), "Prowokuje: 22 postacie", "while twenty-two does");
    assertStrictEquals(shouting(0), undefined, "and holding nobody says nothing");
});

/**
 * ⚠️ **The provocation counts down in turns and Dotyk anioła counts up in heals**, in one tooltip
 * (`develop ADR 0113`): the turns carry their noun and the heals are a bare pair, as the game
 * writes its energy (ADR 0039) — so the row is asserted whole, at nought — a row lit and not yet
 * healed — and one under the bound.
 */
Deno.test("Dotyk anioła says the heals it has given, out of the three it gives", () => {
    const row = (healsGiven: number) =>
        presentTooltipRows(
            { ...NOTHING_CARRIED, holytouchHealsReceived: healsGiven },
            null,
            FROZEN_STATUS_BITS.bits,
        )[1];
    assertStrictEquals(row(0), "Dotyk anioła: 0/3", "lit, and nothing healed yet");
    assertStrictEquals(row(1), "Dotyk anioła: 1/3", "one heal is one");
    assertStrictEquals(row(2), "Dotyk anioła: 2/3", "and the last before it goes");
    assertStrictEquals(row(3), "Dotyk anioła: 3/3", "and all three, the turn it goes out on");
    assertStrictEquals(row(4), `Dotyk anioła: ${PANEL_WORDS.unknown}`, "past the three it gives");
    assertStrictEquals(row(-1), `Dotyk anioła: ${PANEL_WORDS.unknown}`, "below none");
});

/**
 * The client's word is the second rung of `develop ADR 0024` and the key the third: a word carrying
 * markup is refused as an empty or an overlong one is, and the status still stands, under its key.
 */
Deno.test("a label the client answers with markup is refused, and the key stands instead", () => {
    const rows = (said: string) =>
        presentTooltipRows(
            { ...NOTHING_CARRIED, statuses: [{ bit: 6, percent: null }] },
            (id: string) => id === "speed_up" ? said : null,
            FROZEN_STATUS_BITS.bits,
        );
    assertEquals(rows("<b>szybko</b>"), ["MargoMeter", "speed_up"], "a tag is not escaped");
    assertEquals(rows("szybko &amp; dalej"), ["MargoMeter", "speed_up"], "nor is an entity");
    assertEquals(rows("Przyspieszenie"), ["MargoMeter", "Przyspieszenie"], "a plain word is used");
});

/** The client walks the bits it registers and draws nothing past them (`docs/auras-standing.md`). */
Deno.test("a bit the client registers no status for is no row", () => {
    const past = FROZEN_STATUS_BITS.bits.length;
    assertEquals(
        presentTooltipRows(
            { ...NOTHING_CARRIED, statuses: [{ bit: past, percent: null }] },
            null,
            FROZEN_STATUS_BITS.bits,
        ),
        [],
        "nothing is said of it, not even that it is unknown",
    );
    assertEquals(
        presentTooltipRows(
            { ...NOTHING_CARRIED, statuses: [{ bit: past - 1, percent: null }] },
            null,
            FROZEN_STATUS_BITS.bits,
        ).length,
        2,
        "while the last bit it registers is a row",
    );
});

/** **W5: zero is a boundary.** Nothing carried composes no row, which is not an empty one. */
Deno.test("a fighter carrying nothing composes no row at all", () => {
    assertEquals(
        presentTooltipRows(NOTHING_CARRIED, null, FROZEN_STATUS_BITS.bits),
        [],
        "the game's tooltip is untouched",
    );
});

/**
 * **W5: the client's word for a status is taken between its two bounds**, and outside them the key
 * stands: an empty word says nothing, and one past the bound is external data gone wrong.
 */
Deno.test("a status takes the client's word from one character to the bound, and the key outside", () => {
    const sayStatus = (label: string) =>
        presentTooltipRows(
            { ...NOTHING_CARRIED, statuses: [{ bit: 6, percent: null }] },
            () => label,
            FROZEN_STATUS_BITS.bits,
        )[1];
    const key = FROZEN_STATUS_BITS.bits[6];
    const fitting = "x".repeat(CLIENT_LABEL_CHARACTERS_MAXIMUM);
    assertStrictEquals(sayStatus(fitting), fitting, "a word at the bound is the client's");
    assertStrictEquals(
        sayStatus(`${fitting}x`),
        key,
        "and one character past it is the key",
    );
    assertStrictEquals(sayStatus("x"), "x", "a word of one character is the client's");
    assertStrictEquals(sayStatus(""), key, "and an empty one is the key");
});

Deno.test("no sentence carries our vocabulary", () => {
    assertEquals(
        getVocabularyFaults(getSentences()),
        [],
        "the reader is told what cannot be known, never why we could not",
    );
});

function getVocabularyFaults(sentences: readonly string[]): string[] {
    const wrong: string[] = [];
    for (const sentence of sentences) {
        for (const word of OUR_VOCABULARY) {
            if (sentence.toLowerCase().includes(word)) wrong.push(`${sentence} says ${word}`);
        }
    }
    return wrong;
}

Deno.test("the vocabulary reader flags our word in Polish, and passes a sentence without it", () => {
    assertEquals(
        getVocabularyFaults(["Dekoder nie zna tego klucza."]),
        ["Dekoder nie zna tego klucza. says dekoder"],
        "a sentence naming our reader is flagged",
    );
    assertEquals(
        getVocabularyFaults(["Nie wiadomo, kto zadał ten cios."]),
        [],
        "and one saying what cannot be known passes",
    );
});

Deno.test("no sentence carries a key of the game's", () => {
    assert(
        MARGONEM_CLIENT_KEYS.length > HAND_KEPT_KEYS.length * 3,
        `the frozen table widens the seven kept by hand, and gave ${MARGONEM_CLIENT_KEYS.length}`,
    );
    const wrong: string[] = [];
    for (const sentence of getSentences()) {
        for (const key of MARGONEM_CLIENT_KEYS) {
            if (sentence.toLowerCase().includes(key)) wrong.push(`${sentence} says ${key}`);
        }
    }
    assertEquals(wrong, [], "a key is how a message was assembled, not what happened in a fight");
});

/**
 * ⚠️ **A full stop dropped from one sentence passed every check above**, and so did a sentence
 * left in English: neither is a word of ours or a key of the game's (found 2026-10-06). Each kind
 * closes one way, so a sentence closing unlike its kind is the one somebody got wrong.
 */
Deno.test("every text closes as the others of its kind do", () => {
    const saids = getSaid();
    for (const ending of Object.values(ENDING)) {
        assert(saids.some((said) => said.ending === ending), `some text closes as ${ending} does`);
    }
    assertEquals(getEndingFaults(saids), [], "a sentence closes on its mark, and a label on none");
});

function getEndingFaults(saids: readonly Said[]): string[] {
    const faults: string[] = [];
    for (const said of saids) {
        if (doesTextClose(said.text, said.ending)) continue;
        faults.push(`${said.source}: "${said.text}" does not close as ${said.ending} does`);
    }
    return faults;
}

function doesTextClose(text: string, ending: Ending): boolean {
    if (ending === ENDING.spelled) return true;
    if (ending === ENDING.fullStop) return text.endsWith(".");
    if (ending === ENDING.colon) return text.endsWith(":");
    return !CLOSING_MARKS.includes(text.slice(-1));
}

Deno.test("no text carries an English word", () => {
    const wrong: string[] = [];
    for (const sentence of getSentences()) {
        for (const word of getEnglishWords(sentence)) wrong.push(`${sentence} says ${word}`);
    }
    assertEquals(wrong, [], "the reader reads Polish, and a word left in English is lost on them");
});

/** The words of a text that are English, matched whole: `notatka` carries `not` and is none. */
function getEnglishWords(text: string): string[] {
    const words: string[] = [];
    let word = "";
    for (const character of `${text} `) {
        // A letter is what has two cases, which takes in every Polish one and no digit or mark.
        if (character.toLowerCase() !== character.toUpperCase()) {
            word += character.toLowerCase();
            continue;
        }
        if (ENGLISH_WORDS.includes(word)) words.push(word);
        word = "";
    }
    return words;
}

/**
 * The two readers above, each proved by a sample it must flag and a sample it must not. The real
 * vocabularies are the larger sample of the second kind, and the two cases above read them.
 */
Deno.test("the ending reader flags a text closed unlike its kind, and passes one closed alike", () => {
    const sample = (ending: Ending, text: string): Said => ({ source: "sample", ending, text });
    assertEquals(
        getEndingFaults([sample(ENDING.fullStop, "Nie było jeszcze walki")]),
        ['sample: "Nie było jeszcze walki" does not close as fullStop does'],
        "a sentence missing its full stop",
    );
    assertStrictEquals(
        getEndingFaults([sample(ENDING.bare, "Walki.")]).length,
        1,
        "a label closed as a sentence",
    );
    assertStrictEquals(
        getEndingFaults([sample(ENDING.bare, "Walki:")]).length,
        1,
        "or on any other mark",
    );
    assertStrictEquals(
        getEndingFaults([sample(ENDING.colon, "Przez całą walkę")]).length,
        1,
        "a lead-in missing its colon",
    );
    assertEquals(
        getEndingFaults([
            sample(ENDING.fullStop, "Nie było jeszcze walki."),
            sample(ENDING.bare, "Walki"),
            sample(ENDING.bare, "Sprowokowany przez: Gracz 2 (2 tury)"),
            sample(ENDING.colon, "Przez całą walkę:"),
            sample(ENDING.spelled, "12 p.p."),
        ]),
        [],
        "while each closed as its kind closes passes, a colon inside a label among them",
    );
});

Deno.test("the English reader flags an English word, and no Polish one spelled alike", () => {
    assertEquals(
        getEnglishWords("Panel nie narysował the listy."),
        ["the"],
        "a word English has",
    );
    assertEquals(
        getEnglishWords("Nie wiadomo, kto zadał damage — wiadomo tylko, kto je otrzymał."),
        ["damage"],
        "and one of the fight's own, closing on a mark",
    );
    assertEquals(
        getEnglishWords("To nie on, a my — no i do was, by panel stał, i we wtorek też."),
        [],
        "while a Polish word English also spells is Polish",
    );
    assertEquals(
        getEnglishWords("Notatka formy dla Andrzeja, Theodora i Isabeli."),
        [],
        "and an English word inside a Polish one is no word at all",
    );
});

Deno.test("every word the module holds reaches the checks above, or says why it does not", () => {
    const holders = getWordHolders(Deno.readTextFileSync("src/ui/panel-words.ts"));
    const said = getSentences().join("\n");
    const unread: string[] = [];
    for (const [name, texts] of holders) {
        if (texts.length === 0) continue;
        if (name in HOLDS_NO_WORD) continue;
        if (texts.every((text) => said.includes(text))) continue;
        unread.push(name);
    }
    // ⚠️ **The reader is held by name and not by a count.** A floor said the module holds more
    // than forty declarations of words, and it held fifty-eight — so a reader that had stopped
    // finding a third of them was still above it. Every table this file walks is a declaration
    // the reader must have found, and a reader that loses one is named for the one it lost.
    const missing = Object.keys(TABLES).filter((name) => !holders.has(name));
    assertEquals(missing, [], "a table this file walks is a declaration the source reader missed");
    assertEquals(unread, [], "a word neither check reads is a word neither check holds");
    // The other way round: a register that outlives what it excuses goes on excusing something.
    for (const name of Object.keys(HOLDS_NO_WORD)) {
        assert(holders.has(name), `${name} is excused above and the module no longer has it`);
    }
});

/** Every module-level declaration holding text, and the texts it holds. */
function getWordHolders(source: string): Map<string, string[]> {
    const textsByHolder = new Map<string, string[]>();
    let holder = "";
    for (const line of source.split("\n")) {
        if (HOLDER_CLOSERS.some((closer) => line.startsWith(closer))) holder = "";
        const opened = getHolderName(line);
        if (opened !== "") {
            holder = opened;
            if (!textsByHolder.has(holder)) textsByHolder.set(holder, []);
        }
        const held = textsByHolder.get(holder);
        if (held === undefined) continue;
        if (isCommentLine(line)) continue;
        for (const text of getLineTexts(line)) {
            if (isReadableText(text)) held.push(text);
        }
    }
    return textsByHolder;
}

/** The name a module-level declaration opens, or empty where the line opens none. */
function getHolderName(line: string): string {
    for (const opener of HOLDER_OPENERS) {
        if (!line.startsWith(opener)) continue;
        let name = "";
        for (const character of line.slice(opener.length)) {
            const isName = character === "_" || (character >= "0" && character <= "9") ||
                (character >= "a" && character <= "z") || (character >= "A" && character <= "Z");
            if (!isName) break;
            name += character;
        }
        return name;
    }
    return "";
}

/** Whether a line is comment, which the source walk below skips rather than reads for words. */
function isCommentLine(line: string): boolean {
    const trimmed = line.trimStart();
    return ["//", "/*", "*/", "*"].some((opener) => trimmed.startsWith(opener));
}

/**
 * Every text a line holds. A comment is found on the same walk as the quotes — `source-line.ts`.
 */
function getLineTexts(line: string): string[] {
    const texts: string[] = [];
    let quote = "";
    let held = "";
    let opened = 0;
    let index = 0;
    while (index < line.length) {
        const character = line.charAt(index);
        if (character === "\\") {
            index += 2;
            continue;
        }
        if (quote !== "") {
            if (character === quote) {
                if (!isKeyAt(line, opened, index + 1)) texts.push(held);
                held = "";
                quote = "";
            } else {
                held += character;
            }
            index += 1;
            continue;
        }
        if (character === "/") {
            if (line.charAt(index + 1) === "/") break;
        }
        if (QUOTES.includes(character)) {
            quote = character;
            opened = index;
        }
        index += 1;
    }
    return texts;
}

/**
 * ⚠️ **A quoted key is not a word, and two tables are nothing but quoted keys.**
 * `PROC_WORD_BY_KEY` is written `"+crit": "krytyk"`, so a walk over its lines finds the game's
 * own keys beside the panel's words — and a check asking that every text be read would ask the
 * panel to say `+of_woundpoison` to somebody.
 *
 * A key is told from a value by **both** ends of it: nothing but indentation before it, and a
 * colon after it. The colon alone is not enough, and the sample beside this reader is why —
 * `isHeld ? "tak" : "nie"` puts one after a branch that is a word somebody reads. `deno fmt`
 * writes one entry to a line here, which is what makes the opening end readable at all.
 */
function isKeyAt(line: string, open: number, close: number): boolean {
    if (line.slice(0, open).trim().length > 0) return false;
    for (let look = close; look < line.length; look += 1) {
        const character = line.charAt(look);
        if (character === ":") return true;
        if (character !== " ") return false;
    }
    return false;
}

/** A text somebody could read: two characters with a letter among them, and no hole in it. */
function isReadableText(text: string): boolean {
    if (text.length < 2) return false;
    if (text.includes("${")) return false;
    for (const character of text) {
        if (character >= "a" && character <= "z") return true;
        if (character >= "A" && character <= "Z") return true;
    }
    return false;
}

/**
 * The reader that tells a key from a value, proved by a sample it must skip **and** a sample it
 * must not — the second is the one that matters, because a reader skipping too much would drop
 * a word out of the check above without dropping its holder, and the holder would go on passing.
 */
Deno.test("a quoted key is skipped and the value beside it is not", () => {
    const line = `    "+of_woundpoison": "głęboka rana",`;
    const held = getLineTexts(line);
    assertEquals(held, ["głęboka rana"], "the value is read and the key it is filed under is not");
    assertEquals(getLineTexts(`    spent: "wykorzystany",`), ["wykorzystany"], "an unquoted key");
    assertEquals(getLineTexts(`const SEPARATOR = "·";`), ["·"], "a lone value is still read");
    assertStrictEquals(
        isReadableText("·"),
        false,
        "and the check beside this one is what drops it",
    );
    // ⚠️ **The colon has to be the next thing that is not a space.** A value standing before
    // one — a ternary, an object closing on the same line — is a word somebody reads.
    assertEquals(getLineTexts(`    at: isHeld ? "tak" : "nie",`), ["tak", "nie"], "both branches");
});

Deno.test("a count is spelled the three ways Polish spells one", () => {
    const noun = COUNTED_NOUN_WORDS.messages;
    assertStrictEquals(formatCountedNoun(1, noun), "1 wiadomość", "one takes the first form");
    assertStrictEquals(formatCountedNoun(2, noun), "2 wiadomości", "two takes the second");
    assertStrictEquals(formatCountedNoun(4, noun), "4 wiadomości", "and so does four");
    assertStrictEquals(formatCountedNoun(5, noun), "5 wiadomości", "five takes the third");
    assertStrictEquals(formatCountedNoun(0, noun), "0 wiadomości", "and so does nothing at all");
    const unknown = "Nie wiadomo, ile wiadomości";
    assertStrictEquals(
        formatCountedNoun(Number.NaN, noun),
        unknown,
        "no count is said as none known",
    );
    assertStrictEquals(formatCountedNoun(-1, noun), unknown, "and so is one below nothing");
});

Deno.test("the teens take the third form and the twenties do not", () => {
    const noun = COUNTED_NOUN_WORDS.fights;
    assertStrictEquals(formatCountedNoun(12, noun), "12 walk", "twelve is not two");
    assertStrictEquals(formatCountedNoun(14, noun), "14 walk", "nor is fourteen four");
    assertStrictEquals(formatCountedNoun(22, noun), "22 walki", "but twenty-two is");
    assertStrictEquals(formatCountedNoun(24, noun), "24 walki", "and so is twenty-four");
    assertStrictEquals(formatCountedNoun(25, noun), "25 walk", "while twenty-five is not");
    assertStrictEquals(
        formatCountedNoun(112, noun),
        "112 walk",
        "a hundred and twelve is a teen too",
    );
});

Deno.test("every noun states its three forms, and they are not one form thrice", () => {
    for (const [name, noun] of Object.entries(COUNTED_NOUN_WORDS)) {
        assert(noun.one.length > 0, `${name} states the first form`);
        assert(noun.few.length > 0, `${name} states the second`);
        assert(noun.many.length > 0, `${name} states the third`);
        assert(new Set([noun.one, noun.few, noun.many]).size > 1, `${name} spells one word thrice`);
    }
});

Deno.test("a card says a level from one up, and none that is no level at all", () => {
    const subtitle = (level: number | null) => formatCardSubtitle("w", level, SIDE_RELATION.nobody);
    const bare = subtitle(null);
    assertStrictEquals(subtitle(0), bare, "nought is no level");
    assertStrictEquals(subtitle(-1), bare, "nor is one below it");
    assertStrictEquals(subtitle(Number.NaN), bare, "nor one that is not a number");
    assertStrictEquals(subtitle(1.5), bare, "nor a part of one");
    assertStrictEquals(subtitle(1), `${bare} (1)`, "the first level is said");
});

Deno.test("a place is said with as much of it as was known, and nothing where none was", () => {
    assertStrictEquals(formatPlace("Mapa", 12, 34), "Mapa (12, 34)", "both, the map first");
    assertStrictEquals(formatPlace("Mapa", null, null), "Mapa", "the map alone stands alone");
    assertStrictEquals(formatPlace(null, 12, 34), "(12, 34)", "and so does the tile");
    // Half a tile is not a tile: a pair with one number missing states a place that is not one.
    assertStrictEquals(formatPlace("Mapa", 12, null), "Mapa", "half a tile is left unsaid");
    assertStrictEquals(formatPlace(null, null, 34), null, "and half a tile alone says nothing");
    assertStrictEquals(formatPlace(null, null, null), null, "nothing known is said as nothing");
    assertStrictEquals(formatPlace("Mapa", 0, 0), "Mapa (0, 0)", "the corner of a map is a tile");
    // Through the writer every whole number here goes through, and never interpolated raw.
    assertStrictEquals(
        formatPlace("Mapa", Number.NaN, 34),
        `Mapa (${PANEL_WORDS.unknown}, 34)`,
        "a tile that is no number is not spelled as one",
    );
    assertStrictEquals(formatPlace(null, 12.4, 34), "(12, 34)", "and a tile is a whole one");
});

Deno.test("a share is spelled in whole points, and a figure too small to round says so", () => {
    assertStrictEquals(
        formatShareRounded(0.516),
        "52%",
        "whole points, the way every row prints one",
    );
    assertStrictEquals(formatShareRounded(0), "0%", "zero happened and measured nothing");
    assertStrictEquals(
        formatShareRounded(1),
        "100%",
        "and the whole of a fight is the whole of it",
    );
    // The floor and the measurement stand apart: one says too small to print, the other says none.
    assertStrictEquals(formatShareRounded(0.0004), "<1%", "a share too small to print is not zero");
    // A share outside the whole must not stop the panel: it is held to the ends instead, and one
    // that is not a number at all says so — **E12**, develop ADR 0051.
    assertStrictEquals(
        formatShareRounded(1.5),
        "100%",
        "more than the whole is drawn as the whole",
    );
    assertStrictEquals(formatShareRounded(-1), "0%", "and below nothing is drawn as nothing");
    assertStrictEquals(
        formatShareRounded(Number.NaN),
        PANEL_WORDS.unknown,
        "while a share that is not a number is said as not known, which is not zero",
    );
});

/**
 * The figure every reader sees, and what it does with one that is not a figure. It must not stop
 * the panel; the word for *not known* is what the panel already has, and zero is not it —
 * `CONTEXT.md` keeps those apart. **E12**, develop ADR 0051.
 */
Deno.test("a figure that is not one is said as not known, and never as a number", () => {
    for (
        const nonFigure of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1e21]
    ) {
        assertStrictEquals(
            formatFigure(nonFigure),
            PANEL_WORDS.unknown,
            `${nonFigure} is not a figure`,
        );
    }
    assertStrictEquals(formatFigure(0), "0", "while zero happened, and is written as it was");
});

Deno.test("a count of things that is not a count says so, and still says what of", () => {
    assertStringIncludes(
        formatUses(Number.NaN),
        PANEL_WORDS.unknown,
        "a count that is not one is not drawn as a number",
    );
    assertStringIncludes(
        formatUses(-1),
        PANEL_WORDS.unknown,
        "and neither is one below nothing, which no announcement could come to",
    );
    assertStrictEquals(formatUses(3), "×3", "and one that is is drawn as it stands");
});

Deno.test("a figure is spaced the way the game spaces one, from three digits up", () => {
    assertStrictEquals(formatFigure(0), "0", "zero is one digit and stays one");
    assertStrictEquals(formatFigure(999), "999", "three digits are a group already");
    assertStrictEquals(formatFigure(1000), "1\u00a0000", "and the fourth is what opens a gap");
    assertStrictEquals(
        formatFigure(141710),
        "141\u00a0710",
        "the figure the panel was photographed on",
    );
    assertStrictEquals(
        formatFigure(1234567),
        "1\u00a0234\u00a0567",
        "two gaps, at every third digit",
    );
    assertStrictEquals(
        formatFigure(-1000),
        "-1\u00a0000",
        "a sign never joins the digits behind it",
    );
    assertStrictEquals(formatFigure(1000.4), "1\u00a0000", "a figure is drawn as a whole number");
    assertStrictEquals(
        formatFigure(Number.MAX_SAFE_INTEGER),
        "9\u00a0007\u00a0199\u00a0254\u00a0740\u00a0991",
        "the largest figure the panel draws takes every group the walk allows",
    );
});

/**
 * The gap is a space that does not break, which is the whole of why a figure stays on one line.
 * Both ways round: a figure that groups carries no plain space, and one that does not group carries
 * no gap at all — a separator that stopped grouping would pass the first half on its own.
 */
Deno.test("a figure never offers a place to break, and never spaces what it should not", () => {
    assert(!formatFigure(1000).includes(" "), "a figure that groups carries no plain space");
    assertStringIncludes(
        formatFigure(1000),
        "\u00a0",
        "and groups on the one that does not break",
    );
    assert(!formatFigure(999).includes(" "), "three digits are one group and stay one word");
    assert(!formatFigure(999).includes("\u00a0"), "with no gap opened inside them");
    assert(!formatFigure(0).includes("\u00a0"), "and zero is a digit, not a group of them");
});

Deno.test("a set of shares adds to the whole it is a share of", () => {
    // Rounded a row at a time these print 33%, 33% and 33%, which is a column that does not sum.
    const thirds = formatSharesApportioned([1, 1, 1], 3);
    assertStrictEquals(getPointsFromShares(thirds), 100, "the points left over are handed out");
    assertEquals(
        formatSharesApportioned([1, 0], 1),
        ["100%", "0%"],
        "a figure of nothing takes none",
    );
    assertEquals(
        formatSharesApportioned([1, 1], 0),
        ["0%", "0%"],
        "a whole of nothing states no share",
    );
    // A whole holding a figure the screen does not draw: the shares are right to add to less.
    assertStrictEquals(
        getPointsFromShares(formatSharesApportioned([1, 1], 4)),
        50,
        "half a whole is half",
    );
});

/** What the reader adds up, as the reader adds it up: the points, without the sign. */
function getPointsFromShares(texts: readonly string[]): number {
    let total = 0;
    for (const text of texts) {
        if (text === "<1%") continue;
        total += Number(text.slice(0, text.length - 1));
    }
    assert(Number.isFinite(total), "a column of shares adds to a number");
    return total;
}

Deno.test("two of a figure print one share, and the column still adds up", () => {
    // The three equal figures hold the largest discarded fraction and there are only two points
    // to hand out, so the group is passed over and two smaller remainders are paid instead. Row
    // by row the first two of the three would take a point each and print 6% beside 5%.
    const tie = formatSharesApportioned([1, 1, 1, 2, 13], 18);
    assertEquals(tie, ["5%", "5%", "5%", "12%", "73%"], "equal figures print equal shares");
    assertStrictEquals(getPointsFromShares(tie), 100, "and the column still comes to the whole");
    // A group that fits is paid whole: two points left, two members, both take one.
    assertEquals(formatSharesApportioned([1, 1, 4], 6), ["17%", "17%", "66%"], "a group that fits");
    // Three equal thirds: the group of three cannot be paid out of the one point left, so the
    // column adding up wins over the evenness and the earliest row takes it.
    const split = formatSharesApportioned([1, 1, 1], 3);
    assertStrictEquals(
        getPointsFromShares(split),
        100,
        "a tie is split where nothing else can pay",
    );
    assertEquals(split, ["34%", "33%", "33%"], "earliest row first, so nothing flickers");
});

Deno.test("a key health moved under is worded, and one nobody named travels as written", () => {
    assertStrictEquals(
        getWordsForHealthSource("heal"),
        "przywracanie życia",
        "the key most of it comes",
    );
    assertStrictEquals(
        getWordsForHealthSource("bandage"),
        "bandażowanie",
        "under, and the rarest of them",
    );
    // What the game sends and nobody here has named is shown as the game wrote it: a row that
    // vanished or read "nieznane" would hide a real figure behind our own ignorance.
    assertStrictEquals(
        getWordsForHealthSource("heal_of_2027"),
        "heal_of_2027",
        "a key nobody has named",
    );
    for (const [key, words] of HEALTH_SOURCE_WORD_BY_KEY) {
        assert(words.length > 0, `${key}: a key the table holds is worded`);
        assert(!words.includes("%"), `${key}: a hole in a sentence is not a word for a column`);
    }
});

Deno.test("a suspicion about what never arrived counts in all three Polish forms", () => {
    const lost = (count: number) => formatLostMessageSuspicion(count, count);
    assertStringIncludes(lost(1), "1 wiadomość", "one takes the first form");
    assertStringIncludes(lost(2), "2 wiadomości", "two takes the second");
    assertStringIncludes(lost(5), "5 wiadomości", "and five the third");
    // Nothing to warn about is nothing said. The empty sentence is dropped where it is drawn,
    // rather than stopping the draw it arrived in — **E12**, develop ADR 0051.
    assertStrictEquals(
        formatLostMessageSuspicion(0, SAID_OUT_OF),
        "",
        "nothing lost is nothing to say",
    );
});

/**
 * A count says whether a reader has to act on it only against what it is out of: two of twelve is
 * a fight nobody can trust, and two of four hundred is a number in the third decimal place.
 */
Deno.test("a suspicion states its count against what that count is out of", () => {
    assertStringIncludes(
        formatUnknownKeySuspicion(2, 412, ""),
        "2 z 412 wiadomości",
        "the count, then what it is out of",
    );
    // A denominator smaller than the count is a reading that disagrees with itself. The sentence
    // states the count alone rather than a fraction nobody can read (**E12**: it clamps in place).
    assertStringIncludes(
        formatUnknownKeySuspicion(2, 1, ""),
        "2 wiadomości",
        "and never a share bigger than one",
    );
    assert(
        !formatUnknownKeySuspicion(2, 1, "").includes(" z "),
        "which is said by leaving the denominator out, not by mending it",
    );
});

/**
 * ⚠️ **`z` and `dotyczy` govern the genitive, and a counted noun's own forms are not it.** Polish
 * takes a third form after two to four — `3 uleczenia` standing alone, `z 3 uleczeń` under `z` —
 * and the panel was writing the standing form in both places. The many form is the genitive
 * plural, and it is what every count past one takes there. `develop ADR 0070`.
 */
Deno.test("a count under a word governing the genitive takes the genitive", () => {
    assertStringIncludes(
        formatUnplacedHealSuspicion(1, 3, ""),
        "1 z 3 uleczeń",
        "never `3 uleczenia`, which is the form nothing governs",
    );
    assertStringIncludes(
        formatUnplacedHealSuspicion(2, 5, ""),
        "2 z 5 uleczeń",
        "and past four the two forms agree, which is what hid this",
    );
    // A denominator of one wants the genitive singular, which this vocabulary does not carry —
    // and says nothing the count has not, so the sentence states the count alone.
    assertStringIncludes(
        formatUnplacedHealSuspicion(1, 1, ""),
        "1 uleczenie bez podziału",
        "one out of one is one, said once",
    );
});

/**
 * A row's own sentence states its count bare, and that is not an oversight: what it would be
 * counted out of is the messages naming that person, which nothing counts. `develop ADR 0070`.
 */
Deno.test("a suspicion about one person states its count out of nothing", () => {
    for (const said of [formatUnknownKeyRowSuspicion(2), formatNoParameterRowSuspicion(2)]) {
        assertStringIncludes(said, "2 wiadomości bez odczytu", "the count, and straight to what");
        assert(!said.includes(`z ${SAID_OUT_OF}`), "and never out of the fight's own total");
    }
    assertStringIncludes(
        formatUnplacedHealRowSuspicion(2),
        "2 uleczenia bez podziału",
        "and the cast says the same, in its own noun",
    );
});

/**
 * Whom a gap reaches, where the mark on a row cannot be seen without pointing at it. Three names
 * is what fits; past that the sentence says how many, because a list that grew with the fight
 * would be a second ranking drawn in a paragraph.
 */
Deno.test("a suspicion names whom it reaches while they are few, counting them past that", () => {
    assertStrictEquals(formatNamesReachedByGap([], 0), "", "a gap naming nobody names nobody");
    assertStrictEquals(
        formatNamesReachedByGap(["Gracz 1", "Gracz 2"], 2),
        " (Gracz 1, Gracz 2)",
        "two are read faster as names than as a number",
    );
    assertStrictEquals(
        formatNamesReachedByGap(["Gracz 1", "Gracz 2", "Gracz 3"], 3),
        " (Gracz 1, Gracz 2, Gracz 3)",
        "and three is what still fits beside a count",
    );
    assertStringIncludes(
        formatNamesReachedByGap(["Gracz 1", "Gracz 2", "Gracz 3"], 4),
        "dotyczy 4 postaci",
        "the fourth turns the list into a count, and the names are dropped whole",
    );
    assertStrictEquals(
        formatNamesReachedByGap([], 7),
        " (dotyczy 7 postaci)",
        "rows the roster could not name are counted, never guessed at",
    );
    assertStrictEquals(
        formatNamesReachedByGap(["Gracz 1"], 2),
        " (dotyczy 2 postaci)",
        "and one left unnamed among few turns the names into a count, never into one name",
    );
    assertStrictEquals(
        formatNamesReachedByGap([], 1),
        " (dotyczy 1 postaci)",
        "and a gap reaching one nobody can name still says it reaches somebody",
    );
});

Deno.test("the reader knows a word the article prints from one it does not", () => {
    // The sample that must flag, so the reader is known to be looking, and the one that must not,
    // so it is known not to find too much. Both words are real: `blok` the frozen table counts,
    // `wchłonięcie` the word this repository drew until develop ADR 0077 and the article carries
    // not once.
    assertEquals(
        getWordsTheArticleDoesNotPrint(new Map([["blok", "blok"]])),
        [],
        "a word the frozen reading counted is one this reader passes",
    );
    assertEquals(
        getWordsTheArticleDoesNotPrint(new Map([["absorb", "wchłonięcie"]])),
        ['"wchłonięcie" was never asked about'],
        "and a word nothing counted is one it flags",
    );
});

/**
 * The two tables the published help words, re-earned against the frozen counts: the kinds of damage
 * (`develop ADR 0073`) and the defences (`develop ADR 0077`). The client has no case label for
 * either family's keys, so the article is the only source a name could come from and an invention
 * is indistinguishable from a reading.
 *
 * ⚠️ **A count proves the article carries the word, not that it carries it as this thing's name.**
 * That half is a person's reading, the way **V1**'s citation rule is — `globalne` occurred once
 * in the article while naming a chat setting, and a reader that stopped at the count would have
 * blessed it. The register's own header draws the same line: the line states an occurrence, the
 * prose states what it means.
 */
function getWordsTheArticleDoesNotPrint(worded: ReadonlyMap<string, string>): string[] {
    const counts: Record<string, number> = FROZEN_HELP_PHRASES.counts;
    const unprinted: string[] = [];
    for (const word of worded.values()) {
        const carried = counts[word];
        if (carried === undefined) {
            unprinted.push(`"${word}" was never asked about`);
            continue;
        }
        if (carried > 0) continue;
        unprinted.push(`"${word}" is printed nowhere`);
    }
    return unprinted;
}

Deno.test("every word the element column draws is one the game prints", () => {
    assert(ELEMENT_WORD_BY_KEY.size > 0, "the column words something");
    assertEquals(
        getWordsTheArticleDoesNotPrint(ELEMENT_WORD_BY_KEY),
        [],
        "a kind is drawn under the article's word for it, or under the game's own token",
    );
});

/**
 * The same for the defences, and for the same reason: the card draws these under `Zatrzymane` where
 * a player is reading the game's own vocabulary everywhere around them. `develop ADR 0077` extends
 * `develop ADR 0073`'s decision to this table; `docs/protocol-keys.md` carries the
 * measurement key by key, and `blok` is both the client's token and a word the article prints.
 */
Deno.test("every word a defence is drawn under is one the game prints", () => {
    assert(DEFENCE_WORD_BY_KEY.size > 0, "the card words something");
    assertEquals(
        getWordsTheArticleDoesNotPrint(DEFENCE_WORD_BY_KEY),
        [],
        "a defence is drawn under the article's word for it, and never an invented one",
    );
});

/**
 * ⚠️ **One pool, two tables, and they drifted for four releases.** `develop ADR 0077` moved the
 * defence line to the article's own `absorpcja` and `absorpcja magiczna`, and left
 * `DESTROYED_WORD_BY_KEY` saying `wchłanianie` — the same pool under two names in one panel, and
 * nothing red. The article check above cannot reach this table: the frozen reading was never asked
 * about `pancerz` or `odporność: ogień`, so a blanket count over it would flag the rows that are
 * right. What is mechanical is that the two tables agree about the pool they share (**N13**).
 */
Deno.test("what destroys absorption is named as the defence line names it", () => {
    assertStrictEquals(
        DESTROYED_WORD_BY_KEY.get("abdest_per")?.name,
        DEFENCE_WORD_BY_KEY.get("absorb"),
        "the pool a blow empties wears the name the pool itself wears",
    );
    assertStrictEquals(
        DESTROYED_WORD_BY_KEY.get("abmdest_per")?.name,
        DEFENCE_WORD_BY_KEY.get("absorbm"),
        "and the magical pool the same, so neither surface teaches a second word",
    );
});

Deno.test("a kind the help does not name is left out rather than invented", () => {
    assertStrictEquals(
        ELEMENT_WORD_BY_KEY.get("dmgg"),
        undefined,
        "the one kind no source names carries no word",
    );
    assertStrictEquals(
        formatDamageKind("dmgg"),
        "dmgg",
        "and reaches a reader as the game's token",
    );
});

/**
 * **N13**: the elements a pool takes from are spelled in `src/core/protocol-key.ts` as well as in
 * the column's words, and this holds the two to one vocabulary.
 */
Deno.test("every element a pool takes from is one the column has a word for", () => {
    for (const defence of ["absorb", "absorbm"]) {
        const elements = getElementsAbsorbed(defence);
        assert(elements.length > 0, `${defence} takes from some element`);
        for (const element of elements) {
            assertExists(ELEMENT_WORD_BY_KEY.get(element), `${defence}: ${element} is worded`);
        }
    }
});

Deno.test("a kind naming several elements owes the sentence, and one naming one does not", () => {
    assertStrictEquals(getCaveatForKind("dmgc|dmgl"), CAVEAT.undivided, "several elements");
    assertStrictEquals(getCaveatForKind("dmgc"), null, "one element");
    assertStrictEquals(getCaveatForKind("injure"), null, "a key health went out under");
});

Deno.test("a pool's part the blow does not place is said as one kind or another", () => {
    assertStrictEquals(
        formatDamageKind("dmgc|dmgl"),
        "zimno lub błyskawice",
        "two elements",
    );
    assertStrictEquals(
        formatDamageKind("dmgf|dmgc|dmgl"),
        "ogień, zimno lub błyskawice",
        "and three",
    );
    assertStrictEquals(
        formatDamageKind("dmgc|dmgg"),
        "zimno lub dmgg",
        "an element without a word reaches a reader as the game's token",
    );
    assertStrictEquals(
        formatDamageKind("absorb"),
        "absorb",
        "and a pool is no kind of damage at all",
    );
});

/**
 * The twelve are what makes a dated row readable, and a shelf of twenty spans months. Written out
 * here rather than read back off the table, which is what this file's docblock asks of every
 * sentence in it: reading them off `MONTH_WORDS` would hold the words to be whatever they are.
 */
Deno.test("every month a kept fight can fall in spells its own word", () => {
    const spelled: string[] = [];
    for (let month = MONTH_FIRST; month <= MONTHS_IN_YEAR; month += 1) {
        spelled.push(formatShelfTime({ day: 1, month, hour: 0, minute: 0 }, false));
    }
    assertEquals(
        spelled,
        [
            "01 sty 00:00",
            "01 lut 00:00",
            "01 mar 00:00",
            "01 kwi 00:00",
            "01 maj 00:00",
            "01 cze 00:00",
            "01 lip 00:00",
            "01 sie 00:00",
            "01 wrz 00:00",
            "01 paź 00:00",
            "01 lis 00:00",
            "01 gru 00:00",
        ],
        "each month its own three letters, so a dated column is one width all year",
    );
});

/**
 * Both sides of every edge, and zero is one of them: midnight on the first is a moment like any
 * other, and a row that dropped it would be a fight the shelf holds and cannot date.
 */
Deno.test("a moment on either edge of the calendar is still a moment", () => {
    assertStrictEquals(
        formatShelfTime({ day: 1, month: MONTH_FIRST, hour: 0, minute: 0 }, false),
        "01 sty 00:00",
        "the first minute of the year reads back, because zero is a reading",
    );
    assertStrictEquals(
        formatShelfTime({ day: 31, month: MONTHS_IN_YEAR, hour: 23, minute: 59 }, false),
        "31 gru 23:59",
        "and so does the last",
    );
});

/**
 * A month outside the twelve finds no word, and the row says nothing rather than printing the
 * number it could not name — the refusal `00:00` has always had, extended to the half in front.
 */
Deno.test("a day nobody can name leaves the row saying nothing", () => {
    const beforeTheYear = { day: 1, month: MONTH_FIRST - 1, hour: 21, minute: 5 };
    assertStrictEquals(formatShelfTime(beforeTheYear, false), "", "no month, so no date");
    const afterTheYear = { day: 1, month: MONTHS_IN_YEAR + 1, hour: 21, minute: 5 };
    assertStrictEquals(formatShelfTime(afterTheYear, false), "", "on both sides of the twelve");
    const noDay = { day: 0, month: 9, hour: 21, minute: 5 };
    assertStrictEquals(formatShelfTime(noDay, false), "", "and a day the calendar does not have");
    const pastTheMonth = { day: 32, month: 9, hour: 21, minute: 5 };
    assertStrictEquals(formatShelfTime(pastTheMonth, false), "", "on both sides of the day too");
    const beforeMidnight = { day: 13, month: 9, hour: -1, minute: 5 };
    assertStrictEquals(formatShelfTime(beforeMidnight, false), "", "an hour before the day began");
    const beforeTheHour = { day: 13, month: 9, hour: 21, minute: -1 };
    assertStrictEquals(formatShelfTime(beforeTheHour, false), "", "and a minute before the hour");
    const pastMidnight = { day: 13, month: 9, hour: 24, minute: 5 };
    assertStrictEquals(
        formatShelfTime(pastMidnight, false),
        "",
        "on both sides of the day's hours",
    );
    const pastTheHour = { day: 13, month: 9, hour: 21, minute: 60 };
    assertStrictEquals(formatShelfTime(pastTheHour, false), "", "and of the hour's minutes");
    const halfAnHour = { day: 13, month: 9, hour: 1.5, minute: 5 };
    assertStrictEquals(formatShelfTime(halfAnHour, false), "", "and an hour that is no whole one");
    const halfAMinute = { day: 13, month: 9, hour: 21, minute: 0.5 };
    assertStrictEquals(formatShelfTime(halfAMinute, false), "", "nor a minute");
    assertStrictEquals(formatShelfTime(null, false), "", "as does a moment that never read back");
});

/**
 * The clock refuses a moment past the calendar's edges and the row refuses it again, so every
 * moment the clock answers is one the row dates: the two pairs of edges are held level here.
 */
Deno.test("every moment the clock reads back is one the shelf can date", () => {
    const readAt = (day: number, monthFromZero: number, hour: number, minute: number) => {
        const PartsDate = class {
            static now(): number {
                return 0;
            }
            toISOString(): string {
                return "";
            }
            getDate(): number {
                return day;
            }
            getMonth(): number {
                return monthFromZero;
            }
            getHours(): number {
                return hour;
            }
            getMinutes(): number {
                return minute;
            }
        };
        return initBrowserClock(PartsDate).readMoment(0);
    };
    assertStrictEquals(formatShelfTime(readAt(1, 0, 0, 0), false), "01 sty 00:00", "the first");
    assertStrictEquals(formatShelfTime(readAt(31, 11, 23, 59), false), "31 gru 23:59", "the last");
    assertStrictEquals(readAt(32, 11, 23, 59), null, "and past the day the clock answers none");
    assertStrictEquals(readAt(31, 11, 24, 59), null, "nor past the hour");
    assertStrictEquals(readAt(31, 11, 23, 60), null, "nor past the minute");
});

/** The fight going on now is dated by nothing, because it is still happening. */
Deno.test("the live row says when it is without a date", () => {
    const dated = { day: 13, month: 9, hour: 21, minute: 5 };
    assertStrictEquals(formatShelfTime(dated, true), "teraz", "the live wording outranks the date");
    assertStrictEquals(formatShelfTime(null, true), "teraz", "and stands without a moment at all");
});

/**
 * ⚠️ **The turns are the one row counted from the fight's own start**, so a panel that walked in
 * late has a figure short by an amount nothing states (`docs/turns-taken.md`). The panel
 * says so over its own figures; this block has no room for that sentence, so the row goes rather
 * than standing unqualified — a **Suspect** is marked beside the figure it concerns, or it is not a
 * suspect but a wrong number (`CONTEXT.md`).
 */
Deno.test("a fight the panel walked into says nothing about turns taken", () => {
    const whole = presentTooltipRows(
        { ...NOTHING_CARRIED, turnsTaken: 14 },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(whole.length, 2, "seen whole, the count stands under the name");
    assertStringIncludes(whole[1] ?? "", "14", "and it is the count");
    const late = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            turnsTaken: 14,
            hasJoinedInProgress: true,
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertEquals(late, [], "walked into, there is nothing to say and no block at all");
});

/**
 * ⚠️ **Only that one row goes.** Everything else in the block says what stands **now**, which a
 * late start does not shorten — a status the mask states is as true for a reader who walked in as
 * for one who did not.
 */
Deno.test("walking in late costs the turns and nothing else", () => {
    const late = presentTooltipRows(
        {
            ...NOTHING_CARRIED,
            turnsTaken: 9,
            hasJoinedInProgress: true,
            statuses: [{ bit: 6, percent: 20 }],
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(late.length, 2, "the name and the status it still knows");
    assertStringIncludes(late[1] ?? "", "20%", "the figure stands, because now is now");
});

/**
 * ⚠️ **The order is fixed, whatever a fighter carries** (`develop ADR 0116`), so a row is found
 * where it was last time. Nothing else holds it: the rows are pushed by six calls in a row, and
 * swapping two of them reddens no other test. The statuses arrive in mask order, poison first, so
 * the slow and the haste standing above the poison is the order doing it and not the mask.
 */
Deno.test("the rows stand in the one order the maintainer set", () => {
    assertEquals(presentTooltipRows(CARRYING_EVERYTHING, null, FROZEN_STATUS_BITS.bits), [
        "MargoMeter",
        "Tury wykonane: 14",
        "Ostatni ratunek: wykorzystany",
        "Dotyk anioła: 1/3",
        "Prowokuje: 10 postaci",
        "Sprowokowany przez: Gracz 2 (2 tury)",
        "swow_down: 14%",
        "speed_up: 20%",
        "poisoned",
    ]);
});

/**
 * **W5: the bound is a boundary**, so the block at it is asserted beside the block past it. It
 * clamps rather than asserts, because a fighter with one thing more to say is not a reason to
 * stop drawing (**A11**) — and the name takes a row of the bound like any other, so what the
 * game is handed is never longer than the maximum however many rows were composed.
 */
Deno.test("a block past its stated maximum is cut to it, and one at it is drawn whole", () => {
    const many = (count: number) =>
        Array.from({ length: count }, (_, index) => ({ bit: index, percent: null }));
    const atTheBound = presentTooltipRows(
        {
            ...CARRYING_EVERYTHING,
            statuses: many(TOOLTIP_ROWS_MAXIMUM - 6),
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(atTheBound.length, TOOLTIP_ROWS_MAXIMUM, "every row it was allowed stands");
    const past = presentTooltipRows(
        {
            ...CARRYING_EVERYTHING,
            statuses: many(TOOLTIP_ROWS_MAXIMUM),
        },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(
        past.length,
        TOOLTIP_ROWS_MAXIMUM,
        "and one row more is cut to the same length",
    );
    assertStrictEquals(past[0], "MargoMeter", "the name is never what the cut takes");
});

/**
 * The defect block's words, from `develop:tests/ui/panel-defect.test.ts`: the keeper that tallies
 * them is not here, and what it draws for one kind is this.
 */
Deno.test("every defect kind says something of its own, as a sentence, tallied past one", () => {
    const said = Object.values(PANEL_DEFECT_KIND).map((kind) => formatDefect(kind, null, 1));
    assertStrictEquals(new Set(said).size, said.length, "no two kinds worded alike");
    for (const sentence of said) {
        assert(sentence.length > 1, "a defect that is drawn says something");
        assert(sentence.endsWith("."), "and says it as a sentence");
        assert(!sentence.includes("("), "and once is not a tally");
    }
    const region = formatDefect(PANEL_DEFECT_KIND.region, "list", 1);
    assertStringIncludes(region, REGION_WORDS.list, "a region names the part that is missing");
    const header = formatDefect(PANEL_DEFECT_KIND.region, "header", 1);
    assert(header !== region, "and two regions are two sentences");
    assertStringIncludes(formatDefect(PANEL_DEFECT_KIND.region, "list", 3), "3", "a tally counts");
});

/**
 * A probe for **W4**: the closing row of a damage section owes the third caveat, and the cases
 * above read the sentence without ever asking which noun owes it — so a table that owed it nowhere
 * went green.
 */
Deno.test("the closing row of a damage section owes a caveat, and a healing one owes none", () => {
    assertStrictEquals(
        getCaveatForUnannounced(PANEL_NOUN.damage),
        CAVEAT.unannounced,
        "damage closes against the blows, and what no blow names is caveated",
    );
    assertStrictEquals(
        getCaveatForUnannounced(PANEL_NOUN.healing),
        null,
        "healing closes against nothing at all",
    );
});

/**
 * A probe for **W4**: the bound above is derived from the two constants, so moving the rows beside
 * the statuses moved the bound with it and nothing went red. What holds the constant is the block
 * it bounds: a fighter carrying everything, under every status the client names, fits it exactly.
 */
Deno.test("a fighter carrying everything under every status fits the block exactly", () => {
    const statuses = FROZEN_STATUS_BITS.bits.map((_, bit) => ({ bit, percent: null }));
    const said = presentTooltipRows(
        { ...CARRYING_EVERYTHING, statuses },
        null,
        FROZEN_STATUS_BITS.bits,
    );
    assertStrictEquals(said.length, TOOLTIP_ROWS_MAXIMUM, "every row it has to say fits");
    const unclamped = presentTooltipRows(
        { ...CARRYING_EVERYTHING, statuses },
        null,
        [...FROZEN_STATUS_BITS.bits, "one_more"],
    );
    assertStrictEquals(unclamped.length, said.length, "and a wider bound finds no row it cut");
});

Deno.test("a whole number is written as it is, and anything else degrades, never throws", () => {
    assertStrictEquals(formatWholeUngrouped(0), "0", "nothing is a figure");
    assertStrictEquals(formatWholeUngrouped(1), "1", "and so is its neighbour");
    assertStrictEquals(formatWholeUngrouped(-161518), "-161518", "and one below nothing");
    assertStrictEquals(formatWholeUngrouped(1.5), "2", "a fraction rounds");
    assertStrictEquals(
        formatWholeUngrouped(Number.NaN),
        PANEL_WORDS.unknown,
        "what is no number is unknown",
    );
    assertStrictEquals(
        formatWholeUngrouped(Number.POSITIVE_INFINITY),
        PANEL_WORDS.unknown,
        "and so is no end",
    );
    assertStrictEquals(
        formatWholeUngrouped(2 ** 60),
        PANEL_WORDS.unknown,
        "and a number past what is held",
    );
});

Deno.test("a panel waiting for a game says what it cannot see", () => {
    assertStrictEquals(formatDefect(PANEL_DEFECT_KIND.engine, null, 1), "Nie widać walki w grze.");
    assertStrictEquals(
        formatDefect(PANEL_DEFECT_KIND.engine, null, 3),
        "Nie widać walki w grze (3×).",
    );
    assertStrictEquals(
        formatDefect(PANEL_DEFECT_KIND.engine, null, Number.POSITIVE_INFINITY),
        "Nie widać walki w grze.",
        "a tally that is no count is not drawn as one",
    );
});

Deno.test("a kept fight that will not read is placed by what the shelf knows of it", () => {
    const moment = { day: 13, month: 9, hour: 21, minute: 5 };
    const time = formatShelfTime(moment, false);
    assertStrictEquals(
        formatKeptUnread(moment, "Grota (34, 12)"),
        `${time} · Grota (34, 12)`,
        "both",
    );
    assertStrictEquals(
        formatKeptUnread(moment, null),
        time,
        "a place unstated is left out, not guessed",
    );
    assertStrictEquals(formatKeptUnread(null, "Grota"), "Grota", "and so is a moment unread");
    assertStrictEquals(formatKeptUnread(null, null), "", "which leaves nothing to say at all");
});

function getUnmistakableKeys(): string[] {
    const keys = new Set<string>(HAND_KEPT_KEYS);
    for (const stated of FROZEN_PROTOCOL_KEYS.keys) {
        const key = stated.replace("+", "").replace("-", "");
        if (key.length < 4) continue;
        const isShaped = key.includes("_") || key !== key.toLowerCase() ||
            [...key].some((character) => character >= "0" && character <= "9");
        if (!isShaped) continue;
        keys.add(key.toLowerCase());
    }
    return [...keys];
}
