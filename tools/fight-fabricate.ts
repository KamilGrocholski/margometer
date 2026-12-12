/**
 * A fight nobody fought: ten players against ten, which the corpus does not hold and cannot.
 *
 * ⚠️ **Not material, and never becomes it.** Every figure below was invented by the script in
 * this file, so nothing read off one of these says anything about the game. They go to
 * `fabricated/`, which git does not carry; an output path outside it is refused. The envelope and
 * combatant keys are the adapters' (N13); a message key is the decoder's, and
 * `tests/tools/fight-fabricate.test.ts` holds every one of them to it by reading the fight back.
 */

import { assert, assertExists, assertNotStrictEquals, assertStrictEquals } from "@std/assert";
import { normalize } from "@std/path";
import { encodeJson } from "#/libs/json-text.ts";
import { clampNumber } from "#/libs/number-range.ts";
import { formatInteger, parseInteger } from "#/libs/number-text.ts";
import * as errors from "#/libs/errors.ts";
import { isRecord } from "#/libs/unknown-value.ts";
import { isOneOf, type VocabularyWord } from "#/libs/vocabulary.ts";
import { FROZEN_STATUS_BITS } from "#/frozen/status-bits.ts";
import { COMBATANTS_MAXIMUM } from "#/src/core/combatant-roster.ts";
import {
    CHARGE_BROKEN_KEY,
    HASTE_AURA_KEY,
    HEALING_REDUCER_KEY,
    HOLYTOUCH_DECLARATION_KEY,
    HOLYTOUCH_HEAL_KEY,
    LASTHEAL_KEY,
    NAME_SEPARATOR,
    PREPARE_KEY,
    PROVOCATION_KEY,
    SKILL_ID_KEY,
    SLOW_ALL_KEY,
    STEP_KEY,
    TEXT_KEY,
    WOUND_ANNOUNCEMENT_KEY,
    WOUND_TICK_KEY,
} from "#/src/core/protocol-key.ts";
import {
    encodeProtocolMessage,
    type MessageParameter,
    type StatedEnd,
} from "#/src/core/fight-decoder.ts";
import { STATUS_BITS_MAXIMUM } from "#/src/core/carried-status.ts";
import { encodeHealthPercent } from "#/src/core/protocol-number.ts";
import {
    CHARGE_FIELDS,
    ENVELOPE_KEYS,
    HEALTH_FIELDS,
    WARRIOR_FIELDS,
} from "#/src/ports/payload-envelope.ts";
import { CALLS_MAXIMUM } from "#/src/ports/fight-capture.ts";
import {
    type CapturedCombatant,
    WARRIOR_SNAPSHOT_FIELDS,
} from "#/src/ports/margonem-engine-warriors.ts";
import { FILE_FIELD } from "#/src/runtime/fight-file.ts";
import { INTAKE_KEYS, RECORDING_SUFFIX } from "./recorded-material.ts";
import { readDevelopmentVersion } from "./build-userscript.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import { WITNESS_KEYS } from "./fight-turns-taken.ts";
import {
    type CommandLine,
    CommandLineError,
    FLAG_VALUE,
    getCommandFlagValue,
    hasCommandFlag,
    readCommandLine,
    refuseCommandLine,
} from "./command-line.ts";

/** A fabricated fight refused: a shape past a bound somebody else owns, or a path out of its place. */
export class FabricatedFightError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("FabricatedFight", reason, options);
    }
}

/**
 * How the script ends the fight: a winner named, the reader's side wherever anybody on it still
 * stands, or an escape breaking it off. The corpus carries none of the second, so the second is the
 * only way the panel's `ucieczka` can be looked at at all.
 */
export const FABRICATION_ENDING = { settled: "settled", fled: "fled" } as const;
export type FabricationEnding = VocabularyWord<typeof FABRICATION_ENDING>;

/**
 * How large a fight is, and at what level. `scale` is derived rather than asked for: every figure
 * of health the script invents is multiplied by it, so a duel at level 5 takes as many blows to
 * settle as a ten-a-side at 300 rather than ending on the first one.
 */
export interface FabricationShape {
    perSide: number;
    rounds: number;
    level: number;
    scale: number;
    ending: FabricationEnding;
    doesCloseOnShouts: boolean;
}

/** One of the cast, and where the script has left them. */
export interface FabricatedCombatant {
    id: number;
    name: string;
    side: number;
    profession: string;
    level: number;
    healthMaximum: number;
    health: number;
    statusMask: number;
    statusClearsAtRound: number;
}

/** One engine call: the payload the game would have delivered, and what rode with it. */
export interface FabricatedCall {
    index: number;
    payload: Record<string, unknown>;
    messages: string[];
    combatantsBefore: CapturedCombatant[];
    combatantsAfter: CapturedCombatant[];
}

export interface FabricatedFight {
    shape: FabricationShape;
    combatants: FabricatedCombatant[];
    calls: FabricatedCall[];
    /**
     * How many of the scripted acts a fight this long reached. A short fight walks the head of the
     * list and never sees the tail, and a reader who takes one for full coverage of
     * `docs/protocol-keys.md` reaches a wrong conclusion.
     */
    actsReached: number;
}

/** The fight as it stands while the script runs it. */
interface FabricationState {
    shape: FabricationShape;
    combatants: FabricatedCombatant[];
    calls: FabricatedCall[];
    messagesWritten: number;
    round: number;
    /**
     * The payload whose statement of the turn is not yet written, and the ordinal it will carry.
     * ⚠️ **The game states a turn one payload before the messages of it arrive** — a boundary is
     * graded from the *previous* payload's queue (`tools/fight-turns-taken.ts`), so a payload naming its
     * own actor would place every turn on the combatant who took the one before.
     */
    awaiting: Record<string, unknown> | null;
    statementOrdinal: number;
}

/** One combatant's turn: who acts, on whom, beside whom, and who else shares the side. */
interface FabricatedTurn {
    shape: FabricationShape;
    actor: FabricatedCombatant;
    target: FabricatedCombatant;
    ally: FabricatedCombatant;
    /** Everyone still standing on the actor's side, for the acts that reach a whole one. */
    side: FabricatedCombatant[];
    /** Everyone still standing against them, for the one act that names whom it holds. */
    opposing: FabricatedCombatant[];
    round: number;
    ordinal: number;
}

/**
 * What one act adds to a turn: the messages it states, into the list it is handed, and what they
 * move on the turn's combatants. `doesOpenTurn` is stated rather than read back: an act carrying
 * only a declaration is not a turn to `src/core/fight-statistics.ts`, so the script adds a `step`
 * beside it and the game's own numbering agrees with what the panel counts.
 */
interface FabricatedAct {
    name: string;
    doesOpenTurn: boolean;
    add: (turn: FabricatedTurn, messages: string[]) => void;
}

interface FabricatedSkill {
    id: number;
    name: string;
}

interface FabricatedElement {
    raw: string;
    applied: string;
    member: string;
}

/** A status the client registers, by its own name, which is what keeps its bit off a literal. */
type FrozenStatus = (typeof FROZEN_STATUS_BITS.bits)[number];

const FABRICATION_ENDINGS: readonly FabricationEnding[] = Object.values(FABRICATION_ENDING);
export const FABRICATED_DIRECTORY = "fabricated";
export const FABRICATED_WORLD = "fabricated";
/**
 * The envelope's own marks, beside `FILE_FIELD`. Three of them at three ranges — the path, these
 * fields and the stated world — because a reader who takes one of these for a recording reaches a
 * wrong conclusion and nothing in the file argues back.
 */
export const FABRICATION_FIELDS = {
    isFabricated: "isFabricated",
    fabricatedBy: "fabricatedBy",
    fabricationScript: "fabricationScript",
    fabricatedShape: "fabricatedShape",
} as const;
/**
 * The client's keys the script writes that no exported map of this tree spells; one that does is
 * written through it (`INTAKE_KEYS`). The replay in `tests/tools/fight-fabricate.test.ts` holds
 * the ones a reader takes to their reader.
 */
const CLIENT_FIELDS = {
    battleground: "battleground",
    skillsDisabled: "skills_disabled",
    skillsComboMaximum: "skills_combo_max",
    poolTime: "poolTime",
    poolTotal: "total",
    poolMinimum: "minimum",
    poolPenalty: "penalty",
    poolLeft: "left",
    moveOpening: "start_move",
    move: "move",
    originalId: WARRIOR_SNAPSHOT_FIELDS.originalId,
    otherLevel: "oplvl",
    gender: "gender",
    gridRow: "y",
    icon: "icon",
    mana: WARRIOR_SNAPSHOT_FIELDS.mana,
    energy: WARRIOR_SNAPSHOT_FIELDS.energy,
    armour: WARRIOR_SNAPSHOT_FIELDS.armour,
    resistanceFire: "resfire",
    resistanceFrost: "resfrost",
    resistanceLight: "reslight",
    act: "act",
    focus: "focus",
    combo: "combo",
    cooldowns: "cooldowns",
    figureNow: "cur",
    figureBonus: "bonus",
    healthPercent: "hpp",
} as const;
/** There is one script; the shape is what a run varies about it. */
const FABRICATION_SCRIPT = "ten-a-side";
const TOOL_NAME = "tools/fight-fabricate.ts";
/** Fixed, so two runs of the same shape write the same bytes. */
const FABRICATED_AT = "2026-01-01T00:00:00.000Z";
/** Version 3's envelope: no `report`, because no add-on tallied a fight nobody fought. */
const FILE_FORMAT_VERSION = 3;
const INDENT_SPACES = 2;
const FABRICATE_FLAG = {
    out: "out",
    perSide: "per-side",
    rounds: "rounds",
    level: "level",
    ending: "ending",
    closingShouts: "closing-shouts",
} as const;
/**
 * One turn a side, which is what it takes for both shouts to be standing at the last call.
 * Exported because the guard counts the same two turns, and two spellings of it would drift.
 */
export const CLOSING_SHOUTS = 2;
const CLOSING_SHOUTS_SUFFIX = "shouts";
/** The key an escape arrives on; `docs/protocol-keys.md` says what it means and how we know. */
const FLED_KEY = "flee";
const OUTPUT_DEFAULT = `${FABRICATED_DIRECTORY}/10v10-long.json`;
const PATH_SEPARATOR = "/";

const READER_SIDE = 1;
const OPPOSING_SIDE = 2;
/** Both of them, where a walk has to reach each in turn. Read, never written (**S9**). */
const SIDES: readonly number[] = [READER_SIDE, OPPOSING_SIDE];
/** Half of what a roster holds, so the two sides fill it. */
const PER_SIDE_MAXIMUM = COMBATANTS_MAXIMUM / 2;
const PER_SIDE_DEFAULT = PER_SIDE_MAXIMUM;
const ROUNDS_DEFAULT = 26;
const LEVEL_DEFAULT = 92;
/** Past what the script's figures were composed for, so a level asked for carries a bound. */
const LEVEL_MAXIMUM = 500;
const READER_SIDE_ID_FIRST = 500001;
const OPPOSING_SIDE_ID_FIRST = 600001;
/**
 * The six letters the recordings state (`src/ui/panel-palette.ts`), spread over ten places so every
 * profession stands on both sides.
 */
const PROFESSIONS = ["w", "m", "p", "t", "h", "b", "w", "t", "m", "p"];
/** Invented, like every figure here: the client draws its cast on a grid, and this is a row. */
const GRID_PLACES = 10;
/** The queue the client draws is ten deep whatever the sides came to. */
const TURN_QUEUE_WIDTH = 10;
const LEVEL_STEP = 3;
/** With `HEALTH_BASE`, the pool the first of a side stands on at a level: invented, as all here. */
const HEALTH_PER_LEVEL = 130;
const HEALTH_BASE = 440;
const HEALTH_STEP = 830;
const WHOLE_PERCENT = 100;
const MANA_STATED = 240;
const ENERGY_STATED = 118;
const ARMOUR_BASE = 250;

const FIGURE_RAW_BASE = 940;
/** A blow grows with the round, so the last rounds of a long fight are the ones that kill. */
const FIGURE_PER_ROUND = 46;
const FIGURE_PER_PLACE = 17;
const FIGURE_PLACES = 11;
const SMALL_PLACES = 7;
const REDUCTION_BASE = 120;
const REDUCTION_PER_PLACE = 13;
const ARMOUR_DAMAGE = 5;
/** The armour `+critpierce` states destroyed, apart from what the blow's own key states. */
const ARMOUR_DAMAGE_PIERCED = 2;
/** A percentage rather than health: the share a wound was weakened by. */
const WOUND_WEAKENED_PERCENT = 50;
/** What a choice of opponent or ally moves by from one round to the next — see `lookupOpponent`. */
const CHOICE_PER_ROUND = 3;
/** How long a status the script put on somebody stands before the round clears it. */
const STATUS_ROUNDS = 4;

/** The elements a blow is thrown in, as the pair of keys each is stated on. */
const ELEMENTS: readonly FabricatedElement[] = [
    { raw: "+dmg", applied: "-dmg", member: "" },
    { raw: "+dmgd", applied: "-dmgd", member: "d" },
    { raw: "+dmgf", applied: "-dmgf", member: "f" },
    { raw: "+dmgc", applied: "-dmgc", member: "c" },
    { raw: "+dmgl", applied: "-dmgl", member: "l" },
    { raw: "+dmgo", applied: "-dmgo", member: "o" },
];

/**
 * The one skill the script shouts with. Only the ids `frozen/aura-turns.ts` lists under `shouts`
 * are dated as shouts, so a shout announced under any other id reaches no row of the panel at all
 * and the act would draw nothing.
 */
const SHOUT_SKILL: FabricatedSkill = { id: 25, name: "Znak wichru" };
/**
 * Skills a cast is announced under. The ids are ones the frozen tables date: every one but the last
 * stands in `frozen/aura-turns.ts`, and the last only in `frozen/skill-durations.ts`, dated but
 * reaching no side.
 */
const AURA_SKILLS: readonly FabricatedSkill[] = [
    SHOUT_SKILL,
    { id: 219, name: "Jadowita mgła" },
    { id: 285, name: "Pieczęć wytrwania" },
    { id: 206, name: "Okrzyk zbiórki" },
    { id: 291, name: "Tarcza przymierza" },
];
const PLAIN_SKILLS: readonly FabricatedSkill[] = [
    { id: 411, name: "Cios rozpędowy" },
    { id: 412, name: "Salwa igieł" },
    { id: 413, name: "Modlitwa opatrunku" },
];
const BARD_SONG = "Pieśń o dwóch rzekach";
const CHARGED_SKILL = "Nawałnica lodu";

const OUTCOME_WINNER_KEY = "winner";
const OUTCOME_LOSER_KEY = "loser";
const TURN_LOST_SEPARATOR = " - ";
/** Our own words, in the shape the decoder reads: a name, the separator, and no full stop. */
const TURN_LOST_TAIL = "tura minęła bez ruchu";
const LOOT_SENTENCE = "Skrzynia stanęła otworem.";

/**
 * Named apart from the list below, because a fight closing on shouts reaches for this one act by
 * itself and two spellings of it would drift.
 */
const SHOUT_ACT: FabricatedAct = { name: "a shout", doesOpenTurn: true, add: addShout };

/**
 * The script. One entry is one turn, and the fight walks this list round after round, so a key
 * stated here is stated many times over a fight rather than once where nobody would see it. A
 * fight shorter than this list reaches its head only — which is what `actsReached` reports.
 */
const ACTS: readonly FabricatedAct[] = [
    { name: "a plain blow", doesOpenTurn: true, add: addPlainBlow },
    { name: "a critical blow", doesOpenTurn: true, add: addCriticalBlow },
    { name: "an off-hand critical", doesOpenTurn: true, add: addOffhandBlow },
    { name: "a piercing blow", doesOpenTurn: true, add: addPiercingBlow },
    { name: "a critical pierce", doesOpenTurn: true, add: addCriticalPierce },
    { name: "a blow against absorption", doesOpenTurn: true, add: addAbsorbedBlow },
    { name: "a blow breaking armour", doesOpenTurn: true, add: addArmourBreakingBlow },
    { name: "a third attack", doesOpenTurn: true, add: addThirdAttack },
    { name: "a stunning blow", doesOpenTurn: true, add: addStunningBlow },
    { name: "a cursed blow", doesOpenTurn: true, add: addCursedBlow },
    { name: "a blow evaded", doesOpenTurn: true, add: addEvadedBlow },
    { name: "a wounding blow", doesOpenTurn: true, add: addWoundingBlow },
    { name: "a wound weakened", doesOpenTurn: true, add: addWeakenedWound },
    { name: "a wound off the other hand", doesOpenTurn: true, add: addAuxiliaryWound },
    { name: "a wound ticking", doesOpenTurn: false, add: addWoundTick },
    { name: "poison and fire ticking", doesOpenTurn: false, add: addPoisonTick },
    { name: "light and anguish ticking", doesOpenTurn: false, add: addLightTick },
    { name: "healing oneself", doesOpenTurn: false, add: addHealSelf },
    { name: "healing an ally", doesOpenTurn: true, add: addHealAlly },
    { name: "a holy touch", doesOpenTurn: false, add: addHolyTouch },
    { name: "a bandage", doesOpenTurn: false, add: addBandage },
    { name: "healing stated by name", doesOpenTurn: true, add: addLastHeal },
    { name: "damage stated by name", doesOpenTurn: true, add: addNamedDamage },
    { name: "a blow from nobody", doesOpenTurn: false, add: addBlowFromNobody },
    { name: "a blow at nobody", doesOpenTurn: true, add: addBlowAtNobody },
    { name: "health lost between nobody", doesOpenTurn: false, add: addLossToNobody },
    { name: "health coming back to nobody", doesOpenTurn: false, add: addHealToNobody },
    { name: "healing a whole side", doesOpenTurn: true, add: addSideHeal },
    { name: "an aura cast", doesOpenTurn: true, add: addAuraCast },
    SHOUT_ACT,
    { name: "a cast on the allies", doesOpenTurn: true, add: addAlliesCast },
    { name: "a cast on the enemies", doesOpenTurn: true, add: addEnemiesCast },
    { name: "a stance", doesOpenTurn: false, add: addStance },
    { name: "resources declared", doesOpenTurn: false, add: addResources },
    { name: "statuses standing", doesOpenTurn: false, add: addStandingStatuses },
    { name: "legendary bonuses standing", doesOpenTurn: false, add: addLegendaryBonuses },
    { name: "a bard's song", doesOpenTurn: true, add: addBardSong },
    { name: "a step", doesOpenTurn: true, add: addStep },
    { name: "a skill made ready", doesOpenTurn: true, add: addPrepare },
    { name: "a turn spent on nothing", doesOpenTurn: true, add: addTurnLost },
    { name: "the log saying something else", doesOpenTurn: false, add: addLoot },
];

export const COMMAND_LINE = {
    task: "fight:fabricate",
    summary: "A fight nobody fought, written under fabricated/ for the preview: never material.",
    commands: [],
    flags: [
        {
            name: FABRICATE_FLAG.out,
            value: FLAG_VALUE.one,
            valueName: "path",
            choices: null,
            summary: "where it is written, under fabricated/; a shape past the default needs one",
        },
        {
            name: FABRICATE_FLAG.perSide,
            value: FLAG_VALUE.one,
            valueName: "count",
            choices: null,
            summary: "combatants a side, 1 to 10; 10 by default",
        },
        {
            name: FABRICATE_FLAG.rounds,
            value: FLAG_VALUE.one,
            valueName: "count",
            choices: null,
            summary: "rounds fought; 26 by default",
        },
        {
            name: FABRICATE_FLAG.level,
            value: FLAG_VALUE.one,
            valueName: "level",
            choices: null,
            summary: "the lowest level among them; 92 by default",
        },
        {
            name: FABRICATE_FLAG.ending,
            value: FLAG_VALUE.one,
            valueName: "ending",
            choices: FABRICATION_ENDINGS,
            summary: "how it ends; settled by default",
        },
        {
            name: FABRICATE_FLAG.closingShouts,
            value: FLAG_VALUE.none,
            valueName: null,
            choices: null,
            summary: "both sides end standing under a shout",
        },
    ],
    operands: null,
    examples: [
        "deno task fight:fabricate",
        "deno task fight:fabricate --per-side 1 --level 5 --rounds 8 --out fabricated/duel-low.json",
        "deno task fight:fabricate --ending fled --out fabricated/fled.json",
        "deno task fight:fabricate --closing-shouts --out fabricated/10v10-provoked.json",
    ],
} as const satisfies CommandLine;

/**
 * ⚠️ **A shape past one of these is refused rather than asserted**: it is what a reader typed,
 * and both bounds belong to somebody else. `COMBATANTS_MAXIMUM` is what a roster holds
 * (`src/core/combatant-roster.ts`); `CALLS_MAXIMUM` is where collecting stops
 * (`src/ports/fight-capture.ts`), and a replay asserts against it, so a longer fight writes a file
 * nothing in this repository can open.
 */
export function requireFabricationShape(
    perSide = PER_SIDE_DEFAULT,
    rounds = ROUNDS_DEFAULT,
    level = LEVEL_DEFAULT,
    ending: FabricationEnding = FABRICATION_ENDING.settled,
    doesCloseOnShouts = false,
): FabricationShape {
    if (!isShapeFigureWithin(perSide, 1, PER_SIDE_MAXIMUM)) {
        throw new FabricatedFightError(
            `${perSide} a side is not between 1 and ${PER_SIDE_MAXIMUM}, which is what a` +
                ` roster of ${COMBATANTS_MAXIMUM} holds`,
        );
    }
    if (!isShapeFigureWithin(level, 1, LEVEL_MAXIMUM)) {
        throw new FabricatedFightError(`level ${level} is not between 1 and ${LEVEL_MAXIMUM}`);
    }
    if (!isShapeFigureWithin(rounds, 1, Number.MAX_SAFE_INTEGER)) {
        throw new FabricatedFightError(`${rounds} rounds is not a round the script can run`);
    }
    const calls = perSide * 2 * rounds + 2 + (doesCloseOnShouts ? CLOSING_SHOUTS : 0);
    if (calls > CALLS_MAXIMUM) {
        throw new FabricatedFightError(
            `${perSide} a side over ${rounds} rounds comes to ${calls} calls, past the` +
                ` ${CALLS_MAXIMUM} a recording is read within`,
        );
    }
    const scale = calculateHealthCeiling(level) / calculateHealthCeiling(LEVEL_DEFAULT);
    assert(scale > 0, "a fight is composed at a scale above nothing");
    return { perSide, rounds, level, scale, ending, doesCloseOnShouts };
}

function isShapeFigureWithin(figure: number, minimum: number, maximum: number): boolean {
    assert(minimum <= maximum, "a figure is held between ends that do not cross");
    if (!Number.isSafeInteger(figure)) return false;
    if (figure < minimum) return false;
    return figure <= maximum;
}

/** What the first of a side stands on, which is what every other figure is scaled against. */
function calculateHealthCeiling(level: number): number {
    assert(level > 0, "a level a pool is composed from is above nothing");
    const ceiling = HEALTH_PER_LEVEL * level + HEALTH_BASE;
    assert(ceiling > 0, "and a pool that came out of it holds something");
    return ceiling;
}

/** The shape as a reader writes it, which is what the envelope carries and a file is named for. */
export function formatFabricationShape(shape: FabricationShape): string {
    assert(shape.perSide > 0, "a shape that is written down fields somebody");
    assert(shape.rounds > 0, "and runs at least one round");
    const side = formatInteger(shape.perSide);
    const ending = shape.ending === FABRICATION_ENDING.settled ? "" : `-${shape.ending}`;
    const shouts = shape.doesCloseOnShouts ? `-${CLOSING_SHOUTS_SUFFIX}` : "";
    const fought = `lvl${formatInteger(shape.level)}-r${formatInteger(shape.rounds)}`;
    return `${side}v${side}-${fought}${ending}${shouts}`;
}

export function createFabricatedFight(
    shape: FabricationShape = requireFabricationShape(),
): FabricatedFight {
    const combatants = createFabricatedCombatants(shape);
    const state: FabricationState = {
        shape,
        combatants,
        calls: [],
        messagesWritten: 0,
        round: 0,
        awaiting: null,
        statementOrdinal: 1,
    };
    // Add the client's own opening: the cast, its ground, and whose side the reader is.
    {
        assertStrictEquals(state.calls.length, 0, "an opening is the first call a fight carries");
        const before = encodeSnapshot(state);
        const messages = encodeOpeningDeclarations(state);
        const indexes = addMessageIndexes(state, messages);
        const payload: Record<string, unknown> = {
            [ENVELOPE_KEYS.isInit]: "1",
            [ENVELOPE_KEYS.isOnAuto]: "0",
            [CLIENT_FIELDS.battleground]: "009.jpg",
            [CLIENT_FIELDS.skillsDisabled]: [],
            [CLIENT_FIELDS.skillsComboMaximum]: [],
            [INTAKE_KEYS.skills]: ["-1", "", "", "", "", "", "", "", "", ""],
            [ENVELOPE_KEYS.combatants]: encodeCombatantsById(
                state.combatants,
                encodeOpeningCombatant,
            ),
            [ENVELOPE_KEYS.readerSide]: READER_SIDE,
            [ENVELOPE_KEYS.messages]: messages,
            [ENVELOPE_KEYS.messagesStated]: indexes,
            [CLIENT_FIELDS.poolTime]: {
                [CLIENT_FIELDS.poolTotal]: 120,
                [CLIENT_FIELDS.poolMinimum]: 2,
                [CLIENT_FIELDS.poolPenalty]: 5,
                [CLIENT_FIELDS.poolLeft]: 120,
            },
            [CLIENT_FIELDS.moveOpening]: 15,
            [CLIENT_FIELDS.move]: 15,
        };
        state.awaiting = payload;
        addCall(state, payload, messages, before);
    }
    let turns = 0;
    // Add the rounds, counting the turns run, which is how far down the script the fight reached.
    addRounds: {
        for (let round = 0; round < state.shape.rounds; round += 1) {
            state.round = round;
            // Reset the statuses that ran out by this round.
            {
                assert(state.round >= 0, "a round is never below the first");
                for (const combatant of state.combatants) {
                    if (combatant.statusMask === 0) continue;
                    if (combatant.statusClearsAtRound > state.round) continue;
                    combatant.statusMask = 0;
                }
                assert(
                    state.combatants.every((combatant) => combatant.statusMask >= 0),
                    "a mask is never below nothing",
                );
            }
            for (const actor of state.combatants) {
                if (!isStanding(actor)) continue;
                if (isFightOver(state)) break addRounds;
                const turn = prepareTurn(state, actor, turns);
                if (turn === null) continue;
                const act = ACTS[turns % ACTS.length];
                assertExists(act, "a turn is written by an act the script names");
                addTurnCall(state, turn, act);
                turns += 1;
            }
        }
        assert(turns > 0, "a fabricated fight runs at least one turn");
    }
    if (shape.doesCloseOnShouts) {
        // Add two turns more, one a side, each spent on the shout that holds everybody standing.
        // ⚠️ **Where the rotation lands a shout is not a shape anybody chose.** The walk reaches
        // this act once in every `ACTS.length` turns, so how many are still held at the last
        // call falls out of wherever the rounds happened to stop, and nothing says so. A fixture
        // for `PROVOKED_MAXIMUM` (`src/ui/panel-helper.ts`) cannot rest on that. A side nobody is
        // left on shouts at nobody, so a shape whose fight settles before its rounds run out
        // is refused here rather than closing on one shout.
        assert(turns > 0, "a fight closing on shouts ran turns before them");
        assert(state.calls.length > 1, "and carries the calls those turns wrote");
        // Both sides are asked before either shouts: a side with nobody left neither shouts nor
        // is shouted at, and the second of those is what a check on the shouter alone walks
        // past.
        const wiped = SIDES.filter((side) => lookupStandingOnSide(state, side).length === 0);
        if (wiped.length > 0) {
            throw new FabricatedFightError(
                `nobody is left standing on side ${wiped.join(" and side ")} after` +
                    ` ${state.shape.rounds} rounds, so no shout closes the fight:` +
                    ` --${FABRICATE_FLAG.closingShouts} asks for a shape both sides come out of standing`,
            );
        }
        let ordinal = turns;
        for (const side of SIDES) {
            const standing = lookupStandingOnSide(state, side);
            const shouter = standing[standing.length - 1];
            assertExists(shouter, "a side somebody is left on has a last of them");
            const turn = prepareTurn(state, shouter, ordinal);
            assertExists(turn, "and somebody to shout at, both sides being standing");
            addTurnCall(state, turn, SHOUT_ACT);
            ordinal += 1;
        }
    }
    // Add how the fight ends: the two sides as text, and what the log says after them.
    {
        const survivor = state.combatants.find(isStanding);
        assertExists(survivor, "a fight ends with somebody left standing");
        assert(state.calls.length > 1, "and after the calls that got it there");
        addTurnStatement(state, survivor);
        const before = encodeSnapshot(state);
        const messages = state.shape.ending === FABRICATION_ENDING.fled
            ? encodeFledClosing(survivor)
            : encodeSettledClosing(state);
        assert(messages.length > 0, "a fight that ends says so");
        const payload: Record<string, unknown> = {
            [ENVELOPE_KEYS.isEnd]: 1,
            [ENVELOPE_KEYS.combatants]: encodeCombatantsById(
                state.combatants,
                encodeStandingCombatant,
            ),
            [ENVELOPE_KEYS.messages]: messages,
            [ENVELOPE_KEYS.messagesStated]: addMessageIndexes(state, messages),
            [CLIENT_FIELDS.move]: -1,
        };
        addCall(state, payload, messages, before);
    }
    assert(state.calls.length > 1, "a fabricated fight carries more than its opening");
    assert(state.calls.length <= CALLS_MAXIMUM, "and stays inside its stated bound");
    return { shape, combatants, calls: state.calls, actsReached: Math.min(turns, ACTS.length) };
}

function createFabricatedCombatants(shape: FabricationShape): FabricatedCombatant[] {
    const combatants: FabricatedCombatant[] = [];
    for (let place = 0; place < shape.perSide; place += 1) {
        combatants.push(createFabricatedCombatant(shape, READER_SIDE, place));
        combatants.push(createFabricatedCombatant(shape, OPPOSING_SIDE, place));
    }
    assertStrictEquals(combatants.length, shape.perSide * 2, "both sides are fielded in full");
    assertStrictEquals(
        new Set(combatants.map((combatant) => combatant.id)).size,
        combatants.length,
        "each once",
    );
    return combatants;
}

function createFabricatedCombatant(
    shape: FabricationShape,
    side: number,
    place: number,
): FabricatedCombatant {
    assert(place >= 0, "a place on a side is never below the first");
    assert(place < shape.perSide, "and never past the number a side holds");
    const isReaderSide = side === READER_SIDE;
    const named = isReaderSide ? place + 1 : shape.perSide + place + 1;
    const step = calculateScaled(shape, HEALTH_STEP);
    const healthMaximum = calculateHealthCeiling(shape.level) + place * step +
        (isReaderSide ? 0 : step);
    const profession = PROFESSIONS[place % PROFESSIONS.length];
    assertExists(profession, "every place on a side fights as one of the professions");
    return {
        id: (isReaderSide ? READER_SIDE_ID_FIRST : OPPOSING_SIDE_ID_FIRST) + place,
        name: `Gracz ${formatInteger(named)}`,
        side,
        profession,
        level: shape.level + place * LEVEL_STEP,
        healthMaximum,
        health: healthMaximum,
        statusMask: 0,
        statusClearsAtRound: 0,
    };
}

/**
 * Every figure of health or damage the script invents passes through here. At `LEVEL_DEFAULT` the
 * scale is `1` and the figure is what it was written as.
 */
function calculateScaled(shape: FabricationShape, figure: number): number {
    assert(figure > 0, "a figure that is scaled is above nothing");
    assert(shape.scale > 0, "and is scaled by something above nothing");
    const scaled = Math.max(1, Math.round(figure * shape.scale));
    assert(Number.isSafeInteger(scaled), "and comes out a whole number");
    return scaled;
}

/** What the panel would have seen of each combatant, which is the snapshot the format carries. */
function encodeSnapshot(state: FabricationState): CapturedCombatant[] {
    const taken = state.combatants.map((combatant): CapturedCombatant => ({
        id: combatant.id,
        name: combatant.name,
        team: combatant.side,
        prof: combatant.profession,
        lvl: combatant.level,
        hp: encodeHealthRecord(combatant),
        mana: MANA_STATED,
        energy: ENERGY_STATED,
        ac: encodeArmour(combatant),
    }));
    assertStrictEquals(taken.length, state.combatants.length, "a snapshot holds every combatant");
    assert(taken.length > 0, "and a fight has combatants to hold");
    return taken;
}

function encodeHealthRecord(combatant: FabricatedCombatant): Record<string, unknown> {
    assert(combatant.healthMaximum > 0, "a combatant states the maximum it stands against");
    assert(combatant.health >= 0, "and health that is never below nothing");
    return {
        [HEALTH_FIELDS.maximum]: combatant.healthMaximum,
        [HEALTH_FIELDS.now]: combatant.health,
        [CLIENT_FIELDS.healthPercent]: calculateHealthPercent(combatant),
    };
}

function calculateHealthPercent(combatant: FabricatedCombatant): number {
    assert(combatant.healthMaximum > 0, "a combatant has a maximum to stand against");
    const share = combatant.health * WHOLE_PERCENT / combatant.healthMaximum;
    assert(share >= 0, "a percentage of health is never below nothing");
    return clampNumber(share, 0, WHOLE_PERCENT);
}

function encodeArmour(combatant: FabricatedCombatant): Record<string, unknown> {
    assert(combatant.level > 0, "armour is stated for a combatant fighting at a level");
    return encodeFigureRecord(ARMOUR_BASE + combatant.level);
}

function encodeFigureRecord(figure: number): Record<string, unknown> {
    assert(Number.isSafeInteger(figure), "a figure a combatant states is a whole number");
    assert(figure >= 0, "and never below nothing");
    return { [CLIENT_FIELDS.figureNow]: figure, [CLIENT_FIELDS.figureBonus]: 0 };
}

/**
 * The one key the corpus states before anybody acts, on the side facing the reader. Written on
 * the opening because that is where the protocol writes it, and the whole script has no other
 * message that opens no turn and rides no act.
 */
function encodeOpeningDeclarations(state: FabricationState): string[] {
    const stated = state.combatants.find((combatant) => combatant.side === OPPOSING_SIDE);
    assertExists(stated, "an opening declaration is made about somebody in the fight");
    return [encodeMessage(encodeSide(stated), null, [
        encodeValued("surpass_bonus_total", formatInteger(14)),
    ])];
}

/** The ordinals a payload's messages carry, which run unbroken across the whole fight. */
function addMessageIndexes(state: FabricationState, messages: readonly string[]): number[] {
    assert(messages.length > 0, "a payload that numbers messages carries some");
    const indexes: number[] = [];
    for (const written of messages) {
        assert(written.length > 0, "a message written says something");
        indexes.push(state.messagesWritten);
        state.messagesWritten += 1;
    }
    assertStrictEquals(indexes.length, messages.length, "each is numbered once, never twice");
    return indexes;
}

function encodeCombatantsById(
    combatants: readonly FabricatedCombatant[],
    encode: (combatant: FabricatedCombatant) => Record<string, unknown>,
): Record<string, unknown> {
    assert(combatants.length > 0, "a combatant map states somebody");
    const encoded: Record<string, unknown> = {};
    for (const combatant of combatants) encoded[formatInteger(combatant.id)] = encode(combatant);
    assertStrictEquals(Object.keys(encoded).length, combatants.length, "every combatant, once");
    return encoded;
}

/** The opening call's record: every field the client's own combatant map carries. */
function encodeOpeningCombatant(combatant: FabricatedCombatant): Record<string, unknown> {
    assert(combatant.level > 0, "a combatant states the level it fights at");
    assert(combatant.profession.length > 0, "and the profession it fights as");
    const encoded: Record<string, unknown> = {
        [CLIENT_FIELDS.originalId]: combatant.id,
        [WARRIOR_FIELDS.id]: combatant.id,
        [WARRIOR_FIELDS.name]: combatant.name,
        [WARRIOR_FIELDS.side]: combatant.side,
        [WARRIOR_FIELDS.profession]: combatant.profession,
        [WARRIOR_FIELDS.level]: combatant.level,
        [INTAKE_KEYS.nonPlayer]: 0,
        [WARRIOR_FIELDS.statuses]: combatant.statusMask,
        [WARRIOR_FIELDS.health]: encodeHealthRecord(combatant),
        [CLIENT_FIELDS.otherLevel]: combatant.level,
        [CLIENT_FIELDS.gender]: combatant.side === READER_SIDE ? "m" : "k",
        [CLIENT_FIELDS.gridRow]: combatant.id % GRID_PLACES,
        [CLIENT_FIELDS.icon]: `kuf/kuf_${combatant.profession}.gif`,
        [CLIENT_FIELDS.mana]: MANA_STATED,
        [CLIENT_FIELDS.energy]: ENERGY_STATED,
        [CLIENT_FIELDS.armour]: encodeArmour(combatant),
        [CLIENT_FIELDS.resistanceFire]: encodeFigureRecord(20),
        [CLIENT_FIELDS.resistanceFrost]: encodeFigureRecord(15),
        [CLIENT_FIELDS.resistanceLight]: encodeFigureRecord(10),
        [CLIENT_FIELDS.act]: encodeFigureRecord(30),
        [CLIENT_FIELDS.focus]: 0,
        [CLIENT_FIELDS.combo]: 0,
        [CLIENT_FIELDS.cooldowns]: combatant.id === READER_SIDE_ID_FIRST
            ? [[SHOUT_SKILL.id, 3]]
            : [],
    };
    if (combatant.id === OPPOSING_SIDE_ID_FIRST) {
        encoded[WARRIOR_FIELDS.charge] = {
            [CHARGE_FIELDS.name]: CHARGED_SKILL,
            [CHARGE_FIELDS.turnsElapsed]: 2,
            [CHARGE_FIELDS.turnsStated]: 5,
        };
    }
    return encoded;
}

/**
 * ⚠️ **The snapshot before the call is taken before its messages are composed.** Composing one
 * moves health, so a `before` read here would be the `after` and the format's one independent
 * check on the decoder would compare a reading with itself (`captures/AGENTS.md`).
 */
function addCall(
    state: FabricationState,
    payload: Record<string, unknown>,
    messages: string[],
    before: CapturedCombatant[],
): void {
    assert(state.calls.length < CALLS_MAXIMUM, "a fabricated fight stays inside its bound");
    assertStrictEquals(before.length, state.combatants.length, "and snapshots every combatant");
    state.calls.push({
        index: state.calls.length,
        payload,
        messages,
        combatantsBefore: before,
        combatantsAfter: encodeSnapshot(state),
    });
}

function isStanding(combatant: FabricatedCombatant): boolean {
    assert(combatant.health >= 0, "health never falls below nothing");
    assert(combatant.healthMaximum > 0, "and stands against a maximum");
    return combatant.health > 0;
}

function isFightOver(state: FabricationState): boolean {
    assert(state.combatants.length > 0, "a fight that is asked about has combatants");
    if (lookupStandingOnSide(state, READER_SIDE).length === 0) return true;
    return lookupStandingOnSide(state, OPPOSING_SIDE).length === 0;
}

function lookupStandingOnSide(state: FabricationState, side: number): FabricatedCombatant[] {
    const standing = state.combatants.filter((combatant) => {
        if (combatant.side === side) return isStanding(combatant);
        return false;
    });
    assert(standing.length <= state.shape.perSide, "a side holds no more than it fielded");
    assert(standing.every(isStanding), "and everyone left on it is standing");
    return standing;
}

function prepareTurn(
    state: FabricationState,
    actor: FabricatedCombatant,
    ordinal: number,
): FabricatedTurn | null {
    const target = lookupOpponent(state, actor, ordinal);
    if (target === null) return null;
    const ally = lookupAlly(state, actor, ordinal);
    assert(ally.id > 0, "an act that names an ally names somebody");
    assertNotStrictEquals(target.id, actor.id, "and a blow is never thrown at its own thrower");
    return {
        shape: state.shape,
        actor,
        target,
        ally,
        side: lookupStandingOnSide(state, actor.side),
        opposing: lookupStandingOnSide(state, target.side),
        round: state.round,
        ordinal,
    };
}

/**
 * ⚠️ **The round is in the choice, and it has to be.** A turn's ordinal steps by two for a given
 * side, so `ordinal % ten` reaches five of the ten and the other five end a long fight untouched.
 */
function lookupOpponent(
    state: FabricationState,
    actor: FabricatedCombatant,
    ordinal: number,
): FabricatedCombatant | null {
    const opposingSide = actor.side === READER_SIDE ? OPPOSING_SIDE : READER_SIDE;
    const standing = lookupStandingOnSide(state, opposingSide);
    if (standing.length === 0) return null;
    const chosen = standing[(ordinal + state.round * CHOICE_PER_ROUND) % standing.length];
    assertExists(chosen, "a blow is thrown at somebody still standing");
    return chosen;
}

/** The actor themselves where nobody else is left: a turn is never skipped for want of a second. */
function lookupAlly(
    state: FabricationState,
    actor: FabricatedCombatant,
    ordinal: number,
): FabricatedCombatant {
    const beside = lookupStandingOnSide(state, actor.side).filter((combatant) =>
        combatant.id !== actor.id
    );
    if (beside.length === 0) return actor;
    const chosen = beside[(ordinal + state.round * CHOICE_PER_ROUND) % beside.length];
    assertExists(chosen, "an act that names an ally names one still standing");
    return chosen;
}

function addTurnCall(state: FabricationState, turn: FabricatedTurn, act: FabricatedAct): void {
    assert(act.name.length > 0, "a turn is written by an act with a name");
    const before = encodeSnapshot(state);
    // An act whose figures all came out at nothing writes nothing, and the step is then the whole
    // of the turn.
    const messages: string[] = [];
    act.add(turn, messages);
    if (act.doesOpenTurn) assert(messages.length > 0, "an act opening a turn leaves a message");
    else addStep(turn, messages);
    const indexes = addMessageIndexes(state, messages);
    addTurnStatement(state, turn.actor);
    const payload: Record<string, unknown> = {
        [ENVELOPE_KEYS.combatants]: encodeCombatantsById(
            lookupStatedCombatants(state.combatants, state.round, [
                turn.actor.id,
                turn.target.id,
                turn.ally.id,
            ]),
            encodeStandingCombatant,
        ),
        [ENVELOPE_KEYS.messages]: messages,
        [ENVELOPE_KEYS.messagesStated]: indexes,
        [CLIENT_FIELDS.move]: 15,
    };
    state.awaiting = payload;
    addCall(state, payload, messages, before);
}

/** The statement the payload before this turn was waiting to make: whose turn is arriving. */
function addTurnStatement(state: FabricationState, acting: FabricatedCombatant): void {
    const awaiting = state.awaiting;
    if (awaiting === null) return;
    assert(acting.id > 0, "a statement names the combatant whose turn is arriving");
    assert(state.statementOrdinal > 0, "and is numbered from one, as the client numbers it");
    awaiting[WITNESS_KEYS.holder] = acting.id;
    awaiting[ENVELOPE_KEYS.turnStatement] = encodeTurnQueue(state, state.statementOrdinal, acting);
    state.statementOrdinal += 1;
    state.awaiting = null;
}

/**
 * The queue the client draws: the holder at its least ordinal, then the nine forecast behind them.
 * `docs/turns-taken.md` grades a count against that least entry, so a queue opening on anybody
 * else would report every turn as taken by the wrong combatant.
 */
function encodeTurnQueue(
    state: FabricationState,
    ordinal: number,
    acting: FabricatedCombatant,
): Record<string, number> {
    const standing = state.combatants.filter(isStanding);
    assert(standing.length > 0, "there is somebody left to put in the queue");
    assert(ordinal > 0, "and the game numbers a turn from one upwards");
    const opens = standing.findIndex((combatant) => combatant.id === acting.id);
    assert(opens >= 0, "the combatant whose turn arrives is standing");
    const queue: Record<string, number> = {};
    for (let ahead = 0; ahead < TURN_QUEUE_WIDTH; ahead += 1) {
        const chosen = standing[(opens + ahead) % standing.length];
        assertExists(chosen, "a place in the queue is somebody still standing");
        queue[formatInteger(ordinal + ahead)] = chosen.id;
    }
    assertStrictEquals(Object.keys(queue).length, TURN_QUEUE_WIDTH, "as wide as the client's");
    return queue;
}

/** The mid-fight record: the volatile subset, which is what the corpus carries after the first. */
function encodeStandingCombatant(combatant: FabricatedCombatant): Record<string, unknown> {
    assert(combatant.id > 0, "a combatant stated mid-fight is named by its id");
    assert(combatant.statusMask >= 0, "and by a mask that is never below nothing");
    return {
        [WARRIOR_FIELDS.id]: combatant.id,
        [WARRIOR_FIELDS.health]: encodeHealthRecord(combatant),
        [WARRIOR_FIELDS.statuses]: combatant.statusMask,
        [CLIENT_FIELDS.mana]: MANA_STATED,
        [CLIENT_FIELDS.energy]: ENERGY_STATED,
        [CLIENT_FIELDS.armour]: encodeArmour(combatant),
    };
}

/**
 * One message and nothing after it. The escape names its combatant in the actor slot, which is
 * where the client reads the name and the health percent it prints — and no side is named, no
 * experience is paid and no honour changes hands, because a fight nobody finished settles none of
 * that. Inventing a figure here would be a claim about the game.
 */
function encodeFledClosing(fled: FabricatedCombatant): string[] {
    assert(isStanding(fled), "the one who escapes is still standing");
    return [encodeMessage(encodeSide(fled), null, [encodeValueless(FLED_KEY)])];
}

/** The two sides named, and the spoils the winner is paid after them. */
function encodeSettledClosing(state: FabricationState): string[] {
    const won = lookupStandingOnSide(state, READER_SIDE).length > 0 ? READER_SIDE : OPPOSING_SIDE;
    const lost = won === READER_SIDE ? OPPOSING_SIDE : READER_SIDE;
    assert(lookupStandingOnSide(state, won).length > 0, "the side that won has somebody standing");
    return [
        encodeMessage(null, null, [encodeValued(OUTCOME_WINNER_KEY, encodeSideNames(state, won))]),
        encodeMessage(null, null, [encodeValued(OUTCOME_LOSER_KEY, encodeSideNames(state, lost))]),
        encodeMessage(null, null, [
            encodeValued("+exp", formatInteger(48310)),
            encodeValued("+ph", formatInteger(12)),
        ]),
    ];
}

function encodeSideNames(state: FabricationState, side: number): string {
    const named = state.combatants.filter((combatant) => combatant.side === side).map((combatant) =>
        combatant.name
    );
    assertStrictEquals(named.length, state.shape.perSide, "a side named names all of its own");
    assert(named.every((name) => name.length > 0), "and each of them says something");
    return named.join(NAME_SEPARATOR);
}

function encodeMessage(
    actor: StatedEnd | null,
    target: StatedEnd | null,
    parameters: readonly MessageParameter[],
): string {
    assert(parameters.length > 0, "a message states something after its ends");
    const written = encodeProtocolMessage({ actor, target, parameters });
    assert(written.length > 0, "and comes out as text that says something");
    return written;
}

function encodeSide(combatant: FabricatedCombatant): StatedEnd {
    assert(combatant.id > 0, "a combatant a message names has an id");
    assert(combatant.name.length > 0, "and a name");
    return { combatantId: combatant.id, healthPercent: calculateHealthPercent(combatant) };
}

function encodeValued(key: string, text: string): MessageParameter {
    assert(key.length > 0, "a key a message states is named");
    assert(text.length > 0, "and a value stated says something");
    return { key, value: text };
}

function encodeValueless(key: string): MessageParameter {
    assert(key.length > 0, "a key a message states is named");
    assert(!key.includes("="), "and a valueless one carries nothing beside it");
    return { key, value: null };
}

function addPlainBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, []);
}

function addCriticalBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeValueless("+crit"),
        encodeFigure("+actdmg", calculateSmall(turn, 4)),
        encodeFigure("-blok", calculateSmallHealth(turn, 210)),
    ]);
}

function addOffhandBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeValueless("+of_crit"),
        encodeFigure("+resdmg", calculateSmallHealth(turn, 31)),
        encodeFigure("+resdmgf", calculateSmallHealth(turn, 29)),
        encodeFigure("+resdmgc", calculateSmallHealth(turn, 23)),
        encodeFigure("+resdmgl", calculateSmallHealth(turn, 19)),
    ]);
}

function addPiercingBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [encodeValueless("+pierce"), encodeValueless("-pierceb")]);
}

/**
 * The blow `docs/protocol-keys.md`'s `+critpierce` entry gives as its evidence: the key beside
 * `+crit` and `+pierce`, which is the shape the decoder reads it in.
 */
function addCriticalPierce(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeValueless("+crit"),
        encodeValueless("+pierce"),
        encodeFigure("+critpierce", calculateScaled(turn.shape, ARMOUR_DAMAGE_PIERCED)),
    ]);
}

function addAbsorbedBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeFigure("-absorb", calculateSmallHealth(turn, 140)),
        encodeFigure("-absorbm", calculateSmallHealth(turn, 95)),
        encodeFigure("+abdest_per", calculateSmall(turn, 12)),
        encodeFigure("+abmdest_per", calculateSmall(turn, 9)),
    ]);
}

function addArmourBreakingBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeValueless("+acdmg_destroyed"),
        encodeFigure("-dmga", calculateSmallHealth(turn, 60)),
    ]);
}

function addThirdAttack(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeFigure("+thirdatt", calculateSmallHealth(turn, 260)),
        encodeFigure("-thirdatt", calculateSmallHealth(turn, 190)),
    ]);
}

function addStunningBlow(turn: FabricatedTurn, messages: string[]): void {
    setStatusBit(turn.target, "shock", turn.round);
    setStatusBit(turn.target, "frostbite", turn.round);
    addBlow(turn, messages, [
        encodeValueless("+stun"),
        encodeValueless("+stun2"),
        encodeValueless("+stun2-c"),
        encodeValueless("+stun2-d"),
        encodeValueless("+stun2-f"),
        encodeValueless("+stun2-l"),
        encodeValueless("+freeze"),
    ]);
}

function addCursedBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeValueless("+legbon_curse"),
        encodeValueless("+legbon_verycrit"),
        encodeValueless("-legbon_cleanse"),
        encodeValueless("-legbon_glare"),
    ]);
}

function addEvadedBlow(turn: FabricatedTurn, messages: string[]): void {
    addBlow(turn, messages, [
        encodeValueless("-evade"),
        encodeValueless("-parry"),
        encodeValueless("-contra"),
        encodeValueless("-arrowblock"),
        encodeValueless("-tenacity"),
        encodeValueless(CHARGE_BROKEN_KEY),
        encodeValueless("+superspell-prevented"),
        encodeValueless("+fastarrow"),
        encodeValueless("+swing"),
    ]);
}

function addWoundingBlow(turn: FabricatedTurn, messages: string[]): void {
    setStatusBit(turn.target, "deep_wound", turn.round);
    setStatusBit(turn.target, "wound", turn.round);
    addBlow(turn, messages, [
        encodeValueless("+wound"),
        encodeFigure(WOUND_ANNOUNCEMENT_KEY, calculateSmallHealth(turn, 120)),
    ]);
}

/**
 * The same announcement with a share stated on it, which is the form a wound something weakened
 * arrives in. `+wound` is not beside it: the client composes one sentence or the other, never
 * both (`docs/protocol-keys.md`).
 */
function addWeakenedWound(turn: FabricatedTurn, messages: string[]): void {
    setStatusBit(turn.target, "deep_wound", turn.round);
    addBlow(turn, messages, [
        encodeFigure("+woundpoison", WOUND_WEAKENED_PERCENT),
        encodeFigure("+woundfrost", WOUND_WEAKENED_PERCENT),
        encodeFigure("+woundmagic", WOUND_WEAKENED_PERCENT),
        encodeFigure("+of_woundpoison", WOUND_WEAKENED_PERCENT),
        encodeFigure("+of_woundmagic", WOUND_WEAKENED_PERCENT),
    ]);
}

/**
 * The wound an auxiliary weapon left, and `+wound` is not beside it: in `captures/` this key rides
 * a blow stating it alone (`docs/protocol-keys.md`).
 */
function addAuxiliaryWound(turn: FabricatedTurn, messages: string[]): void {
    setStatusBit(turn.target, "deep_wound", turn.round);
    addBlow(turn, messages, [encodeValueless("+of_wound")]);
}

function addWoundTick(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.target.healthMaximum > 0, "a tick lands where there is a maximum");
    assert(turn.round >= 0, "and on a round the fight has reached");
    addHealthTaken(turn, messages, turn.target, WOUND_TICK_KEY, 175);
    addHealthTaken(turn, messages, turn.target, "wound", 130);
}

function addPoisonTick(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.target.healthMaximum > 0, "a tick lands where there is a maximum");
    assert(turn.round >= 0, "and on a round the fight has reached");
    setStatusBit(turn.target, "poisoned", turn.round);
    setStatusBit(turn.target, "fire", turn.round);
    const poison = removeHealth(turn.target, calculateSmallHealth(turn, 140));
    const stated = `${formatInteger(poison)},${formatInteger(calculateSmall(turn, 14))}`;
    if (poison > 0) {
        messages.push(encodeHealthChange(turn.target, [encodeValued("poison", stated)]));
    }
    addHealthTaken(turn, messages, turn.target, "fire", 96);
}

function addLightTick(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.target.healthMaximum > 0, "a tick lands where there is a maximum");
    assert(turn.round >= 0, "and on a round the fight has reached");
    addHealthTaken(turn, messages, turn.target, "light", 88);
    const anguish = removeHealth(turn.ally, calculateSmallHealth(turn, 74));
    if (anguish > 0) {
        messages.push(encodeHealthChange(turn.ally, [
            encodeFigure("anguish", anguish),
            encodeValueless("+legbon_anguish"),
        ]));
    }
}

function addHealSelf(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a turn is taken by somebody still standing");
    assert(turn.actor.health <= turn.actor.healthMaximum, "and nobody stands above full");
    const restored = addHealth(turn.actor, calculateSmallHealth(turn, 430));
    if (restored === 0) return;
    messages.push(encodeHealthChange(turn.actor, [
        encodeFigure("heal", restored),
        encodeFigure("afterheal", calculateSmallHealth(turn, 18)),
    ]));
}

function addHealAlly(turn: FabricatedTurn, messages: string[]): void {
    assertStrictEquals(turn.ally.side, turn.actor.side, "an ally stands on the actor's own side");
    assert(turn.ally.healthMaximum > 0, "and has a maximum to be moved against");
    const hurt = lookupHurtAlly(turn);
    if (hurt === null) {
        addBlow(turn, messages, []);
        return;
    }
    const given = addHealth(hurt, calculateSmallHealth(turn, 640));
    messages.push(encodeMessage(encodeSide(turn.actor), encodeSide(hurt), [
        ...encodeAnnouncement(getPlainSkill(turn)),
        encodeFigure("heal_target", given),
    ]));
}

function addHolyTouch(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a turn is taken by somebody still standing");
    assert(turn.actor.health <= turn.actor.healthMaximum, "and nobody stands above full");
    const given = addHealth(turn.actor, calculateSmallHealth(turn, 380));
    if (given === 0) return;
    messages.push(encodeHealthChange(turn.actor, [
        encodeValueless(HOLYTOUCH_DECLARATION_KEY),
        encodeFigure(HOLYTOUCH_HEAL_KEY, given),
    ]));
}

function addBandage(turn: FabricatedTurn, messages: string[]): void {
    assertStrictEquals(turn.ally.side, turn.actor.side, "an ally stands on the actor's own side");
    assert(turn.ally.healthMaximum > 0, "and has a maximum to be moved against");
    addHealthGiven(turn, messages, turn.actor, "bandage", 210);
    addHealthGiven(turn, messages, turn.ally, "npc_heal", 260);
}

function addLastHeal(turn: FabricatedTurn, messages: string[]): void {
    assertStrictEquals(turn.ally.side, turn.actor.side, "an ally stands on the actor's own side");
    assert(turn.ally.healthMaximum > 0, "and has a maximum to be moved against");
    const hurt = lookupHurtAlly(turn);
    if (hurt === null) {
        addBlow(turn, messages, []);
        return;
    }
    const given = addHealth(hurt, calculateSmallHealth(turn, 300));
    const stated = `${formatInteger(given)},${encodeNamedText(hurt)}`;
    addBlow(turn, messages, [encodeValued(LASTHEAL_KEY, stated)]);
}

function addNamedDamage(turn: FabricatedTurn, messages: string[]): void {
    assertStrictEquals(turn.ally.side, turn.actor.side, "an ally stands on the actor's own side");
    assert(turn.ally.healthMaximum > 0, "and has a maximum to be moved against");
    const elementKeys = getElement(turn);
    const dealt = removeHealth(turn.ally, calculateSmallHealth(turn, 340));
    const stated = `${formatInteger(dealt)},${elementKeys.member},${encodeNamedText(turn.ally)}`;
    addBlow(turn, messages, [encodeValued("+oth_dmg", stated)]);
}

/**
 * A blow the protocol states the struck end of and calls the striker nobody. The panel pins it
 * under the ranking rather than on a row, because the row it would go on is exactly the one
 * nobody named. `CONTEXT.md` calls this half-named.
 */
function addBlowFromNobody(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.target.healthMaximum > 0, "a blow lands where there is a maximum");
    const elementKeys = getElement(turn);
    const raw = calculateFigure(turn, FIGURE_RAW_BASE);
    const applied = removeHealth(turn.target, raw - calculateReduction(turn));
    messages.push(encodeMessage(null, encodeSide(turn.target), [
        encodeFigure(elementKeys.raw, raw),
        encodeFigure(elementKeys.applied, applied),
    ]));
}

/**
 * The other half-named shape, and a different claim: the striker is named and the struck end is
 * nobody. No health moves, because the combatant it would move on is the one left out.
 */
function addBlowAtNobody(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a turn is taken by somebody still standing");
    const elementKeys = getElement(turn);
    const raw = calculateFigure(turn, FIGURE_RAW_BASE);
    const applied = raw - calculateReduction(turn);
    assert(applied >= 0, "no blow lands below nothing");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        encodeFigure(elementKeys.raw, raw),
        encodeFigure(elementKeys.applied, applied),
    ]));
}

/**
 * ⚠️ **Health going out with neither end named, which `captures/` does not carry.** It is charged
 * to no side — the end that would decide one is the end that is missing — so the panel draws it
 * under the ranking as a claim of its own (`CONTEXT.md`).
 */
function addLossToNobody(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.round >= 0, "a tick lands on a round the fight has reached");
    const lost = calculateSmallHealth(turn, 260);
    const stated = `${formatInteger(lost)},${formatInteger(calculateSmall(turn, 11))}`;
    messages.push(encodeMessage(null, null, [encodeValued("poison", stated)]));
}

/**
 * ⚠️ **Health coming back to nobody the protocol named, which `captures/` does not carry either.**
 * It reaches no row at all, so the only place it can be seen is the section under the list —
 * which is the whole of what that section is for (`develop ADR 0082`).
 */
function addHealToNobody(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.round >= 0, "a movement lands on a round the fight has reached");
    const restored = calculateSmallHealth(turn, 315);
    assert(restored >= 0, "health that came back never came back below nothing");
    messages.push(encodeMessage(null, null, [encodeFigure("heal", restored)]));
}

/**
 * The share is applied to the side before the message states it, so the percentages the message
 * carries are the ones the panel will size the share against.
 */
function addSideHeal(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.side.length > 0, "a cast that reaches a side reaches somebody");
    assert(
        turn.side.every((combatant) => combatant.side === turn.actor.side),
        "and only their own",
    );
    const share = calculateSmall(turn, 22);
    for (const standing of turn.side) {
        void addHealth(standing, Math.round(standing.healthMaximum * share / WHOLE_PERCENT));
    }
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        ...encodeAnnouncement(getAuraSkill(turn)),
        encodeValued("healall_per", formatInteger(share)),
        encodeFigure(HEALING_REDUCER_KEY, calculateSmall(turn, 27)),
    ]));
}

function addAuraCast(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.side.length > 0, "a cast that reaches a side reaches somebody");
    assert(
        turn.side.every((combatant) => combatant.side === turn.actor.side),
        "and only their own",
    );
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        ...encodeAnnouncement(getAuraSkill(turn)),
        encodeFigure("aura-ac_per", calculateSmall(turn, 15)),
        encodeFigure("aura-resall", calculateSmall(turn, 20)),
        encodeFigure(HASTE_AURA_KEY, calculateSmall(turn, 11)),
        encodeFigure("aura-adddmg2_per-meele", calculateSmall(turn, 8)),
        encodeValueless("sunshield_per"),
    ]));
}

/**
 * ⚠️ **The value is the characters it holds, by name.** `docs/protocol-keys.md` has it as a list
 * in the grammar `winner` uses, and a count there leaves the panel nothing to resolve against the
 * roster — so the fight draws no provocation at all, however many it shouts.
 * Every opponent still standing is named, which stays inside what the published table covers: the
 * characters it gives the shout rise with the skill's level, and at the top one reach as many as a
 * side here ever fields (`PER_SIDE_MAXIMUM`; `tools/margonem-skill-table.ts` reads them off the page, as
 * fetched 2026-10-06).
 */
function addShout(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.side.length > 0, "a cast that reaches a side reaches somebody");
    assert(
        turn.side.every((combatant) => combatant.side === turn.actor.side),
        "and only their own",
    );
    assert(turn.opposing.length > 0, "and a shout names the characters it holds");
    messages.push(encodeMessage(encodeSide(turn.actor), encodeSide(turn.target), [
        ...encodeAnnouncement(SHOUT_SKILL),
        encodeValued(
            PROVOCATION_KEY,
            turn.opposing.map((combatant) => combatant.name).join(NAME_SEPARATOR),
        ),
        encodeFigure(SLOW_ALL_KEY, calculateSmall(turn, 25)),
        encodeFigure("alllowdmg", calculateSmall(turn, 16)),
    ]));
}

function addAlliesCast(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.side.length > 0, "a cast that reaches a side reaches somebody");
    assert(
        turn.side.every((combatant) => combatant.side === turn.actor.side),
        "and only their own",
    );
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        ...encodeAnnouncement(getAuraSkill(turn)),
        encodeFigure("critval-allies", calculateSmall(turn, 12)),
        encodeFigure("critmval-allies", calculateSmall(turn, 10)),
        encodeValueless("removeslow-allies"),
        encodeValueless("removestun-allies"),
        encodeValueless("removedot-allies"),
        encodeFigure("heal_per-allies", calculateSmall(turn, 18)),
        encodeFigure("hp_per-allies", calculateSmall(turn, 9)),
    ]));
}

function addEnemiesCast(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.side.length > 0, "a cast that reaches a side reaches somebody");
    assert(
        turn.side.every((combatant) => combatant.side === turn.actor.side),
        "and only their own",
    );
    messages.push(encodeMessage(encodeSide(turn.actor), encodeSide(turn.target), [
        ...encodeAnnouncement(getAuraSkill(turn)),
        encodeFigure("poison_lowdmg_per-enemies", calculateSmall(turn, 27)),
        encodeFigure("active_decblock_per-enemies", calculateSmall(turn, 19)),
        encodeFigure("-poison_lowdmg_per", calculateSmall(turn, 14)),
        encodeFigure("heal_per-enemies", calculateSmall(turn, 15)),
        encodeFigure("hp_per-enemies", calculateSmall(turn, 7)),
    ]));
}

function addStance(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a declaration is made by somebody still standing");
    assert(turn.ordinal >= 0, "on a turn the fight has numbered");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        encodeFigure("active_block_per", calculateSmall(turn, 24)),
        encodeFigure("active_decblock_per", calculateSmall(turn, 18)),
        encodeFigure("active_absorbdest_per", calculateSmall(turn, 13)),
        encodeFigure("resfire_per", calculateSmall(turn, 13)),
        encodeFigure("resfrost_per", calculateSmall(turn, 13)),
        encodeFigure("reslight_per", calculateSmall(turn, 13)),
    ]));
}

function addResources(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a declaration is made by somebody still standing");
    assert(turn.ordinal >= 0, "on a turn the fight has numbered");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        encodeFigure("mana", calculateSmall(turn, 40)),
        encodeFigure("energy", calculateSmall(turn, 25)),
        encodeFigure("en-regen", calculateSmall(turn, 6)),
        encodeValueless("en-regen-cast"),
        encodeFigure("+engback", calculateSmall(turn, 9)),
        encodeFigure("-endest", calculateSmall(turn, 7)),
        encodeFigure("-manadest", calculateSmall(turn, 9)),
    ]));
}

function addStandingStatuses(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a declaration is made by somebody still standing");
    assert(turn.ordinal >= 0, "on a turn the fight has numbered");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        encodeFigure("+absorb", calculateSmallHealth(turn, 320)),
        encodeFigure("+absorbm", calculateSmallHealth(turn, 240)),
        encodeFigure("+taken_dmg", calculateSmall(turn, 21)),
        encodeValueless("+spell-taken_dmg-all"),
        encodeFigure("+crush_physical", calculateSmall(turn, 17)),
        encodeFigure("+rage", calculateSmall(turn, 26)),
        encodeFigure("+critsa", calculateSmall(turn, 11)),
    ]));
}

function addLegendaryBonuses(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a declaration is made by somebody still standing");
    assert(turn.ordinal >= 0, "on a turn the fight has numbered");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        encodeFigure("-legbon_critred", calculateSmall(turn, 13)),
        encodeFigure("+legbon_puncture", calculateSmall(turn, 19)),
        encodeFigure("-legbon_facade", calculateSmall(turn, 15)),
        encodeFigure("+critslow_per", calculateSmall(turn, 23)),
        encodeFigure("+critpoison_per", calculateSmall(turn, 20)),
        encodeFigure("combo-max", calculateSmall(turn, 3)),
    ]));
}

/** The one announcement that carries no id, which is why nothing can date what it put on a side. */
function addBardSong(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a song is sung by somebody still standing");
    assert(BARD_SONG.length > 0, "and is sung under a name");
    messages.push(
        encodeMessage(encodeSide(turn.actor), null, [encodeValued("tcustom", BARD_SONG)]),
    );
}

function addStep(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a step is taken by somebody still standing");
    assert(turn.actor.id > 0, "and by somebody the payload names");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [encodeValueless(STEP_KEY)]));
}

function addPrepare(turn: FabricatedTurn, messages: string[]): void {
    assert(isStanding(turn.actor), "a skill is made ready by somebody standing");
    const percent = formatInteger(clampNumber(calculateSmall(turn, 70), 0, WHOLE_PERCENT));
    assert(CHARGED_SKILL.length > 0, "and is made ready under a name");
    messages.push(encodeMessage(encodeSide(turn.actor), null, [
        encodeValued(PREPARE_KEY, `${CHARGED_SKILL}(${percent}%)`),
    ]));
}

function addTurnLost(turn: FabricatedTurn, messages: string[]): void {
    assert(turn.actor.name.length > 0, "a turn lost is lost by somebody named");
    assert(!TURN_LOST_TAIL.endsWith("."), "and the sentence carries no full stop");
    const sentence = `${turn.actor.name}${TURN_LOST_SEPARATOR}${TURN_LOST_TAIL}`;
    messages.push(encodeMessage(null, null, [encodeValued(TEXT_KEY, sentence)]));
}

function addLoot(turn: FabricatedTurn, messages: string[]): void {
    assert(LOOT_SENTENCE.endsWith("."), "a line about something else ends in a stop");
    assert(turn.actor.name.length > 0, "and the turn it rides was taken by somebody");
    messages.push(encodeMessage(null, null, [encodeValued(TEXT_KEY, LOOT_SENTENCE)]));
}

/** A blow: what it threw, what got through, and whatever the act stated beside it. */
function addBlow(turn: FabricatedTurn, messages: string[], extra: MessageParameter[]): void {
    assert(isStanding(turn.actor), "a blow is thrown by somebody still standing");
    assertNotStrictEquals(turn.target.side, turn.actor.side, "and never at its own side");
    assert(turn.target.healthMaximum > 0, "and lands where there is a maximum");
    assert(
        extra.every((parameter) => parameter.key.length > 0),
        "and states every key beside it by name",
    );
    const elementKeys = getElement(turn);
    const raw = calculateFigure(turn, FIGURE_RAW_BASE);
    const applied = removeHealth(turn.target, raw - calculateReduction(turn));
    assert(applied <= raw, "no more gets through a blow than the blow threw");
    messages.push(encodeMessage(encodeSide(turn.actor), encodeSide(turn.target), [
        encodeFigure(elementKeys.raw, raw),
        encodeFigure("+acdmg", calculateScaled(turn.shape, ARMOUR_DAMAGE)),
        encodeFigure(elementKeys.applied, applied),
        ...extra,
    ]));
}

function encodeFigure(key: string, amount: number): MessageParameter {
    assert(Number.isSafeInteger(amount), "a figure a message states is a whole number");
    assert(amount >= 0, "and is never below nothing");
    return encodeValued(key, formatInteger(amount));
}

/** `Gracz 7(63.00%)` — how the protocol writes a combatant inside a value. */
function encodeNamedText(combatant: FabricatedCombatant): string {
    const percent = encodeHealthPercent(calculateHealthPercent(combatant));
    assert(combatant.name.length > 0, "a figure stated against a name has a name");
    assert(percent.includes("."), "and the percentage the game writes beside it");
    return `${combatant.name}(${percent}%)`;
}

/** The two halves of an announcement, which the client sends in one breath. */
function encodeAnnouncement(skill: FabricatedSkill): MessageParameter[] {
    assert(skill.name.length > 0, "an announcement names something");
    assert(skill.id > 0, "and carries the id the client sent");
    return [
        encodeValued("tspell", skill.name),
        encodeValued(SKILL_ID_KEY, formatInteger(skill.id)),
    ];
}

/** Clamped at the health left, so what the message states is what the combatant lost. */
function removeHealth(combatant: FabricatedCombatant, asked: number): number {
    assert(asked >= 0, "a figure taken is never below nothing");
    const taken = clampNumber(asked, 0, combatant.health);
    combatant.health -= taken;
    assert(combatant.health >= 0, "and leaves health that is never below nothing");
    return taken;
}

/** The same the other way, clamped at the maximum so nobody is restored past full. */
function addHealth(combatant: FabricatedCombatant, asked: number): number {
    assert(asked >= 0, "a figure restored is never below nothing");
    const given = clampNumber(asked, 0, combatant.healthMaximum - combatant.health);
    combatant.health += given;
    assert(combatant.health <= combatant.healthMaximum, "and never past the whole of it");
    return given;
}

/** The bit is the status's place in the client's own order, so a refreeze that moves one moves it. */
function setStatusBit(combatant: FabricatedCombatant, status: FrozenStatus, round: number): void {
    const bit = FROZEN_STATUS_BITS.bits.indexOf(status);
    assert(bit < STATUS_BITS_MAXIMUM, "a status's bit fits the integer a mask is");
    combatant.statusMask |= 1 << bit;
    combatant.statusClearsAtRound = round + STATUS_ROUNDS;
}

function calculateFigure(turn: FabricatedTurn, base: number): number {
    assert(base > 0, "a figure is composed from a base above nothing");
    const figure = base + turn.round * FIGURE_PER_ROUND +
        turn.ordinal % FIGURE_PLACES * FIGURE_PER_PLACE;
    assert(Number.isSafeInteger(figure), "and comes out a whole number");
    return calculateScaled(turn.shape, figure);
}

function calculateReduction(turn: FabricatedTurn): number {
    const reduction = REDUCTION_BASE + turn.ordinal % FIGURE_PLACES * REDUCTION_PER_PLACE;
    assert(reduction > 0, "a reduction is above nothing");
    assert(reduction < FIGURE_RAW_BASE, "and never takes the whole of the blow");
    return calculateScaled(turn.shape, reduction);
}

function calculateSmall(turn: FabricatedTurn, base: number): number {
    assert(base > 0, "a small figure is composed from a base above nothing");
    const figure = base + turn.ordinal % SMALL_PLACES;
    assert(figure > 0, "and comes out above nothing");
    return figure;
}

/** The same, where what came out is a quantity of health rather than a percentage or a count. */
function calculateSmallHealth(turn: FabricatedTurn, base: number): number {
    assert(base > 0, "a small quantity of health is composed from a base above nothing");
    return calculateScaled(turn.shape, calculateSmall(turn, base));
}

function getElement(turn: FabricatedTurn): FabricatedElement {
    const chosen = ELEMENTS[turn.ordinal % ELEMENTS.length];
    assertExists(chosen, "an element is chosen from the ones a blow is thrown in");
    assert(chosen.raw.length > 0, "and is stated on the key the client would have sent");
    return chosen;
}

function getAuraSkill(turn: FabricatedTurn): FabricatedSkill {
    const chosen = AURA_SKILLS[turn.ordinal % AURA_SKILLS.length];
    assertExists(chosen, "a cast names a skill the script invented a side-wide reach for");
    assert(chosen.name.length > 0, "and the announcement carrying it names it");
    return chosen;
}

function getPlainSkill(turn: FabricatedTurn): FabricatedSkill {
    const chosen = PLAIN_SKILLS[turn.ordinal % PLAIN_SKILLS.length];
    assertExists(chosen, "an announcement names a skill");
    assert(chosen.id > 0, "and states the id the client would have sent");
    return chosen;
}

/** Health moving outside a blow, stated on the combatant it happened to. */
function encodeHealthChange(
    combatant: FabricatedCombatant,
    parameters: readonly MessageParameter[],
): string {
    assert(parameters.length > 0, "a movement of health states the key it arrived on");
    assert(combatant.id > 0, "and the combatant it happened to");
    return encodeMessage(encodeSide(combatant), null, parameters);
}

/**
 * A figure taken off somebody, and the message stating it. ⚠️ **The take and the message are one
 * step.** A second take before the first message is composed states the first figure against the
 * health the second left, and the panel reads a percentage that never stood.
 */
function addHealthTaken(
    turn: FabricatedTurn,
    messages: string[],
    combatant: FabricatedCombatant,
    key: string,
    figure: number,
): void {
    assert(figure > 0, "a figure taken is composed from a base above nothing");
    const moved = removeHealth(combatant, calculateScaled(turn.shape, figure));
    const stated = encodeMovedHealth(combatant, key, moved);
    if (stated !== null) messages.push(stated);
}

/** The same the other way, and one step for the same reason. */
function addHealthGiven(
    turn: FabricatedTurn,
    messages: string[],
    combatant: FabricatedCombatant,
    key: string,
    figure: number,
): void {
    assert(figure > 0, "a figure given is composed from a base above nothing");
    const moved = addHealth(combatant, calculateScaled(turn.shape, figure));
    const stated = encodeMovedHealth(combatant, key, moved);
    if (stated !== null) messages.push(stated);
}

/** A movement of health, or nothing where the figure came out at nothing. */
function encodeMovedHealth(
    combatant: FabricatedCombatant,
    key: string,
    moved: number,
): string | null {
    assert(moved >= 0, "a figure moved is never below nothing");
    assert(key.length > 0, "and names the key it arrived on");
    if (moved === 0) return null;
    return encodeHealthChange(combatant, [encodeFigure(key, moved)]);
}

/**
 * The ally with the most room. ⚠️ **A heal of nothing is not a heal** — zero is a measurement
 * (**E6**), and a script that restores nothing to somebody already full states that a bonus fired
 * and moved no health, which is a reading the panel is right to refuse. Null where the whole side
 * is at full health, and the caller throws a blow instead.
 */
function lookupHurtAlly(turn: FabricatedTurn): FabricatedCombatant | null {
    assert(turn.side.length > 0, "an ally is looked for on a side with somebody on it");
    let hurt: FabricatedCombatant | null = null;
    for (const ally of turn.side) {
        if (ally.health >= ally.healthMaximum) continue;
        if (hurt === null) hurt = ally;
        else if (ally.healthMaximum - ally.health > hurt.healthMaximum - hurt.health) hurt = ally;
    }
    if (hurt !== null) assert(hurt.health < hurt.healthMaximum, "an ally that is healed has room");
    return hurt;
}

/** The file, marked three ways so nobody reads it as a recording. */
export function encodeFabricatedFight(fight: FabricatedFight, version: string): string {
    assert(fight.calls.length > 0, "a file is written from a fight that carries calls");
    assert(version.length > 0, "and by a version of the tool that wrote it");
    const written = encodeJson({
        [FILE_FIELD.formatVersion]: FILE_FORMAT_VERSION,
        [FABRICATION_FIELDS.isFabricated]: true,
        [FABRICATION_FIELDS.fabricatedBy]: `${TOOL_NAME} ${version}`,
        [FABRICATION_FIELDS.fabricationScript]: FABRICATION_SCRIPT,
        [FABRICATION_FIELDS.fabricatedShape]: formatFabricationShape(fight.shape),
        [FILE_FIELD.addOnVersion]: version,
        [FILE_FIELD.capturedAt]: FABRICATED_AT,
        [FILE_FIELD.world]: FABRICATED_WORLD,
        [FILE_FIELD.margonemClientBuild]: null,
        [FILE_FIELD.userAgent]: null,
        [FILE_FIELD.droppedCalls]: 0,
        [FILE_FIELD.isTruncated]: false,
        [FILE_FIELD.calls]: fight.calls.map((call) => ({
            [FILE_FIELD.index]: call.index,
            [FILE_FIELD.payload]: call.payload,
            [FILE_FIELD.messages]: call.messages,
            [FILE_FIELD.combatantsBefore]: call.combatantsBefore,
            [FILE_FIELD.combatantsAfter]: call.combatantsAfter,
        })),
    }, INDENT_SPACES);
    if (written instanceof Error) {
        throw new FabricatedFightError(`a fabricated fight this tool cannot write as JSON`, {
            cause: written,
        });
    }
    return written;
}

/**
 * Refused outside `fabricated/`: the one outcome that must never happen is a file in evidence. The
 * path is normalised first, so `fabricated/../captures/` is read as where it leads.
 */
export function isFabricatedPath(path: string): boolean {
    assert(path.length > 0, "a path that is asked about says something");
    const normalised = normalize(path);
    assert(normalised.length > 0, "and still says something once normalised");
    return normalised.startsWith(`${FABRICATED_DIRECTORY}${PATH_SEPARATOR}`);
}

function writeFabricatedFight(path: string, text: string): void {
    assert(text.length > 0, "a file that is written carries something");
    if (!isFabricatedPath(path)) {
        throw new FabricatedFightError(`${path} is outside ${FABRICATED_DIRECTORY}/`);
    }
    if (!path.endsWith(RECORDING_SUFFIX)) {
        throw new FabricatedFightError(`${path} is not named as the file a reader opens it as`);
    }
    const written = errors.attempt(() => {
        Deno.mkdirSync(FABRICATED_DIRECTORY, { recursive: true });
        Deno.writeTextFileSync(normalize(path), text);
    });
    if (written instanceof Error) {
        throw new FabricatedFightError(`${path} is not a file this tool can write`, {
            cause: written,
        });
    }
}

/** A flag as it was written down, or the default where it was not. Refused unless a number. */
function readShapeFlag(stated: string | null, fallback: number, flag: string): number {
    if (stated === null) return fallback;
    const asked = parseInteger(stated);
    if (asked === null) {
        refuseCommandLine(COMMAND_LINE, new CommandLineError(`--${flag} ${stated} is no number`));
    }
    return asked;
}

function readEndingFlag(stated: string | null): FabricationEnding {
    if (stated === null) return FABRICATION_ENDING.settled;
    if (isOneOf(FABRICATION_ENDINGS, stated)) return stated;
    throw new FabricatedFightError(
        `--${FABRICATE_FLAG.ending} ${stated} is none of ${FABRICATION_ENDINGS.join(", ")}`,
    );
}

/**
 * Whom a mid-fight payload states: the three the turn named, everybody carrying a mask, and
 * everybody whose mask this round cleared. The client sends the volatile subset rather than the
 * whole cast, and a mask that goes unstated is a status the panel would still see standing after
 * the script cleared it.
 */
export function lookupStatedCombatants(
    combatants: readonly FabricatedCombatant[],
    round: number,
    namedIds: readonly number[],
): FabricatedCombatant[] {
    assert(round >= 0, "a round is never below the first");
    const named = new Set(namedIds);
    const stated = combatants.filter((combatant) => {
        if (named.has(combatant.id)) return true;
        if (combatant.statusMask !== 0) return true;
        // A mask set by the script clears at a round past the first, never at the default nought.
        if (combatant.statusClearsAtRound === 0) return false;
        return combatant.statusClearsAtRound === round;
    });
    assert(stated.length > 0, "a payload states somebody");
    assert(stated.length <= combatants.length, "and no more than the cast it was built from");
    return stated;
}

/** True where the envelope wears either mark a fabricated fight carries in its file. */
export function isFabricatedEnvelope(document: unknown): boolean {
    if (!isRecord(document)) return false;
    if (document[FABRICATION_FIELDS.isFabricated] === true) return true;
    return document[FILE_FIELD.world] === FABRICATED_WORLD;
}

if (import.meta.main) {
    const line = readCommandLine(COMMAND_LINE);
    const shape = requireFabricationShape(
        readShapeFlag(
            getCommandFlagValue(line, FABRICATE_FLAG.perSide),
            PER_SIDE_DEFAULT,
            FABRICATE_FLAG.perSide,
        ),
        readShapeFlag(
            getCommandFlagValue(line, FABRICATE_FLAG.rounds),
            ROUNDS_DEFAULT,
            FABRICATE_FLAG.rounds,
        ),
        readShapeFlag(
            getCommandFlagValue(line, FABRICATE_FLAG.level),
            LEVEL_DEFAULT,
            FABRICATE_FLAG.level,
        ),
        readEndingFlag(getCommandFlagValue(line, FABRICATE_FLAG.ending)),
        hasCommandFlag(line, FABRICATE_FLAG.closingShouts),
    );
    const asked = getCommandFlagValue(line, FABRICATE_FLAG.out);
    // A shape nobody named a path for would land on the default one and take the fight already
    // there with it, which is the one mistake a run of this tool can make that costs work.
    if (asked === null) {
        const isDefault =
            formatFabricationShape(shape) === formatFabricationShape(requireFabricationShape());
        if (!isDefault) {
            refuseCommandLine(
                COMMAND_LINE,
                new CommandLineError(`--${FABRICATE_FLAG.out} names a shape past the default`),
            );
        }
    }
    const path = asked ?? OUTPUT_DEFAULT;
    const fight = createFabricatedFight(shape);
    writeFabricatedFight(path, encodeFabricatedFight(fight, readDevelopmentVersion()));
    const messages = fight.calls.reduce((sum, call) => sum + call.messages.length, 0);
    console.log(path);
    console.log(
        `${fight.combatants.length} combatants, ${shape.perSide} a side, every one a player,` +
            ` levels ${shape.level} upwards`,
    );
    console.log(`${fight.calls.length} calls, ${messages} messages`);
    console.log(`${fight.actsReached} of ${ACTS.length} scripted acts reached`);
}
