/**
 * The panel's tokens, the classes its rules select, and the stylesheet built out of both.
 *
 * A class is spelled here and imported by the file that wears it: when two spellings drift the
 * failure is an unstyled row rather than anything a compiler sees.
 *
 * `DESIGN.md` owns what these values are for; this file owns what they are.
 */

import { clampNumber } from "#/libs/number-range.ts";
import { formatDecimal } from "#/libs/number-text.ts";
import type { VocabularyWord } from "#/libs/vocabulary.ts";
import {
    PANEL_WINDOW,
    type PanelWindow,
    TYPE_STEP,
    TYPE_STEPS,
    type TypeStep,
} from "./panel-choice.ts";
import { type Colour, formatColour, SIGNAL } from "./panel-palette.ts";
import { RANKING_ROWS } from "./panel-content.ts";
import {
    type GlyphInk,
    MARK_SHAPE,
    MARK_TONE,
    type MarkShape,
    type MarkTone,
    type TurnPartTone,
} from "./panel-details.ts";

/**
 * What follows the type: every length the sheet and the panel spend that a step of type moves.
 * Each step is its own row of measurements, never another row scaled (ADR 0013): a ring of nine
 * pixels carries no letter although the ratio says it would (`develop ADR 0092`).
 */
export interface TypeTokens {
    fontPixels: number;
    /**
     * Whole pixels: a fractional line box puts every box under it off the grid. `develop ADR 0015`.
     */
    lineHeightPixels: number;
    lineHeightTitlePixels: number;
    /** The one smaller type: the place, an outcome, a section's heading. */
    fontSmallPixels: number;
    /** What a row carries over its line, less the drop, is even: its ink lands mid-row. */
    rowHeightPixels: number;
    /** Two digits and a stop, which every rank up to `COMBATANTS_MAXIMUM` fits in. */
    rankWidthPixels: number;
    /** A dot small enough that four of them and a figure fit the window's own width. */
    pipSizePixels: number;
    /**
     * The least a shout's name is drawn at, so a long nickname on the same row cannot erase it:
     * the two shouts differ from their first letter, so this shows enough of either to say which.
     */
    castWidthPixelsMinimum: number;
    /** The caveat mark's ring, across and down: even, so the letter drawn in it lands mid-ring. */
    markSizePixels: number;
    meterWidthPixels: number;
    /**
     * How wide a card may stand — **a maximum and not a width**. The card is drawn at `max-content`
     * and this clamps it, so one saying two words is as wide as two words, and a ranking card fills
     * the bound. What that was measured to cost is `develop ADR 0091`'s, and the widths a browser
     * really draws are `tests/e2e/panel-card.spec.ts`'s.
     */
    cardWidthPixelsMaximum: number;
    /**
     * The window beside the panel. Narrower than the panel because it carries a name and a figure
     * and never a rank or a share, and it is the second thing standing over somebody else's game.
     */
    helperWidthPixels: number;
    /**
     * The details window a kept fight opens (ADR 0058), as large as the browser window allows and
     * never larger, and the inspector standing at its right.
     */
    detailsWidthPixels: number;
    detailsHeightPixels: number;
    inspectorWidthPixels: number;
}

/** How many columns a card stands in: one, or two where one stands too tall (ADR 0033). */
export type CardColumns = 1 | 2;

/** What a bar control draws, which is a shape and never its glyph (ADR 0036). */
export const BAR_ICON = {
    details: "details",
    options: "options",
    shelf: "shelf",
    save: "save",
    fold: "fold",
    unfold: "unfold",
} as const;
export type BarIcon = VocabularyWord<typeof BAR_ICON>;
/** The part an element of the details window plays in what it centres on: none, where it plays none. */
export const FOCUS_ROLE = {
    none: "",
    person: "person",
    source: "source",
    target: "target",
} as const;
export type FocusRole = VocabularyWord<typeof FOCUS_ROLE>;

export const SURFACE = {
    panel: [0x0f, 0x16, 0x1d],
    raised: [0x17, 0x1e, 0x25],
    track: [0x1b, 0x23, 0x2a],
    border: [0x23, 0x2b, 0x33],
} as const;

export const TEXT = {
    plain: [0xe3, 0xe7, 0xea],
    quiet: [0x97, 0x9f, 0xa8],
    inkDark: [0x0d, 0x13, 0x19],
    inkLight: [0xff, 0xff, 0xff],
} as const;

/**
 * A region a reader meets before the panel's contents carries the `MargoMeter-` prefix; what sits
 * inside a region does not, because the game's stylesheet cannot reach behind the root.
 */
export const CLASS = {
    title: "MargoMeter-titlebar",
    control: "titlebar-button",
    /** The first control on the bar, which pushes every control after it to the far end. */
    controlLead: "titlebar-lead",
    controlDetails: "titlebar-details",
    frame: "MargoMeter-body",
    folded: "folded",
    meter: "meter",
    slot: "slot",
    header: "header",
    headerLine: "header-line",
    headerPlace: "header-place",
    headerPlaceName: "header-place-name",
    headerPlaceTile: "header-place-tile",
    headerOutcome: "header-outcome",
    /** The ink of the side that took the fight, on the header's word and on a shelf row's letter. */
    outcomeWon: "outcome-won",
    outcomeLost: "outcome-lost",
    strips: "strips",
    stripsGap: "strips-gap",
    strip: "strip",
    stripCurrent: "selected",
    crumb: "crumb",
    crumbBack: "crumb-back",
    crumbHere: "crumb-here",
    /** One question of the options: a heading, then its answers in the shape they need. */
    optionsQuestion: "options-question",
    optionsHeading: "options-heading",
    optionsSteps: "options-steps",
    options: "options",
    optionsStep: "options-step",
    optionsWindow: "options-window",
    optionsWindowName: "options-window-name",
    optionsWindowState: "options-window-state",
    optionsWindowOwn: "options-window-own",
    optionsReset: "options-reset",
    optionsAnswer: "options-answer",
    optionsMeaning: "options-meaning",
    optionsVersion: "options-version",
    list: "list",
    listWaiting: "list-waiting",
    section: "section-heading",
    sectionWords: "section-words",
    row: "row",
    rowDrillable: "drillable",
    rowLeaf: "leaf",
    rowRank: "row-rank",
    rowTime: "row-time",
    rowName: "row-name",
    rowSize: "row-size",
    rowChosen: "chosen",
    rowApart: "apart",
    rowPin: "row-pin",
    rowPinSet: "pinned",
    rowValue: "row-value",
    rowOutcome: "row-outcome",
    /** A kept fight that no longer reads: its row opens nothing and says so in its last cell. */
    rowUnread: "unread",
    rowShare: "row-share",
    rowSuspect: "row-suspect",
    rowCaveat: "row-caveat",
    rowTurn: "row-turn",
    rowSide: "row-side",
    bar: "bar",
    barCap: "bar-cap",
    /** Worn by every cell that carries a figure, wherever in the panel it stands. */
    figure: "figure",
    pinned: "pinned-region",
    /** The section under the pinned rows: what the screen's own count holds and no row does. */
    outside: "outside-region",
    empty: "empty",
    undrawn: "undrawn",
    suspicions: "suspicions",
    suspicion: "suspicion",
    defects: "defects",
    defect: "defect",
    sides: "MargoMeter-sides",
    sidesLine: "sides",
    sidesLabel: "sides-label",
    sidesSpare: "sides-spare",
    sidesTrack: "sides-track",
    sidesOurs: "sides-ours",
    sidesTheirs: "sides-theirs",
    sidesNobody: "sides-nobody",
    card: "MargoMeter-card",
    cardHidden: "card-hidden",
    /** A card too tall for the window in one column, drawn in two (ADR 0033). */
    cardWide: "card-wide",
    cardColumns: "card-columns",
    cardColumn: "card-column",
    cardName: "card-name",
    cardSubtitle: "card-subtitle",
    cardGroup: "card-group",
    cardHeading: "card-heading",
    cardLine: "card-line",
    cardStrong: "card-strong",
    cardSub: "card-sub",
    cardLabel: "card-label",
    cardCaveat: "card-caveat",
    cardValue: "card-value",
    /** A sentence rather than a column, so the placement counts it as wrapping. */
    cardNote: "card-note",
    cardSuspect: "card-suspect",
    cardDefect: "card-defect",
    /** How the fight a card is about went, after its headcount. */
    cardOutcome: "card-outcome",
    /** The sentence's own, and never `cardCaveat` — that one is the glyph cell beside a figure. */
    cardCaveatNote: "card-caveat-note",
    /** The helper: its own bar, its own body, and the rows under each heading. */
    helper: "MargoMeter-helper",
    helperBar: "helper-bar",
    helperBody: "helper-body",
    helperFolded: "helper-folded",
    /** A row nested under the one above it, whoever stands in either. */
    helperUnder: "helper-under",
    /** The shout a holder is holding somebody with, drawn on their row (`develop ADR 0097`). */
    helperCast: "helper-cast",
    /** The row that carries one, which is the only row where the name gives way last. */
    helperHolding: "helper-holding",
    helperPips: "helper-pips",
    helperPip: "helper-pip",
    helperPipLit: "helper-pip-lit",
    /** The corner a window is sized by, in either window (ADR 0013). */
    sizeGrip: "size-grip",
    /** The details window a kept fight opens (ADR 0058), and everything inside it. */
    details: "MargoMeter-details",
    detailsHidden: "details-hidden",
    detailsStanding: "details-standing",
    detailsOpen: "details-open",
    detailsBar: "details-bar",
    detailsTitle: "details-title",
    detailsSubtitle: "details-subtitle",
    detailsTabs: "details-tabs",
    detailsControl: "details-control",
    detailsChosen: "details-chosen",
    detailsClose: "details-close",
    detailsOptions: "details-options",
    detailsOptionsView: "details-options-view",
    detailsBody: "details-body",
    detailsMain: "details-main",
    detailsInspector: "details-inspector",
    detailsReadout: "details-readout",
    detailsBlock: "details-block",
    detailsHeading: "details-heading",
    detailsQuiet: "details-quiet",
    detailsControls: "details-controls",
    detailsTiles: "details-tiles",
    detailsTile: "details-tile",
    detailsFigure: "details-figure",
    detailsChart: "details-chart",
    detailsAxis: "details-axis",
    detailsTick: "details-tick",
    detailsColumn: "details-column",
    detailsColumns: "details-columns",
    detailsRow: "details-row",
    detailsRowHeading: "details-row-heading",
    detailsRowIndented: "details-row-indented",
    detailsRowTall: "details-row-tall",
    detailsRowThin: "details-row-thin",
    detailsRowBare: "details-row-bare",
    detailsChooser: "details-chooser",
    detailsChooserLabel: "details-chooser-label",
    /** A row drawing one figure as a line a person, and each of those lines. */
    detailsRowPlot: "details-row-plot",
    detailsSeries: "details-series",
    detailsLabel: "details-label",
    detailsTrack: "details-track",
    detailsMark: "details-mark",
    detailsPin: "details-pin",
    detailsList: "details-list",
    detailsListRow: "details-list-row",
    detailsLegend: "details-legend",
    /** A run of the key under the word of the rows it keys, and that word. */
    detailsLegendGroup: "details-legend-group",
    detailsLegendHeading: "details-legend-heading",
    /** The room an entry's sign stands in, so every word stands as far from its sign. */
    detailsLegendSlot: "details-legend-slot",
    /** A person's line in the key, whole for the reader's side and broken for the other. */
    detailsLegendLine: "details-legend-line",
    detailsLegendBroken: "details-legend-broken",
    detailsNote: "details-note",
    detailsFacts: "details-facts",
    detailsFactNote: "details-fact-note",
    detailsPress: "details-press",
    /** The cell of a list row that takes the room left, and gives way first. */
    detailsGrow: "details-grow",
    /** The line of turns over every tab, and the ranking's table under it. */
    detailsLine: "details-line",
    detailsTable: "details-table",
    detailsTableCompact: "details-table-compact",
    detailsTableRow: "details-table-row",
    detailsTableHead: "details-table-head",
    detailsTableHeading: "details-table-heading",
    detailsTableApart: "details-table-apart",
    detailsTableName: "details-table-name",
    detailsTableCell: "details-table-cell",
    detailsAdded: "details-added",
    detailsFallen: "details-fallen",
    /** The log of turns: a row a turn, its cells, and what its parts say happened. */
    detailsLog: "details-log",
    detailsLogRow: "details-log-row",
    detailsLogLost: "details-log-lost",
    detailsLogOpener: "details-log-opener",
    detailsLogOwn: "details-log-own",
    detailsLogWhat: "details-log-what",
    detailsLogParts: "details-log-parts",
    detailsLogMore: "details-log-more",
    /** A part of a log row past its edge, which the row's count says instead. */
    detailsLogHidden: "details-log-hidden",
    detailsPartDamage: "details-part-damage",
    detailsPartHeal: "details-part-heal",
    detailsPartCritical: "details-part-critical",
    detailsPartBonus: "details-part-bonus",
    detailsPartStatus: "details-part-status",
    detailsPartDeath: "details-part-death",
    /** The card over a row of the log, telling the whole turn, and the class that shows it. */
    detailsTip: "details-tip",
    detailsTipShown: "details-tip-shown",
    /** A ranking the inspector keeps for a figure nobody points at. */
    detailsSectionHidden: "details-section-hidden",
} as const;

/**
 * What the details window centres on, written onto it with no frame: the window says whether it
 * centres on anything, and each element that can be centred on says what part it plays.
 */
export const DETAILS_FOCUS = {
    window: "data-details-focus",
    element: "data-details-focused",
} as const;

/**
 * The least a target stands across and down: WCAG 2.2's 2.5.8, Target Size (Minimum), read
 * 2026-10-11. A row of every step clears it, and so does every control (ADR 0053).
 */
export const TARGET_PIXELS_MINIMUM = 24;

export const SPACE_PIXELS = {
    half: 2,
    small: 4,
    regionDown: 5,
    regionAcross: 7,
    wide: 8,
} as const;
/** The tallest the meter stands, as a share of the browser window's height. */
export const METER_HEIGHT_VIEWPORT_PERCENT_MAXIMUM = 66;

export const PLACE = {
    insetPixels: 8,
    /**
     * The host against the game's own page, and nothing inside the root: the game's interface
     * layer, won by standing after it in `body`, and under every window of theirs —
     * `develop ADR 0114`.
     */
    layer: "10",
    /**
     * The host while a details window is open, over every layer the game opens a window, a menu
     * or an alert on, and under its captcha at 25, which a player must never lose under a window
     * of ours (ADR 0059, on `develop ADR 0114`'s reading of 2026-09-23).
     */
    detailsLayer: "24",
} as const;

/**
 * What stands over what **inside** the root, where three things overlap and the order is a
 * decision: the window beside the panel may be dragged over the panel, and the card stands over
 * both. A card is the one thing a reader asked for by pointing, so nothing they did not point at
 * covers it. The frame takes no layer of its own and sits under both.
 */
export const LAYER = {
    /** A section's heading over the rows scrolling under it, and the size grip over the list. */
    section: "1",
    grip: "1",
    helper: "2",
    /** The details window stands over both windows and under the card a hint opens over it. */
    details: "3",
    card: "4",
    /** Inside the details window, over its chart's marks and pins. */
    tip: "4",
} as const;

/**
 * One row per step, at 12, 13 and 14px (ADR 0054), measured in Chrome 154 through this sheet, the
 * method first reproducing the 11px row it was taken on. The rank cell is `20.` plus its 4px of
 * air, rounded up: 19.09px, 20.69 and 22.27. The cast floor is the whole of `Wyzywa`: 49.33px,
 * 53.44 and 57.55. The ring is even, because an odd one sets its letter off the half pixel (ADR
 * 0036), and never under twelve, where it reads as a speck beside a figure. The panels at 12 and
 * 13px are the widths those sizes were drawn at; the 14px one gives a name the room the 13px one
 * does, its rank, figure and share standing 160.38px against 150.86 over the browser suite's
 * recording on 2026-10-11. The bar asks less than any of them (ADR 0055). The card's bound and the
 * window beside are ADR 0013's at 12 and 13px; at 14px, its 250 and 210 at 11px, scaled and made
 * even.
 * The details window is the round's drawing at 13px, 1360 by 980 with a 330-pixel inspector
 * (`design/szczegoly/`, 2026-12-08), and at the other two steps those scaled by the type, made even.
 */
export const TYPE_TOKENS: { readonly [Step in TypeStep]: TypeTokens } = {
    [TYPE_STEP.small]: {
        fontPixels: 12,
        lineHeightPixels: 16,
        lineHeightTitlePixels: 14,
        fontSmallPixels: 11,
        rowHeightPixels: 25,
        rankWidthPixels: 24,
        pipSizePixels: 5,
        castWidthPixelsMinimum: 50,
        markSizePixels: 12,
        meterWidthPixels: 274,
        cardWidthPixelsMaximum: 272,
        helperWidthPixels: 228,
        detailsWidthPixels: 1256,
        detailsHeightPixels: 904,
        inspectorWidthPixels: 304,
    },
    [TYPE_STEP.medium]: {
        fontPixels: 13,
        lineHeightPixels: 18,
        lineHeightTitlePixels: 15,
        fontSmallPixels: 12,
        rowHeightPixels: 27,
        rankWidthPixels: 25,
        pipSizePixels: 6,
        castWidthPixelsMinimum: 54,
        markSizePixels: 12,
        meterWidthPixels: 306,
        cardWidthPixelsMaximum: 296,
        helperWidthPixels: 248,
        detailsWidthPixels: 1360,
        detailsHeightPixels: 980,
        inspectorWidthPixels: 330,
    },
    [TYPE_STEP.large]: {
        fontPixels: 14,
        lineHeightPixels: 20,
        lineHeightTitlePixels: 16,
        fontSmallPixels: 13,
        rowHeightPixels: 29,
        rankWidthPixels: 27,
        pipSizePixels: 6,
        castWidthPixelsMinimum: 58,
        markSizePixels: 14,
        meterWidthPixels: 316,
        cardWidthPixelsMaximum: 318,
        helperWidthPixels: 268,
        detailsWidthPixels: 1464,
        detailsHeightPixels: 1056,
        inspectorWidthPixels: 356,
    },
};

export const SHAPE = {
    radiusPixels: 8,
    radiusSmallPixels: 3,
    windowShadow: "0 6px 20px rgb(0 0 0 / 55%)",
} as const;

/**
 * What a row carries over its contents and not under, so its ink lands even. `develop ADR 0015`.
 */
const ROW_INK_DROP_PIXELS = 1;
const BAR_TINT = 0.55;
/**
 * A figure's column of the ranking's table, in letters of the body type: its widest heading,
 * „Leczenie otrzymane”, ran 121px at 13px in Chrome 154 over Hildur (2026-12-09), and the arrow
 * of the column sorted by stands after it.
 */
const TABLE_CELL_WIDTH_LETTERS = 12;
/** Wide enough for the longest column of the bonuses tab, "w obrębie strony". */
const TABLE_CELL_COMPACT_WIDTH_LETTERS = 9;
/**
 * The log's cells around its parts, in letters of the body type, so the parts start in a column:
 * `jej tura 37` wants six, and so does `+12 więcej`. Measured at 13px in Chrome 154 over Amaimon
 * (2026-12-10), they leave the parts 478px of a 1360px window, where one part runs to 179px.
 */
const LOG_OPENER_WIDTH_LETTERS = 13;
const LOG_OWN_WIDTH_LETTERS = 6;
const LOG_WHAT_WIDTH_LETTERS = 13;
const LOG_MORE_WIDTH_LETTERS = 6;
/** The class a part of a log row wears for what it says happened. */
export const TURN_PART_CLASSES: Readonly<Record<TurnPartTone, string>> = {
    damage: CLASS.detailsPartDamage,
    heal: CLASS.detailsPartHeal,
    critical: CLASS.detailsPartCritical,
    death: CLASS.detailsPartDeath,
    bonus: CLASS.detailsPartBonus,
    status: CLASS.detailsPartStatus,
};
/** The class a sign of the key wears, so it stands in the ink it has where it is drawn. */
export const GLYPH_INK_CLASSES: Readonly<Record<GlyphInk, string>> = {
    ...TURN_PART_CLASSES,
    added: CLASS.detailsAdded,
    plain: "",
};
/**
 * How high a lost turn stands, against a taken one's whole band and half-row tick: low enough that
 * the stub reads as a turn that did not happen in a column a few pixels wide.
 */
const LOST_HEIGHT_PERCENT = 35;
const LOST_TICK_HEIGHT_PERCENT = 20;
/** How many rows a line a person stands over: eleven lines at a row each, and air above them. */
const PLOT_ROWS = 14;
/**
 * A person's line the centre does not touch. A line prints no word, so the contrast a faded word
 * would fall under binds nothing here, and a quiet ink of one grey would erase who each line is.
 */
const SERIES_RECEDED = 0.2;
/** The units a line is drawn in, across and down, near the plot's own shape so a break stays one. */
const PLOT_UNITS_ACROSS = 1000;
const PLOT_UNITS_DOWN = 400;
const PLOT_STROKE_PIXELS = 2;
const PERCENT_WHOLE = 100;
const PLOT_BREAK_UNITS = "8 5";
/**
 * Pure black, and only ever as a mask. A `mask-image` reads alpha and throws the hue away, so
 * this is not a colour anybody sees — it is the opaque end of a gradient, named because a raw hex
 * in a rule is a bug and an exception nobody can see the edge of is how the next one gets written.
 */
const MASK_INK: Colour = [0x00, 0x00, 0x00];
const HEADING_TINT = 0.85;
const CHANNEL_VALUE_MAXIMUM = 255;
/** The sRGB transfer function and the channel weights, as WCAG states them. */
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722];
const LOW_CHANNEL = 0.03928;
const LOW_SLOPE = 12.92;
const CHANNEL_OFFSET = 0.055;
const CHANNEL_EXPONENT = 2.4;
const LUMINANCE_OFFSET = 0.05;

const VARIABLE_PREFIX = "--MargoMeter-";
/** How far the card over a turn is turned back off the pointer, in its own size, across and down. */
export const TIP_VARIABLES = {
    across: `${VARIABLE_PREFIX}tip-across`,
    down: `${VARIABLE_PREFIX}tip-down`,
} as const;
/** What a list stands at where it writes no rows of its own: the ranking's height. */
const ROWS_BY_DEFAULT = RANKING_ROWS;
const FONT_STACK = "system-ui, sans-serif";
/** What a border costs the box it is on, at the one width this panel draws one. */
const RULE_WIDTH_PIXELS = 1;
const SIDES_TRACK_HEIGHT_PIXELS = SPACE_PIXELS.small;
/** The side's edge on a row: `DESIGN.md`'s two-pixel rule. */
const ROW_SIDE_WIDTH_PIXELS = 2;
/** One stripe of the mask a row standing apart wears; the gap after it is as wide again. */
const MASK_STRIPE_PIXELS = 4;
const DETAILS_SHAPE_PREFIX = "details-shape-";
const DETAILS_TONE_PREFIX = "details-tone-";
/** Every heading the panel draws stands its letters apart by the same; the title by less. */
const HEADING_LETTER_SPACING_EM = 0.08;
const TITLE_LETTER_SPACING_EM = 0.06;
/** The profession's cap on a row's left edge, which the chosen row's inset is drawn over. */
const CAP_WIDTH_PIXELS = 3;
/**
 * The caveat mark's letter, drawn as a dot over a stem rather than spelled: the clear pixel between
 * it and the ring above and below, the gap between dot and stem, and the stem's width, which the
 * dot is as tall as. The stem is even because the ring is, so it stands on whole pixels (ADR 0036).
 */
const CAVEAT_LETTER = {
    clearPixels: 1,
    gapPixels: 1,
    stemWidthPixels: 2,
} as const;
/**
 * Each bar icon as the inside of an SVG on a ten-unit square, laid out about its middle: a glyph's
 * ink stands where its face puts it, and the save arrow's stood two pixels under its box's middle
 * at every device scale (ADR 0036). The gear's teeth are eight spokes, a quarter-turn apart by two.
 */
const BAR_ICON_DRAWINGS: { readonly [Icon in BarIcon]: string } = {
    [BAR_ICON.options]: "<circle cx='5' cy='5' r='2.4' stroke-width='1.4'/>" +
        "<path stroke-width='1.6' d='M8.2 5L9.6 5M7.26 7.26L8.25 8.25M5 8.2L5 9.6M2.74 7.26L1.75 " +
        "8.25M1.8 5L0.4 5M2.74 2.74L1.75 1.75M5 1.8L5 0.4M7.26 2.74L8.25 1.75'/>",
    [BAR_ICON.details]: "<path stroke-width='1.2' d='M1 9H9M2.6 8V5.4M5 8V1.6M7.4 8V3.6'/>",
    [BAR_ICON.shelf]: "<path stroke-width='1.2' d='M1 2H9M1 5H9M1 8H9'/>",
    [BAR_ICON.save]: "<path stroke-width='1.2' d='M5 1V6.6M2.4 4.2L5 6.8L7.6 4.2M1 9H9'/>",
    [BAR_ICON.fold]: "<path stroke-width='1.2' d='M1 5H9'/>",
    [BAR_ICON.unfold]: "<path stroke-width='1.2' d='M1 5H9M5 1V9'/>",
};
const BAR_ICONS = Object.values(BAR_ICON);
/** The air between a bar icon and its control's rule, above and below. */
const BAR_ICON_INSET_PIXELS = 2;
/**
 * The pin's star on the bar icons' ten-unit square, its frame about the middle: five points, the
 * inner ones at cos 72° over cos 36° of the outer, which stand 4.5 from a centre set 0.43 low,
 * because the star's foot is at sin 54° of its reach and its top at the whole of it (ADR 0057).
 */
const PIN_STAR_PATH = "M5 0.93L6.01 4.04H9.28L6.63 5.96L7.65 9.07L5 7.15L2.35 9.07L3.37 5.96" +
    "L0.72 4.04H3.99Z";
/** The air between the pin's star and its row's edge, above and below. */
const PIN_INSET_PIXELS = 6;
/**
 * The suspect mark's triangle on the ten-unit square, its frame about the middle, and the `!`
 * standing in it. Drawn rather than spelled: a face's `⚠` stood two pixels left of its ground's
 * middle, with the trailing space and the padding inside the ground, in Chrome 154 on 2026-12-11
 * at every step (ADR 0067).
 */
const SUSPECT_MARK_DRAWING = "<path stroke-width='1' stroke-linejoin='round' " +
    "d='M5 1.2L9.3 8.8H0.7Z'/>" +
    "<path stroke-width='1.1' stroke-linecap='round' d='M5 3.9V6.1M5 7.55V7.6'/>";
/** The air between the suspect mark's triangle and its ground's edge, on every side. */
const SUSPECT_MARK_INSET_PIXELS = 1;
/**
 * The corner a window is sized by, drawn inside the window's own corner. Inside, because a box
 * standing past the window is overflow the window then reports, measured in Chrome 154 on
 * 2026-09-28; and at twelve it covers the air under the sides' figures at the panel's foot, and in
 * the window beside it the stripe and the air at the side of the last row, and no figure.
 */
export const SIZE_GRIP = {
    sizePixels: 12,
} as const;
/**
 * What a sized meter states beside its size, and what the sheet reads to lay it out that way: its
 * list starts from nothing and keeps a few rows, and its ceiling is the browser window's alone.
 */
const SIZED_METER_VARIABLES = {
    listBasis: "--MargoMeter-list-basis",
    listRowsLeast: "--MargoMeter-list-rows-least",
    share: "--MargoMeter-meter-share",
} as const;
const LIST_ROWS_SIZED_MINIMUM = 3;

/** Where a window's size is written, on the window, and read by the sheet with a fallback. */
export const SIZE_VARIABLES: {
    readonly [Window in PanelWindow]: { readonly width: string; readonly height: string };
} = {
    [PANEL_WINDOW.meter]: {
        width: "--MargoMeter-meter-width",
        height: "--MargoMeter-meter-height",
    },
    [PANEL_WINDOW.helper]: {
        width: "--MargoMeter-helper-width",
        height: "--MargoMeter-helper-height",
    },
};
/** Where a window's top is written. One each: a shared one has the second move the first's top. */
export const TOP_VARIABLES: { readonly [Window in PanelWindow]: string } = {
    [PANEL_WINDOW.meter]: "--MargoMeter-meter-top",
    [PANEL_WINDOW.helper]: "--MargoMeter-helper-top",
};
/** How many rows a list stands, written on the list. */
export const ROWS_VARIABLE = "--MargoMeter-rows";
/** Where a card is placed, written on the card, which is the one kind the reset leaves standing. */
export const CARD_VARIABLES = {
    top: "--MargoMeter-card-top",
    left: "--MargoMeter-card-left",
    right: "--MargoMeter-card-right",
    height: "--MargoMeter-card-height",
} as const;

/**
 * A press that leaves text selected behind it is an accident, which is why the bar and the
 * strips refuse one too. Safari has never shipped `user-select` unprefixed
 * (`docs/browser-support.md`), so both spellings stand.
 */
const NO_SELECTION = "-webkit-user-select:none;user-select:none;";

/**
 * **No production caller**: this and the two bar readings below are what hold `DESIGN.md`'s
 * contrast floor, measured by `tests/ui/panel-look.test.ts` over the tokens and the palette.
 */
export function calculateContrastRatio(ink: Colour, ground: Colour): number {
    const bright = Math.max(calculateLuminance(ink), calculateLuminance(ground));
    const dim = Math.min(calculateLuminance(ink), calculateLuminance(ground));
    return (bright + LUMINANCE_OFFSET) / (dim + LUMINANCE_OFFSET);
}

function calculateLuminance(colour: Colour): number {
    let luminance = 0;
    for (const [channelIndex, channel] of colour.entries()) {
        const share = channel / CHANNEL_VALUE_MAXIMUM;
        const linear = share <= LOW_CHANNEL
            ? share / LOW_SLOPE
            : ((share + CHANNEL_OFFSET) / (1 + CHANNEL_OFFSET)) ** CHANNEL_EXPONENT;
        luminance += linear * (LUMINANCE_WEIGHTS[channelIndex] ?? 0);
    }
    return luminance;
}

/**
 * A bar drawn in its own track states its length and says nothing about whose it is.
 *
 * **Nothing draws a bar through this pair.** The shipped bar takes its hue from
 * `lookupColourForProfession` and its tint from the stylesheet, which spells
 * `opacity:var(--MargoMeter-bar-tint)` over the same `BAR_TINT`. What the two compute is the ink a
 * bar *would* take, which is the pair `DESIGN.md` names as the proof that the tint keeps
 * every hue readable — see its text tokens, which own that decision.
 */
export function composeBarColour(hue: Colour): Colour {
    return composeColourOver(hue, SURFACE.track, BAR_TINT);
}

/** One colour over another at an alpha, in sRGB because that is what the browser does here. */
function composeColourOver(top: Colour, bottom: Colour, alpha: number): Colour {
    const share = clampNumber(alpha, 0, 1);
    return [
        composeColourOverChannel(top[0], bottom[0], share),
        composeColourOverChannel(top[1], bottom[1], share),
        composeColourOverChannel(top[2], bottom[2], share),
    ];
}

function composeColourOverChannel(above: number, below: number, share: number): number {
    return Math.round(share * above + (1 - share) * below);
}

export function calculateInkForBar(hue: Colour): Colour {
    const bar = composeBarColour(hue);
    const onDark = calculateContrastRatio(bar, TEXT.inkDark);
    const onLight = calculateContrastRatio(bar, TEXT.inkLight);
    if (onDark >= onLight) return TEXT.inkDark;
    return TEXT.inkLight;
}

/**
 * How tall a card of so many lines and runs stands: the lines times what a line costs, the air and
 * the rule each run spends over itself, and the padding and border the box reserves inside its own
 * height. Null where the counts handed in are no whole numbers.
 *
 * ⚠️ **One arithmetic, for the sheet and the panel alike.** A card taller than the window is cut to
 * the room there is rather than clipped (`src/ui/panel-element.ts`), and a trim and a clamp worked
 * out at two heights would put the notice on a card that fitted, or leave one that did not without
 * it.
 */
export function calculateCardHeight(
    size: { lines: number; groups: number },
    tokens: TypeTokens,
): number | null {
    const line = tokens.lineHeightPixels;
    const air = SPACE_PIXELS.small;
    if (!Number.isSafeInteger(size.lines)) return null;
    if (!Number.isSafeInteger(size.groups)) return null;
    const runs = size.groups * (2 * air + RULE_WIDTH_PIXELS);
    return size.lines * line + runs + 2 * air + 2 * RULE_WIDTH_PIXELS;
}

/**
 * The widest a card of so many columns may stand: the bound for each, and between two of them the
 * air on either side of the rule that parts them. One number for the sheet that draws it and the
 * placement that decides its side, because two spellings of one bound drift apart with nothing
 * to notice it (`src/ui/panel-element.ts`).
 */
export function calculateCardWidthForColumns(tokens: TypeTokens, columns: CardColumns): number {
    const between = 2 * SPACE_PIXELS.wide + RULE_WIDTH_PIXELS;
    return columns * tokens.cardWidthPixelsMaximum + (columns - 1) * between;
}

/**
 * What a card has to stand in: the window, less the air the sheet keeps at either end of it. Null
 * where the page states no height, which is a window nothing here may reason about.
 */
export function calculateCardHeightAvailable(viewportHeight: number | null): number | null {
    if (viewportHeight === null) return null;
    if (!Number.isFinite(viewportHeight)) return null;
    const room = viewportHeight - 2 * PLACE.insetPixels;
    if (room <= 0) return null;
    return room;
}

/**
 * What a card has to stand across: the window, less the air the sheet keeps at either side of it,
 * which is what the sheet clamps a card of two columns to. Null where the page states no width.
 */
export function calculateCardWidthAvailable(viewportWidth: number | null): number | null {
    if (viewportWidth === null) return null;
    if (!Number.isFinite(viewportWidth)) return null;
    const room = viewportWidth - 2 * PLACE.insetPixels;
    if (room <= 0) return null;
    return room;
}

/** The properties a panel states once a reader sized it, written beside the size itself. */
export function composeSizedPanelStyle(): string {
    const { listBasis, listRowsLeast, share } = SIZED_METER_VARIABLES;
    return `${listBasis}:0px;${listRowsLeast}:${LIST_ROWS_SIZED_MINIMUM};${share}:100vh`;
}

/**
 * How tall a window's bar stands: a control, which is the tallest thing on the bar, the air over
 * and under it, and the bar's top rule.
 */
export function calculateBarHeight(tokens: TypeTokens): number {
    return calculateControlHeightPixels(tokens) + 2 * SPACE_PIXELS.half + RULE_WIDTH_PIXELS;
}

/**
 * A bar control's box, as wide as it is tall: its line and its two rules, and never under a
 * target's least. Every control is this size, so the four stand as a row of equals (ADR 0036).
 */
export function calculateControlHeightPixels(tokens: TypeTokens): number {
    return Math.max(tokens.lineHeightTitlePixels + 2 * RULE_WIDTH_PIXELS, TARGET_PIXELS_MINIMUM);
}

/** The class a bar control wears for the icon it draws. */
export function composeBarIconClass(icon: BarIcon): string {
    return `${CLASS.control}-${icon}`;
}

/** The class a step of type wears in the options, so each is written in the size it gives. */
export function composeOptionsStepClass(step: TypeStep): string {
    return `${CLASS.optionsStep}-${step}`;
}

/** The classes a mark of the details window wears: what it is, its shape, and its tone. */
export function composeDetailsMarkClass(shape: MarkShape, tone: MarkTone): string {
    return `${CLASS.detailsMark} ${DETAILS_SHAPE_PREFIX}${shape} ${composeDetailsToneClass(tone)}`;
}

export function composeDetailsToneClass(tone: MarkTone): string {
    return `${DETAILS_TONE_PREFIX}${tone}`;
}

/**
 * A person's line as the image its layer of the plot wears, from nothing before the first turn to
 * where they stood after each: a picture, because the panel is handed a document that makes
 * elements of one kind, and an icon on the bar is drawn the same way.
 */
export function composeDetailsLineImage(
    colour: Colour,
    isBroken: boolean,
    heightsPercent: readonly number[],
): string {
    const count = Math.max(1, heightsPercent.length);
    const points = [`0,${PLOT_UNITS_DOWN}`];
    for (const [turnIndex, heightPercent] of heightsPercent.entries()) {
        const across = (turnIndex + 1) / count * PLOT_UNITS_ACROSS;
        const down = PLOT_UNITS_DOWN -
            clampNumber(heightPercent, 0, PERCENT_WHOLE) / PERCENT_WHOLE *
                PLOT_UNITS_DOWN;
        points.push(`${formatDecimal(across, 1)},${formatDecimal(down, 1)}`);
    }
    const broken = isBroken ? ` stroke-dasharray='${PLOT_BREAK_UNITS}'` : "";
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' ` +
        `viewBox='0 0 ${PLOT_UNITS_ACROSS} ${PLOT_UNITS_DOWN}' preserveAspectRatio='none'>` +
        `<polyline fill='none' stroke='${formatColour(colour)}' ` +
        `stroke-width='${PLOT_STROKE_PIXELS}' vector-effect='non-scaling-stroke' ` +
        `stroke-linejoin='round'${broken} points='${points.join(" ")}'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** The two windows at the panel's step, and the details window at its own (ADR 0073). */
export function composeStyleSheet(step: TypeStep, detailsStep: TypeStep): string {
    return composeStyleSheetForTokens(TYPE_TOKENS[step], TYPE_TOKENS[detailsStep]);
}

/** The sheet at any rows of measurements: a step's, or the one size `develop` drew at. */
export function composeStyleSheetForTokens(
    tokens: Readonly<TypeTokens>,
    detailsTokens: Readonly<TypeTokens>,
): string {
    return `${composeFrameRules(tokens)}${composeRegionRules(tokens)}` +
        `${composeOptionsRules(tokens)}` +
        `${composeListRules(tokens)}${composeRowRules(tokens)}${composeUnderListRules()}` +
        `${composeCardRules(tokens)}${composeHelperRules(tokens)}` +
        `${composeDetailsRules(detailsTokens)}`;
}

/**
 * `all: initial` resets `display` too, so every region below states its own.
 *
 * The top edge is a custom property rather than a length, because `all: initial` resets every
 * property a page can set except a custom one — which is what lets a default declared here
 * survive the line above it, and what the panel is moved by.
 */
function composeFrameRules(tokens: TypeTokens): string {
    // The share binds a meter nobody sized; a sized one, the browser window alone (ADR 0013).
    const share = `var(${SIZED_METER_VARIABLES.share},${METER_HEIGHT_VIEWPORT_PERCENT_MAXIMUM}vh)`;
    const ceiling = `min(calc(100vh - var(${TOP_VARIABLES.meter}) - ${PLACE.insetPixels}px),` +
        `${share})`;
    const width = `var(${SIZE_VARIABLES.meter.width},${tokens.meterWidthPixels}px)`;
    return `:host{all:initial;${composeVariables(tokens)}` +
        `${TOP_VARIABLES.meter}:${PLACE.insetPixels}px;` +
        `position:fixed;top:var(${TOP_VARIABLES.meter});right:${PLACE.insetPixels}px;` +
        `z-index:${PLACE.layer};display:flex;flex-direction:column;` +
        `max-height:${ceiling};}` +
        `.${CLASS.title}{flex:none;display:flex;align-items:center;` +
        `gap:var(${VARIABLE_PREFIX}small);` +
        `padding:var(${VARIABLE_PREFIX}half) var(${VARIABLE_PREFIX}wide);` +
        `font:${composeFontTitle(tokens)};letter-spacing:${TITLE_LETTER_SPACING_EM}em;` +
        `color:var(${VARIABLE_PREFIX}quiet);` +
        // One line whatever a reader's font asks: no guard here lays anything out, so a wrap is
        // invisible to the gate.
        `white-space:nowrap;background:var(${VARIABLE_PREFIX}raised);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);border-bottom:none;` +
        `border-radius:var(${VARIABLE_PREFIX}radius) var(${VARIABLE_PREFIX}radius) 0 0;` +
        `box-sizing:border-box;width:${width};` +
        `cursor:move;${NO_SELECTION}touch-action:none;}` +
        // A box of one size with its icon centred in it, rather than air around a glyph: each mark
        // is a different width, so padding made a row of four widths (ADR 0036). The mark stays
        // the control's text at no size, for whoever copies it.
        `.${CLASS.control}{display:inline-flex;align-items:center;justify-content:center;` +
        `flex:none;box-sizing:border-box;padding:0;font-size:0;` +
        `width:${calculateControlHeightPixels(tokens)}px;` +
        `height:${calculateControlHeightPixels(tokens)}px;` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `border-radius:var(${VARIABLE_PREFIX}radius);` +
        `color:var(${VARIABLE_PREFIX}quiet);background:var(${VARIABLE_PREFIX}surface);` +
        `cursor:pointer;}` +
        `.${CLASS.control}:hover{color:var(${VARIABLE_PREFIX}text);}` +
        composeBarIconRules(tokens) +
        `.${CLASS.controlLead}{margin-left:auto;}` +
        // The one control in a colour of its own, and only where a press opens something.
        `.${CLASS.controlDetails},.${CLASS.controlDetails}:hover{` +
        `color:var(${VARIABLE_PREFIX}details);}` +
        // A flex item whose overflow is visible refuses to shrink below its own content, so
        // without `min-height:0` the ceiling on the host stops here and never reaches the list.
        `.${CLASS.frame}{display:flex;flex-direction:column;min-height:0;}` +
        // Two classes in the selector, so the outcome does not depend on where the rule is
        // written: a bare `.folded` ties with the region's own rule and loses on source order.
        `.${CLASS.frame}.${CLASS.folded}{display:none;}` +
        `.${CLASS.meter}{font:${composeFontBody(tokens)};width:${width};position:relative;` +
        `color:var(${VARIABLE_PREFIX}text);background:var(${VARIABLE_PREFIX}surface);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `border-radius:0 0 var(${VARIABLE_PREFIX}radius) var(${VARIABLE_PREFIX}radius);` +
        // As tall as a reader made it **at least**: a height is a floor and never a box, because the
        // regions over and under the list do not give way, and a panel shorter than they are drew
        // them past its own foot with no ground under them.
        `box-sizing:border-box;display:flex;flex-direction:column;` +
        `min-height:var(${SIZE_VARIABLES.meter.height},0);}` +
        `.${CLASS.meter}>*{flex:none;}` +
        // In a sized panel the list takes the room the rest leave it, and never fewer than a few
        // rows; in one nobody sized it is as tall as the rows it promises, and there is no room.
        `.${CLASS.meter}>.${CLASS.list}{flex:1 1 var(${SIZED_METER_VARIABLES.listBasis},auto);` +
        `min-height:calc(var(${SIZED_METER_VARIABLES.listRowsLeast},0) * ` +
        `(var(${VARIABLE_PREFIX}row-height) + var(${VARIABLE_PREFIX}half)));}` +
        `.${CLASS.slot}{display:none;}`;
}

/**
 * The icon a bar control draws: its ink is a mask over the control's own colour, so it follows the
 * hover as a glyph did. ⚠️ **Spelled prefixed too**: below `docs/browser-support.md`'s floor for
 * the bare property an unmasked icon is a solid square, which is a defect and not a look.
 */
function composeBarIconRules(tokens: TypeTokens): string {
    const size = calculateBarIconPixels(tokens);
    let rules = `.${CLASS.control}::before{content:"";flex:none;` +
        `width:${size}px;height:${size}px;background:currentColor;}`;
    for (const icon of BAR_ICONS) {
        rules += `.${composeBarIconClass(icon)}::before{` +
            `${composeMaskImage("fill='none'", BAR_ICON_DRAWINGS[icon])}}`;
    }
    return rules;
}

/**
 * As tall as the title's line less its air, so an icon grows with the type its bar is set in, and
 * even: the control's inside is, and an odd icon in it stands on a half pixel.
 */
function calculateBarIconPixels(tokens: Readonly<TypeTokens>): number {
    const lined = tokens.lineHeightTitlePixels - 2 * BAR_ICON_INSET_PIXELS;
    return lined + lined % 2;
}

/** A drawing on the ten-unit square, inked in black, as the mask an icon's box wears. */
function composeMaskImage(paint: string, drawing: string): string {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' ${paint} ` +
        `stroke='black'>${drawing}</svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    return `-webkit-mask-image:${url};mask-image:${url};`;
}

function composeFontBody(tokens: TypeTokens): string {
    return `${tokens.fontPixels}px/${tokens.lineHeightPixels}px ${FONT_STACK}`;
}

function composeFontTitle(tokens: TypeTokens): string {
    return `${tokens.fontPixels}px/${tokens.lineHeightTitlePixels}px ${FONT_STACK}`;
}

function composeVariables(tokens: TypeTokens): string {
    const stated = [
        composeVariable("surface", formatColour(SURFACE.panel)),
        composeVariable("raised", formatColour(SURFACE.raised)),
        composeVariable("track", formatColour(SURFACE.track)),
        composeVariable("border", formatColour(SURFACE.border)),
        composeVariable("text", formatColour(TEXT.plain)),
        composeVariable("quiet", formatColour(TEXT.quiet)),
        composeVariable("suspect", formatColour(SIGNAL.suspect)),
        composeVariable("caveat", formatColour(SIGNAL.caveat)),
        composeVariable("defect", formatColour(SIGNAL.defect)),
        composeVariable("details", formatColour(SIGNAL.details)),
        composeVariable("damage", formatColour(SIGNAL.damage)),
        composeVariable("heal", formatColour(SIGNAL.heal)),
        composeVariable("ours", formatColour(SIGNAL.ours)),
        composeVariable("theirs", formatColour(SIGNAL.theirs)),
        composeVariable("nobody", formatColour(SIGNAL.unknown)),
        composeVariable(
            "heading",
            formatRgbColour(composeColourOver(TEXT.quiet, SURFACE.panel, HEADING_TINT)),
        ),
        composeVariable("mask", formatColour(MASK_INK)),
        composeVariable("bar-tint", `${BAR_TINT}`),
        composeVariable("half", `${SPACE_PIXELS.half}px`),
        composeVariable("small", `${SPACE_PIXELS.small}px`),
        composeVariable("region-down", `${SPACE_PIXELS.regionDown}px`),
        composeVariable("region-across", `${SPACE_PIXELS.regionAcross}px`),
        composeVariable("wide", `${SPACE_PIXELS.wide}px`),
        composeStepVariables(tokens),
        composeVariable("radius", `${SHAPE.radiusPixels}px`),
        composeVariable("radius-small", `${SHAPE.radiusSmallPixels}px`),
    ].join("");
    return stated;
}

/** What a rule reads off the step of type, which the details window states again at its own. */
function composeStepVariables(tokens: Readonly<TypeTokens>): string {
    return composeVariable("row-height", `${tokens.rowHeightPixels}px`);
}

function composeVariable(name: string, variableValue: string): string {
    return `${VARIABLE_PREFIX}${name}:${variableValue};`;
}

/**
 * The other spelling a rule takes, kept for the one colour this sheet composes rather than states.
 */
function formatRgbColour(colour: Colour): string {
    return `rgb(${colour[0]} ${colour[1]} ${colour[2]})`;
}

function composeRegionRules(tokens: TypeTokens): string {
    const region = `var(${VARIABLE_PREFIX}region-down) var(${VARIABLE_PREFIX}region-across)`;
    return `.${CLASS.header}{display:block;padding:${region};padding-bottom:0;}` +
        // One line holds what the fight was and where, and only the map's name gives way on it
        // (ADR 0014): the headcount and the outcome keep their width, the tile keeps its own.
        `.${CLASS.headerLine}{display:flex;align-items:baseline;gap:var(${VARIABLE_PREFIX}wide);}` +
        `.${CLASS.headerLine}>*{flex:none;}` +
        `.${CLASS.headerPlace}{flex:1 1 auto;min-width:0;display:flex;justify-content:flex-end;` +
        `color:var(${VARIABLE_PREFIX}quiet);font-size:${tokens.fontSmallPixels}px;` +
        `white-space:nowrap;}` +
        // `pre` keeps the space the tile opens with, which a line starting a box would drop.
        `.${CLASS.headerPlaceName}{overflow:hidden;text-overflow:ellipsis;}` +
        `.${CLASS.headerPlaceTile}{white-space:pre;}` +
        // The upper case belongs to this rule rather than to a word: the shelf says the same
        // word a row at a time, in the case it was composed in.
        `.${CLASS.headerOutcome}{color:var(${VARIABLE_PREFIX}quiet);text-transform:uppercase;` +
        `font-size:${tokens.fontSmallPixels}px;}` +
        // The side that took it, and nobody's ink where nobody did: a draw and an escape name no
        // side (ADR 0046).
        `.${CLASS.headerOutcome}.${CLASS.outcomeWon}{color:var(${VARIABLE_PREFIX}ours);}` +
        `.${CLASS.headerOutcome}.${CLASS.outcomeLost}{color:var(${VARIABLE_PREFIX}theirs);}` +
        `.${CLASS.strips}{display:flex;flex-wrap:wrap;gap:var(${VARIABLE_PREFIX}half);` +
        `padding:${region};padding-bottom:0;}` +
        `.${CLASS.strips}+.${CLASS.strips}{padding-top:var(${VARIABLE_PREFIX}radius-small);}` +
        `.${CLASS.stripsGap}{flex:1;}` +
        `.${CLASS.strip}{white-space:nowrap;` +
        `padding:0 var(${VARIABLE_PREFIX}small);line-height:var(${VARIABLE_PREFIX}row-height);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);color:var(${VARIABLE_PREFIX}quiet);` +
        `background:transparent;cursor:pointer;` +
        `${NO_SELECTION}}` +
        `.${CLASS.strip}.${CLASS.stripCurrent}{color:var(${VARIABLE_PREFIX}text);` +
        `background:var(${VARIABLE_PREFIX}raised);}` +
        `.${CLASS.crumb}{display:flex;gap:var(${VARIABLE_PREFIX}wide);align-items:baseline;` +
        `padding:${region};padding-bottom:0;}` +
        `.${CLASS.crumbBack}{cursor:pointer;color:var(${VARIABLE_PREFIX}quiet);` +
        `line-height:var(${VARIABLE_PREFIX}row-height);}` +
        `.${CLASS.crumbBack}:hover{color:var(${VARIABLE_PREFIX}text);}` +
        `.${CLASS.crumbHere}{font-weight:600;overflow:hidden;text-overflow:ellipsis;` +
        `white-space:nowrap;}`;
}

/**
 * Each question of the options under a heading lettered as a section of the list is, and its
 * answers in the shape they need (ADR 0015): the three steps of type side by side, each in its
 * own size; a line per window; a row per place a shelf is kept, since those words are too long to
 * stand three abreast at the small step. The answer taken is marked by more than colour.
 */
function composeOptionsRules(tokens: TypeTokens): string {
    const chosen = CLASS.stripCurrent;
    const stepSizes = TYPE_STEPS.map((step) =>
        `.${composeOptionsStepClass(step)}{font-size:${TYPE_TOKENS[step].fontPixels}px;}`
    ).join("");
    return `.${CLASS.optionsQuestion}{padding:var(${VARIABLE_PREFIX}wide) ` +
        `var(${VARIABLE_PREFIX}region-across) 0;}` +
        // The air under the last question that the first keeps over it: nothing under the options
        // draws the window's foot, as the sides' bar does under a ranking.
        `.${CLASS.options}{padding-bottom:var(${VARIABLE_PREFIX}wide);}` +
        `.${CLASS.optionsHeading}{color:var(${VARIABLE_PREFIX}heading);` +
        `letter-spacing:${HEADING_LETTER_SPACING_EM}em;` +
        `font-size:${tokens.fontSmallPixels}px;text-transform:uppercase;}` +
        `.${CLASS.optionsSteps}{display:flex;margin-top:var(${VARIABLE_PREFIX}half);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);overflow:hidden;}` +
        `.${CLASS.optionsStep}{flex:1 1 0;height:var(${VARIABLE_PREFIX}row-height);` +
        `line-height:var(${VARIABLE_PREFIX}row-height);text-align:center;white-space:nowrap;` +
        `color:var(${VARIABLE_PREFIX}quiet);` +
        `border-left:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `cursor:pointer;${NO_SELECTION}}` +
        `.${CLASS.optionsStep}:first-child{border-left:none;}` +
        stepSizes +
        `.${CLASS.optionsWindow}{display:flex;align-items:center;gap:var(${VARIABLE_PREFIX}small);` +
        `height:var(${VARIABLE_PREFIX}row-height);margin-top:var(${VARIABLE_PREFIX}half);` +
        `padding-left:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.optionsWindowName}{flex:1;min-width:0;overflow:hidden;` +
        `text-overflow:ellipsis;white-space:nowrap;}` +
        `.${CLASS.optionsWindowState}{color:var(${VARIABLE_PREFIX}quiet);}` +
        `.${CLASS.optionsWindowState}.${CLASS.optionsWindowOwn}{color:var(${VARIABLE_PREFIX}text);}` +
        `.${CLASS.optionsReset}{padding:0 var(${VARIABLE_PREFIX}small);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);` +
        `background:var(${VARIABLE_PREFIX}raised);color:var(${VARIABLE_PREFIX}text);` +
        `font-size:${tokens.fontSmallPixels}px;` +
        `line-height:calc(var(${VARIABLE_PREFIX}row-height) - ${2 * RULE_WIDTH_PIXELS}px);` +
        `cursor:pointer;${NO_SELECTION}}` +
        `.${CLASS.optionsAnswer}{display:flex;align-items:center;` +
        `height:var(${VARIABLE_PREFIX}row-height);margin-top:var(${VARIABLE_PREFIX}half);` +
        `padding:0 var(${VARIABLE_PREFIX}small) 0 var(${VARIABLE_PREFIX}half);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);color:var(${VARIABLE_PREFIX}quiet);` +
        `white-space:nowrap;cursor:pointer;${NO_SELECTION}}` +
        // The mark is drawn by the sheet rather than written into the row, so the row stays one
        // node carrying its answer's mark, and a press on the tick is a press on the answer.
        `.${CLASS.optionsAnswer}::before{content:"";flex:none;text-align:center;` +
        `width:calc(var(${VARIABLE_PREFIX}wide) + var(${VARIABLE_PREFIX}small));}` +
        `.${CLASS.optionsAnswer}.${chosen}::before{content:"✓";}` +
        `.${CLASS.optionsStep}:hover,.${CLASS.optionsAnswer}:hover` +
        `{color:var(${VARIABLE_PREFIX}text);}` +
        `.${CLASS.optionsStep}.${chosen},.${CLASS.optionsAnswer}.${chosen}` +
        `{color:var(${VARIABLE_PREFIX}text);background:var(${VARIABLE_PREFIX}track);` +
        `font-weight:600;}` +
        `.${CLASS.optionsMeaning}{margin-top:var(${VARIABLE_PREFIX}small);` +
        `padding:0 var(${VARIABLE_PREFIX}half);color:var(${VARIABLE_PREFIX}quiet);` +
        `font-size:${tokens.fontSmallPixels}px;}` +
        `.${CLASS.optionsVersion}{margin-top:var(${VARIABLE_PREFIX}half);` +
        `padding:0 var(${VARIABLE_PREFIX}half);font-variant-numeric:tabular-nums;}`;
}

/** The list's height is the rows it promises times what a row costs. `develop ADR 0014`. */
function composeListRules(tokens: TypeTokens): string {
    const region = `var(${VARIABLE_PREFIX}region-down) var(${VARIABLE_PREFIX}region-across)`;
    const belowRows = composeInsetUnderRows(VARIABLE_PREFIX + "region-down");
    const rowCost = `(var(${VARIABLE_PREFIX}row-height) + var(${VARIABLE_PREFIX}half))`;
    return `.${CLASS.list}{padding:${region};` +
        `padding-bottom:${belowRows};` +
        `height:calc(var(${ROWS_VARIABLE},${ROWS_BY_DEFAULT}) * ${rowCost});` +
        `overflow-y:auto;overflow-x:hidden;` +
        `overscroll-behavior:contain;scrollbar-width:none;}` +
        // A figure is one word and its cell never gives way; the words beside it are what
        // shortens. `DESIGN.md` owns the rule, and every region that draws a figure wears this.
        `.${CLASS.figure}{flex:none;white-space:nowrap;}` +
        `.${CLASS.sectionWords}{min-width:0;overflow:hidden;text-overflow:ellipsis;` +
        `white-space:nowrap;}` +
        // The background and the layer are not decoration: a row's bar is positioned and comes
        // later in the tree, so without both the bars paint over the sticky heading.
        `.${CLASS.section}{position:sticky;` +
        `top:calc(0px - var(${VARIABLE_PREFIX}region-down));z-index:${LAYER.section};` +
        `background:var(${VARIABLE_PREFIX}surface);display:flex;justify-content:space-between;` +
        `color:var(${VARIABLE_PREFIX}heading);letter-spacing:${HEADING_LETTER_SPACING_EM}em;` +
        `font-size:${tokens.fontSmallPixels}px;` +
        // Deliberately unequal, against develop ADR 0014's rule for every other region: the air
        // under a heading belongs to the rows it names.
        `padding:var(${VARIABLE_PREFIX}small) var(${VARIABLE_PREFIX}half) ` +
        `var(${VARIABLE_PREFIX}half);}` +
        `.${CLASS.listWaiting}{display:flex;align-items:center;justify-content:center;` +
        `text-align:center;}` +
        `.${CLASS.empty}{color:var(${VARIABLE_PREFIX}quiet);` +
        `padding:var(${VARIABLE_PREFIX}wide) var(${VARIABLE_PREFIX}half);}` +
        `.${CLASS.undrawn}{color:var(${VARIABLE_PREFIX}quiet);font-style:italic;` +
        `padding:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.sides}{padding:var(${VARIABLE_PREFIX}region-down) ` +
        `var(${VARIABLE_PREFIX}region-across);` +
        `border-top:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);overflow:hidden;}` +
        `.${CLASS.sidesLine}{display:flex;justify-content:space-between;align-items:baseline;` +
        `font-variant-numeric:tabular-nums;font-weight:600;}` +
        `.${CLASS.sidesLabel}{color:var(${VARIABLE_PREFIX}quiet);font-weight:400;` +
        `min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}` +
        `.${CLASS.sidesSpare}{margin-top:var(${VARIABLE_PREFIX}small);` +
        `font-size:${tokens.fontSmallPixels}px;}` +
        `.${CLASS.sidesSpare} .${CLASS.sidesLabel}{color:inherit;}` +
        `.${CLASS.sidesTrack}{display:flex;height:${SIDES_TRACK_HEIGHT_PIXELS}px;` +
        `margin-top:var(${VARIABLE_PREFIX}small);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);overflow:hidden;` +
        `background:var(${VARIABLE_PREFIX}track);}` +
        // The ink is the token and a segment paints itself with it, so no colour is written
        // onto an element.
        `.${CLASS.sidesOurs}{color:var(${VARIABLE_PREFIX}ours);}` +
        `.${CLASS.sidesTheirs}{color:var(${VARIABLE_PREFIX}theirs);}` +
        `.${CLASS.sidesNobody}{color:var(${VARIABLE_PREFIX}nobody);}` +
        `.${CLASS.sidesTrack}>*{background:currentColor;}` +
        `.${CLASS.suspicions}{` +
        `border-top:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `padding-top:var(${VARIABLE_PREFIX}region-down);}` +
        `.${CLASS.suspicion}{color:var(${VARIABLE_PREFIX}suspect);` +
        `padding:0 var(${VARIABLE_PREFIX}region-across) var(${VARIABLE_PREFIX}region-down);}` +
        `.${CLASS.defects}{border-top:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `padding-top:var(${VARIABLE_PREFIX}region-down);}` +
        `.${CLASS.defect}{color:var(${VARIABLE_PREFIX}defect);` +
        `padding:0 var(${VARIABLE_PREFIX}region-across) var(${VARIABLE_PREFIX}region-down);}`;
}

/**
 * What insets a region under its rows, less the margin its last row carries. `develop ADR 0014`.
 */
function composeInsetUnderRows(inset: string): string {
    const written = `calc(var(${inset}) - var(${VARIABLE_PREFIX}half))`;
    return written;
}

function composeRowRules(tokens: TypeTokens): string {
    const capRight = `var(${VARIABLE_PREFIX}radius-small)`;
    const cap = `${capRight} 0 0 ${capRight}`;
    return `.${CLASS.row}{position:relative;display:flex;justify-content:space-between;` +
        `align-items:center;box-sizing:border-box;height:var(${VARIABLE_PREFIX}row-height);` +
        `padding:${ROW_INK_DROP_PIXELS}px var(${VARIABLE_PREFIX}wide) 0;` +
        `margin-bottom:var(${VARIABLE_PREFIX}half);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);` +
        `background:var(${VARIABLE_PREFIX}track);overflow:hidden;` +
        `${NO_SELECTION}}` +
        `.${CLASS.row}.${CLASS.rowDrillable}{cursor:pointer;}` +
        `.${CLASS.row}.${CLASS.rowLeaf}{cursor:help;}` +
        `.${CLASS.bar}{position:absolute;left:0;top:0;bottom:0;` +
        `opacity:var(${VARIABLE_PREFIX}bar-tint);}` +
        `.${CLASS.barCap}{position:absolute;left:0;top:0;bottom:0;width:${CAP_WIDTH_PIXELS}px;` +
        `border-radius:${cap};}` +
        `.${CLASS.rowRank},.${CLASS.rowName},.${CLASS.rowValue}{position:relative;}` +
        // ⚠️ **A bar reaches every cell of a ranking row, and the quiet ink clears AA over none of
        // them** (ADR 0048 carries the figures). So the rank, the turn mark and the share are in
        // the plain ink, and the two signal marks, whose ink is their meaning, stand on a ground
        // of their own.
        `.${CLASS.rowRank}{color:var(${VARIABLE_PREFIX}text);` +
        `font-variant-numeric:tabular-nums;flex:none;box-sizing:border-box;` +
        `width:${tokens.rankWidthPixels}px;text-align:right;` +
        `padding-right:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.rowTime}{color:var(${VARIABLE_PREFIX}quiet);` +
        `font-variant-numeric:tabular-nums;flex:none;` +
        `padding-right:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.rowName}{min-width:0;overflow:hidden;text-overflow:ellipsis;` +
        `white-space:nowrap;flex:1;}` +
        // Before the name and never in place of it: the name is the cell that shortens, and a mark
        // taking width from it every row would be the cost develop ADR 0023 refused. This one is
        // drawn on the rows a suspicion reaches: none of the 1,348 ranking rows the 37
        // recordings of `captures/` draw on the four screens, measured on 2026-10-06.
        composeSuspectMarkRule(tokens) +
        // Beside the suspect mark and under the same argument: it reaches the row closing a damage
        // section and no other. A mark on every row was measured and refused: `DESIGN.md`
        // has the share, `develop ADR 0089` the decision. The ring is drawn once for both places
        // it stands, below; margin and not padding, because the ring is this box's border.
        `.${CLASS.rowCaveat}{position:relative;` +
        `margin-right:var(${VARIABLE_PREFIX}small);background:var(${VARIABLE_PREFIX}track);}` +
        // Beside the suspect mark and under the same argument: it reaches the one row whose turn
        // the game is numbering, never every row. `DESIGN.md` owns the rule,
        // `develop ADR 0066` the cost.
        `.${CLASS.rowTurn}{position:relative;color:var(${VARIABLE_PREFIX}text);flex:none;` +
        `padding-right:var(${VARIABLE_PREFIX}small);}` +
        // The edge opposite the cap: the left `CAP_WIDTH_PIXELS` are the profession's, and the open
        // row's inset shadow is on that side too. `develop ADR 0065`.
        `.${CLASS.rowSide}{position:absolute;right:0;top:0;bottom:0;` +
        `width:${ROW_SIDE_WIDTH_PIXELS}px;` +
        `border-radius:0 ${capRight} ${capRight} 0;background:currentColor;}` +
        `.${CLASS.rowSize}{flex:none;padding-right:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.row}.${CLASS.rowChosen}{box-shadow:inset ${CAP_WIDTH_PIXELS}px 0 0 ` +
        `var(${VARIABLE_PREFIX}text);}` +
        // ★ and ☆ measured 13.87px each in Firefox on 2026-08-26, no version recorded, and the row
        // walked sideways under the hand that pressed it. The star is drawn and the glyph kept at
        // no size, as on the bar (ADR 0057).
        `.${CLASS.rowPin}{position:relative;cursor:pointer;color:var(${VARIABLE_PREFIX}quiet);` +
        `width:var(${VARIABLE_PREFIX}row-height);flex:none;align-self:stretch;display:flex;` +
        `align-items:center;justify-content:center;font-size:0;` +
        // The row's whole height, the drop over its contents included: a pin a pixel short of
        // the row is a target under the least, standing inside another (ADR 0053).
        `margin:-${ROW_INK_DROP_PIXELS}px var(${VARIABLE_PREFIX}small) 0 0;` +
        `padding-top:${ROW_INK_DROP_PIXELS}px;}` +
        `.${CLASS.rowPin}:hover{color:var(${VARIABLE_PREFIX}text);}` +
        `.${CLASS.rowPin}.${CLASS.rowPinSet}{color:var(${VARIABLE_PREFIX}text);}` +
        composePinStarRules(tokens) +
        `.${CLASS.rowValue}{font-variant-numeric:tabular-nums;flex:none;white-space:nowrap;` +
        `padding-left:var(${VARIABLE_PREFIX}wide);font-weight:600;}` +
        // A letter rather than the word, in a box of the row's own height like the pin opposite,
        // because W and R are not one width: the place takes what the word gave back (ADR 0046).
        `.${CLASS.rowOutcome}{position:relative;flex:none;width:var(${VARIABLE_PREFIX}row-height);` +
        `text-align:center;font-weight:600;color:var(${VARIABLE_PREFIX}quiet);}` +
        `.${CLASS.rowOutcome}.${CLASS.outcomeWon}{color:var(${VARIABLE_PREFIX}ours);}` +
        `.${CLASS.rowOutcome}.${CLASS.outcomeLost}{color:var(${VARIABLE_PREFIX}theirs);}` +
        `.${CLASS.row}.${CLASS.rowUnread} .${CLASS.rowName}{color:var(${VARIABLE_PREFIX}quiet);}` +
        `.${CLASS.row}.${CLASS.rowUnread} .${CLASS.rowOutcome}{` +
        `color:var(${VARIABLE_PREFIX}defect);}` +
        `.${CLASS.rowShare}{color:var(${VARIABLE_PREFIX}text);` +
        `padding-left:var(${VARIABLE_PREFIX}small);font-weight:400;}` +
        // Worn by the row and not by the region under the list, because the rows that earn it stand
        // inside a section too: a sum a bound left undrawn stands there, and a solid bar on it
        // would read as a place in an order it holds none of. Which rows those are, and the figure
        // that earned them the accent, are `DESIGN.md`'s — spelled there and not again
        // here, because two copies of one figure drift apart (**C15**).
        `.${CLASS.row}.${CLASS.rowApart} .${CLASS.bar}{opacity:0.4;` +
        `mask-image:repeating-linear-gradient(` +
        `-45deg,var(${VARIABLE_PREFIX}mask) 0 ${MASK_STRIPE_PIXELS}px,` +
        `transparent ${MASK_STRIPE_PIXELS}px ${2 * MASK_STRIPE_PIXELS}px);}` +
        `.${CLASS.row}.${CLASS.rowApart} .${CLASS.barCap}{opacity:0.7;}`;
}

/**
 * The suspect mark: a square as large as the caveat ring, so the two stand alike, with the triangle
 * centred in it as a mask over the mark's own ink. Its ground is the box itself, and the air after
 * it a margin, so nothing but the triangle stands on the ground. The `⚠` stays the element's text at
 * no size, for whoever copies the row.
 */
function composeSuspectMarkRule(tokens: TypeTokens): string {
    const drawn = tokens.markSizePixels - 2 * SUSPECT_MARK_INSET_PIXELS;
    return `.${CLASS.rowSuspect}{position:relative;color:var(${VARIABLE_PREFIX}suspect);flex:none;` +
        `margin-right:var(${VARIABLE_PREFIX}small);background:var(${VARIABLE_PREFIX}track);` +
        `border-radius:var(${VARIABLE_PREFIX}radius-small);` +
        `box-sizing:border-box;display:inline-flex;align-self:center;` +
        `align-items:center;justify-content:center;font-size:0;` +
        `width:${tokens.markSizePixels}px;height:${tokens.markSizePixels}px;}` +
        `.${CLASS.rowSuspect}::before{content:"";flex:none;width:${drawn}px;height:${drawn}px;` +
        `background:currentColor;${composeMaskImage("fill='none'", SUSPECT_MARK_DRAWING)}}`;
}

/**
 * The pin's star, outlined where nothing is pinned and filled where something is, in the pin's own
 * ink so it follows the hover. Round joins, because a mitre on a point of 36° reaches 1.62 units
 * past it, out of the square.
 */
function composePinStarRules(tokens: TypeTokens): string {
    // As tall as the row less its air, and even as the pin's inside under the drop is, so the star
    // stands on whole pixels down. Across, the box is the row's odd height and the star sits on a
    // half pixel, where none of its points meets a pixel's edge either way.
    const lined = tokens.rowHeightPixels - 2 * PIN_INSET_PIXELS;
    const size = lined + lined % 2;
    const star = `<path stroke-width='1' stroke-linejoin='round' d='${PIN_STAR_PATH}'/>`;
    return `.${CLASS.rowPin}::before{content:"";flex:none;width:${size}px;height:${size}px;` +
        `background:currentColor;${composeMaskImage("fill='none'", star)}}` +
        `.${CLASS.rowPin}.${CLASS.rowPinSet}::before{` +
        `${composeMaskImage("fill='black'", star)}}`;
}

/**
 * The two regions standing under the list, which wear one rule because they say one thing: what is
 * below the dashed line is outside it. The section carries a heading where the pinned rows do not,
 * so a reader meeting a figure belonging to nobody is told what it is before they read it.
 */
function composeUnderListRules(): string {
    const inset = composeInsetUnderRows(VARIABLE_PREFIX + "region-down");
    const shape = `margin:0 var(${VARIABLE_PREFIX}region-across);` +
        `padding:var(${VARIABLE_PREFIX}region-down) 0 ${inset};` +
        `border-top:${RULE_WIDTH_PIXELS}px dashed var(${VARIABLE_PREFIX}border);overflow:hidden;`;
    return `.${CLASS.pinned}{${shape}}` + `.${CLASS.outside}{${shape}}`;
}

/**
 * **It states its own type and its own ink**, because `:host{all:initial}` reaches it and nothing
 * else does: the card hangs off the root beside the frame, so `CLASS.meter`'s never arrive.
 * Without the two the card is drawn in the browser's serif at `medium` in black on `raised` —
 * figures nobody can read, seen in Chrome 152 on 2026-08-29.
 *
 * `position:fixed` puts its containing block at the viewport, so the host's `overflow:hidden`
 * cannot clip it: the host creates none, having no transform, filter or containment.
 */
function composeCardRules(tokens: TypeTokens): string {
    // Where a card stands before any window has been moved: against the panel's own corner. It is
    // a distance from the **right** edge, and every placement across is, because a card narrower
    // than the bound has to keep the edge facing its window and not float the difference away.
    const right = `var(${CARD_VARIABLES.right},calc(${PLACE.insetPixels}px + ` +
        `var(${SIZE_VARIABLES.meter.width},${tokens.meterWidthPixels}px) + ` +
        `${SPACE_PIXELS.small}px))`;
    return `.${CLASS.card}{position:fixed;box-sizing:border-box;pointer-events:none;` +
        `left:var(${CARD_VARIABLES.left},auto);right:${right};` +
        `top:${composeCardTop()};z-index:${LAYER.card};` +
        // As wide as what it says, up to the bound — and never wider than the screen it stands
        // on, which is the case the bound on its own does not answer.
        `width:max-content;` +
        `max-width:min(${tokens.cardWidthPixelsMaximum}px,` +
        `calc(100vw - ${PLACE.insetPixels}px - ${PLACE.insetPixels}px));` +
        // A card taller than the screen has no position showing all of it, and the clamp keeps
        // the top edge over the bottom.
        `max-height:calc(100vh - ${PLACE.insetPixels}px - ${PLACE.insetPixels}px);` +
        `overflow:hidden;` +
        `padding:var(${VARIABLE_PREFIX}small);` +
        `font:${composeFontBody(tokens)};` +
        `color:var(${VARIABLE_PREFIX}text);background:var(${VARIABLE_PREFIX}raised);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `border-radius:var(${VARIABLE_PREFIX}radius);box-shadow:${SHAPE.windowShadow};}` +
        `.${CLASS.cardHidden}{display:none;}` +
        // Two columns of the one bound each, laid out at the width of both rather than at what
        // they say: a column at `max-content` would draw its own width and the side the card
        // opens on is decided by this one (`composeCardAcross` in `src/ui/panel-drag.ts`).
        `.${CLASS.card}.${CLASS.cardWide}{width:min(${calculateCardWidthForColumns(tokens, 2)}px,` +
        `calc(100vw - ${PLACE.insetPixels}px - ${PLACE.insetPixels}px));max-width:none;}` +
        // A rule between the two and air either side of it: at the air of a line alone, the first
        // column's figures read on as the second column's labels, seen in Chrome 154 on
        // 2026-10-03 over a fabricated ten against ten.
        `.${CLASS.cardColumns}{display:flex;gap:var(${VARIABLE_PREFIX}wide);}` +
        `.${CLASS.cardColumn}{flex:1 1 0;min-width:0;}` +
        `.${CLASS.cardColumn}+.${CLASS.cardColumn}{padding-left:var(${VARIABLE_PREFIX}wide);` +
        `border-left:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);}` +
        // The one cell on this panel that folds rather than shortening: it is the answer to
        // the name a row had to cut, and an answer cut again is no answer (`DESIGN.md`).
        // `break-word` and not `break-all`, which splits a word where a space was free, nor
        // `anywhere`, which shrinks the min-content width the card is laid out against
        // (`develop ADR 0091`). ⚠️ The lines it folds to are counted in `src/ui/panel-element.ts`,
        // and a rule folding here while the count reserves one line is a card off the screen.
        `.${CLASS.cardName}{font-weight:600;overflow-wrap:break-word;}` +
        `.${CLASS.cardSubtitle}{color:var(${VARIABLE_PREFIX}quiet);}` +
        `.${CLASS.cardGroup}{margin-top:var(${VARIABLE_PREFIX}small);` +
        `padding-top:var(${VARIABLE_PREFIX}small);` +
        `border-top:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);}` +
        `.${CLASS.cardLine}{display:flex;justify-content:space-between;` +
        `gap:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.cardLine}.${CLASS.cardStrong}{font-weight:600;}` +
        `.${CLASS.cardLine}.${CLASS.cardSub}{padding-left:var(${VARIABLE_PREFIX}wide);}` +
        // Cut rather than wrapped, because a label that folded would stand the card wrong —
        // `LABEL_CHARACTERS_MAXIMUM` in `src/ui/panel-words.ts` is where that arithmetic is.
        // `flex:1` and not `auto`: the mark a caveated figure wears sits between this and the
        // value, and a label at its natural width leaves it stranded mid-line, beside the words
        // rather than beside the figure it is about (`DESIGN.md`). Grown, the label pushes
        // the mark against the value wherever the label is short.
        `.${CLASS.cardLabel}{color:var(${VARIABLE_PREFIX}quiet);flex:1;min-width:0;` +
        `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}` +
        `.${CLASS.cardValue}{font-variant-numeric:tabular-nums;flex:none;}` +
        composeCaveatMarkRule(tokens) +
        // The same letters a cut's heading wears down the panel, so a run of parts under one
        // reads as the same kind of thing in both places. `DESIGN.md` owns the look.
        `.${CLASS.cardHeading}{color:var(${VARIABLE_PREFIX}heading);` +
        `letter-spacing:${HEADING_LETTER_SPACING_EM}em;` +
        `font-size:${tokens.fontSmallPixels}px;text-transform:uppercase;overflow:hidden;` +
        `text-overflow:ellipsis;white-space:nowrap;}` +
        `.${CLASS.cardNote}{color:var(${VARIABLE_PREFIX}quiet);}` +
        // The sentence is this box's own text and the ring is a child appended after it, so the
        // sheet is what stands the ring first: `order` over a flex row. It buys the hanging indent
        // as well — a sentence running to a second line aligns under its own first word rather
        // than under the ring.
        `.${CLASS.cardNote}.${CLASS.cardCaveatNote}{display:flex;align-items:flex-start;` +
        `gap:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.cardNote} .${CLASS.cardCaveat}{order:-1;align-self:flex-start;` +
        // Onto the optical centre of the first line: the line box less the ring, halved.
        `margin-top:${Math.floor((tokens.lineHeightPixels - tokens.markSizePixels) / 2)}px;}` +
        `.${CLASS.cardNote}.${CLASS.cardSuspect}{color:var(${VARIABLE_PREFIX}suspect);}` +
        `.${CLASS.cardNote}.${CLASS.cardDefect}{color:var(${VARIABLE_PREFIX}defect);}` +
        // In the ink the header and the shelf row give the same fight (ADR 0046).
        `.${CLASS.cardOutcome}.${CLASS.outcomeWon}{color:var(${VARIABLE_PREFIX}ours);}` +
        `.${CLASS.cardOutcome}.${CLASS.outcomeLost}{color:var(${VARIABLE_PREFIX}theirs);}` +
        `.${CLASS.cardNote}.${CLASS.cardCaveatNote}{color:var(${VARIABLE_PREFIX}caveat);}`;
}

function composeCardTop(): string {
    return `clamp(${PLACE.insetPixels}px,var(${CARD_VARIABLES.top},${PLACE.insetPixels}px),` +
        `calc(100vh - var(${CARD_VARIABLES.height},0px) - ${PLACE.insetPixels}px))`;
}

/**
 * The caveat mark, **drawn and not spelled**, in the one rule both places it stands read from.
 *
 * ⚠️ **No font can be relied on for this shape.** Measured in Chrome 152 on 2026-09-15: `ⓘ` comes
 * to 5.5px against 8.67 for `O` at `develop`'s 11px. No family this machine offers carries
 * U+24D8, so every one falls back to a single condensed face, and `develop ADR 0092` carries that
 * sweep and the nine it was taken over. A ring with a border is a circle wherever the panel is
 * opened, which a codepoint is not.
 *
 * `align-self` because both parents are flex rows that stretch a child by default, and a ring
 * stretched to the line box is the ellipse this rule exists to stop being.
 *
 * ⚠️ **The letter is drawn too, and the `i` is kept at no size.** A glyph centred by its em box
 * leaves its ink where its face puts it, which was off the ring's middle (ADR 0036). A dot and a
 * stem stand where they are put, and the `i` stays the element's text for whoever copies it.
 */
function composeCaveatMarkRule(tokens: TypeTokens): string {
    const marks = `.${CLASS.rowCaveat},.${CLASS.cardCaveat}`;
    const { clearPixels, gapPixels, stemWidthPixels } = CAVEAT_LETTER;
    const inside = tokens.markSizePixels - 2 * RULE_WIDTH_PIXELS;
    const stemTop = clearPixels + stemWidthPixels + gapPixels;
    return `${marks}{box-sizing:border-box;display:inline-flex;align-self:center;flex:none;` +
        `position:relative;font-size:0;` +
        `width:${tokens.markSizePixels}px;height:${tokens.markSizePixels}px;` +
        // An ink of its own, as the other three severities have: drawn in the label's colour it was
        // invisible against the label it qualifies. `DESIGN.md` owns the rule and carries
        // the measured distance to every other hue the panel spends.
        `color:var(${VARIABLE_PREFIX}caveat);` +
        `border:${RULE_WIDTH_PIXELS}px solid currentColor;border-radius:50%;}` +
        `.${CLASS.rowCaveat}::before,.${CLASS.cardCaveat}::before,` +
        `.${CLASS.rowCaveat}::after,.${CLASS.cardCaveat}::after{content:"";position:absolute;` +
        `left:${(inside - stemWidthPixels) / 2}px;width:${stemWidthPixels}px;` +
        `background:currentColor;}` +
        `.${CLASS.rowCaveat}::before,.${CLASS.cardCaveat}::before{` +
        `top:${clearPixels}px;height:${stemWidthPixels}px;}` +
        `.${CLASS.rowCaveat}::after,.${CLASS.cardCaveat}::after{` +
        `top:${stemTop}px;height:${inside - stemTop - clearPixels}px;}`;
}

/**
 * The second window under the one root. It states its own type and its own ink for the reason the
 * card does — `:host{all:initial}` reaches it and `CLASS.meter`'s rules never do — and it is
 * `position:fixed` for the same reason too: the host is a flex column as wide as the panel, and a
 * plain child of it would stand inside that column and ride the panel's own drag.
 *
 * ⚠️ **Positioned, and deliberately so.** A positioned element paints over a static one whatever
 * the tree order, so a window laid out any other way could cover a control of the panel's and
 * take its press. The layer is stated rather than left to chance.
 */
function composeHelperRules(tokens: TypeTokens): string {
    const top =
        `clamp(${PLACE.insetPixels}px,var(${TOP_VARIABLES.helper},${PLACE.insetPixels}px),` +
        `calc(100vh - ${PLACE.insetPixels}px))`;
    const left = `calc(100vw - ${PLACE.insetPixels}px - ` +
        `var(${SIZE_VARIABLES.meter.width},${tokens.meterWidthPixels}px) - ` +
        `var(${SIZE_VARIABLES.helper.width},${tokens.helperWidthPixels}px) - ` +
        `${SPACE_PIXELS.small}px)`;
    return `.${CLASS.helper}{position:fixed;box-sizing:border-box;` +
        `left:${left};top:${top};z-index:${LAYER.helper};` +
        `width:var(${SIZE_VARIABLES.helper.width},${tokens.helperWidthPixels}px);` +
        `display:flex;flex-direction:column;` +
        `max-height:calc(100vh - ${PLACE.insetPixels}px - ${PLACE.insetPixels}px);` +
        `font:${composeFontBody(tokens)};` +
        `color:var(${VARIABLE_PREFIX}text);}` +
        `.${CLASS.helperBar}{flex:none;display:flex;align-items:center;` +
        `gap:var(${VARIABLE_PREFIX}small);` +
        `padding:var(${VARIABLE_PREFIX}half) var(${VARIABLE_PREFIX}wide);` +
        `font:${composeFontTitle(tokens)};letter-spacing:${TITLE_LETTER_SPACING_EM}em;` +
        `color:var(${VARIABLE_PREFIX}quiet);white-space:nowrap;` +
        `background:var(${VARIABLE_PREFIX}raised);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);border-bottom:none;` +
        `border-radius:var(${VARIABLE_PREFIX}radius) var(${VARIABLE_PREFIX}radius) 0 0;` +
        `cursor:move;${NO_SELECTION}touch-action:none;}` +
        `.${CLASS.helperBar} .${CLASS.control}{margin-left:auto;}` +
        `.${CLASS.helperBody}{min-height:0;overflow-y:auto;overflow-x:hidden;` +
        `box-sizing:border-box;height:var(${SIZE_VARIABLES.helper.height},auto);` +
        `overscroll-behavior:contain;scrollbar-width:none;` +
        `padding:var(${VARIABLE_PREFIX}region-down) var(${VARIABLE_PREFIX}region-across);` +
        `padding-bottom:calc(var(${VARIABLE_PREFIX}region-down) - ` +
        `var(${VARIABLE_PREFIX}half));` +
        `background:var(${VARIABLE_PREFIX}surface);` +
        `border:${RULE_WIDTH_PIXELS}px solid var(${VARIABLE_PREFIX}border);` +
        `border-radius:0 0 var(${VARIABLE_PREFIX}radius) var(${VARIABLE_PREFIX}radius);}` +
        `.${CLASS.helper}.${CLASS.helperFolded} .${CLASS.helperBody}{display:none;}` +
        `.${CLASS.helperUnder}{margin-left:var(${VARIABLE_PREFIX}wide);}` +
        // ⚠️ **Three cells on one row, and the order they give way in is stated here rather than
        // left to the panel's own rule.** That rule gives a row's name `flex:1`, which is basis
        // `0` — the name takes what is left rather than what it needs — and measured in Chrome at
        // the panel's own size on 2026-09-18, its version not recorded, it drew `Gracz 4` at 3px
        // of the 42 it wanted, because the shout beside it had claimed the row's width as its
        // basis first. A nickname cut to `Gracz…` has lost the digit that tells two players
        // apart, which is the whole of what a name is for here.
        //
        // So on this row the name is sized by its own text and the **cast** takes what is left:
        // cutting the shout costs less, because the two spellings differ in their first word —
        // `Prowokujący okrzyk` against `Wyzywający okrzyk` — so a clipped end still tells them
        // apart. The name keeps its shrink, so a nickname too long for the row still folds rather
        // than running off it. Scoped to the row that carries a cast, because every other row in
        // this window has two cells and wants the panel's rule (`develop ADR 0097`).
        `.${CLASS.helperHolding} .${CLASS.rowName}{flex:0 1 auto;}` +
        // The separator before the shout keeps the shout's quiet ink: no bar stands in this window.
        `.${CLASS.helperHolding} .${CLASS.rowShare}{color:var(${VARIABLE_PREFIX}quiet);}` +
        `.${CLASS.helperCast}{color:var(${VARIABLE_PREFIX}quiet);flex:1 1 0;` +
        `min-width:min(${tokens.castWidthPixelsMinimum}px,100%);` +
        `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;` +
        `padding-left:var(${VARIABLE_PREFIX}small);}` +
        // One dot per turn of the charge, which is how the game's own bar is cut: it draws
        // `total_turns - 1` dividers across it (build `Cl9U89Zr`, read 2026-09-09). Nothing
        // else in the panel is round, so the shape means this and nothing else.
        `.${CLASS.helperPips}{position:relative;flex:none;display:flex;align-items:center;` +
        `gap:var(${VARIABLE_PREFIX}half);padding-left:var(${VARIABLE_PREFIX}small);}` +
        `.${CLASS.helperPip}{width:${tokens.pipSizePixels}px;height:${tokens.pipSizePixels}px;` +
        `border-radius:50%;` +
        `flex:none;background:var(${VARIABLE_PREFIX}border);}` +
        `.${CLASS.helperPip}.${CLASS.helperPipLit}{background:currentColor;}` +
        `.${CLASS.helper}.${CLASS.helperFolded} .${CLASS.sizeGrip}{display:none;}` +
        composeSizeGripRules();
}

/**
 * The details window (ADR 0058): one fixed box over the middle of the browser window, never larger
 * than it, whose charts are spans placed by a share of their track. A mark states its own colour,
 * where it has one, as its ink: a band fills with it, a glyph and a tick ink with it, and a tone
 * says how. A mark prints no word, so a fill dimmed is no ink dimmed.
 */
function composeDetailsRules(tokens: TypeTokens): string {
    const [text, quiet, suspect, details, damage, heal] = [
        "text",
        "quiet",
        "suspect",
        "details",
        "damage",
        "heal",
    ].map((name) => `var(${VARIABLE_PREFIX}${name})`);
    const [surface, raised, track, border] = ["surface", "raised", "track", "border"].map((name) =>
        `var(${VARIABLE_PREFIX}${name})`
    );
    const [half, small, wide, radius, radiusSmall, rowHeight] = [
        "half",
        "small",
        "wide",
        "radius",
        "radius-small",
        "row-height",
    ].map((name) => `var(${VARIABLE_PREFIX}${name})`);
    const region = `var(${VARIABLE_PREFIX}region-down) var(${VARIABLE_PREFIX}region-across)`;
    const rule = `${RULE_WIDTH_PIXELS}px solid ${border}`;
    const mark = `.${CLASS.detailsMark}`;
    const focusRing = `inset 0 0 0 ${RULE_WIDTH_PIXELS * 2}px ${text}`;
    const [diamond, tick, cross, dot] = [
        MARK_SHAPE.diamond,
        MARK_SHAPE.tick,
        MARK_SHAPE.cross,
        MARK_SHAPE.dot,
    ].map((shapeName) => `${mark}.${DETAILS_SHAPE_PREFIX}${shapeName}`);
    const [faint, stripes, gap, ready, early, lost, hushed] = [
        MARK_TONE.faint,
        MARK_TONE.stripes,
        MARK_TONE.gap,
        MARK_TONE.ready,
        MARK_TONE.early,
        MARK_TONE.lost,
        MARK_TONE.quiet,
    ].map((toneName) => `.${composeDetailsToneClass(toneName)}`);
    const inset = 2 * PLACE.insetPixels;
    const labelWidth = Math.round(tokens.inspectorWidthPixels / 2);
    // Six tiles to a row across the main column at every step of type, where a label's width
    // wrapped the sixth.
    const tileWidth = Math.round(tokens.inspectorWidthPixels / 3);
    return `:host(.${CLASS.detailsStanding}){z-index:${PLACE.detailsLayer};}` +
        `.${CLASS.details}{${composeStepVariables(tokens)}position:fixed;box-sizing:border-box;` +
        `left:0;right:0;top:0;bottom:0;margin:auto;z-index:${LAYER.details};` +
        `width:min(${tokens.detailsWidthPixels}px,calc(100vw - ${inset}px));` +
        `height:min(${tokens.detailsHeightPixels}px,calc(100vh - ${inset}px));` +
        `display:flex;flex-direction:column;font:${composeFontBody(tokens)};` +
        `color:${text};background:${surface};border:${rule};border-radius:${radius};}` +
        `.${CLASS.details}.${CLASS.detailsHidden}{display:none;}` +
        `.${CLASS.detailsOpen}{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;}` +
        `.${CLASS.detailsBar}{flex:none;display:flex;align-items:center;gap:${small};` +
        `padding:${half} ${wide};background:${raised};border-bottom:${rule};` +
        `border-radius:${radius} ${radius} 0 0;font:${composeFontTitle(tokens)};` +
        `white-space:nowrap;overflow:hidden;${NO_SELECTION}}` +
        `.${CLASS.detailsTitle}{flex:none;font-weight:600;` +
        `letter-spacing:${TITLE_LETTER_SPACING_EM}em;}` +
        `.${CLASS.detailsSubtitle}{flex:0 1 auto;min-width:0;overflow:hidden;` +
        `text-overflow:ellipsis;color:${quiet};}` +
        `.${CLASS.detailsTabs}{flex:none;display:flex;gap:${half};margin-left:${wide};}` +
        // The sides are a filter and not a view, so a rule stands between them and the tabs.
        `.${CLASS.detailsTabs}+.${CLASS.detailsTabs}{padding-left:${wide};border-left:${rule};}` +
        `.${CLASS.detailsControls}{display:flex;flex-wrap:wrap;gap:${half};margin:${small} 0;}` +
        `.${CLASS.detailsChooser}{align-items:center;}` +
        `.${CLASS.detailsChooserLabel}{flex:none;min-width:${tokens.fontPixels * 3}px;` +
        `color:${quiet};}` +
        `.${CLASS.detailsControl}{display:inline-flex;align-items:center;justify-content:center;` +
        `box-sizing:border-box;min-width:${TARGET_PIXELS_MINIMUM}px;` +
        `min-height:${TARGET_PIXELS_MINIMUM}px;padding:0 ${small};border:${rule};` +
        `border-radius:${radiusSmall};color:${quiet};background:${surface};cursor:pointer;` +
        `white-space:nowrap;}` +
        `.${CLASS.detailsControl}:hover{color:${text};}` +
        `.${CLASS.detailsControl}.${CLASS.detailsChosen}{color:${text};background:${track};` +
        `box-shadow:inset 0 -${ROW_SIDE_WIDTH_PIXELS}px 0 ${text};}` +
        `.${CLASS.detailsClose}{margin-left:auto;}` +
        // The options stand at the bar's end beside the close, as the panel's stand on its bar.
        `.${CLASS.detailsOptions}{margin-left:auto;padding:0;font-size:0;}` +
        `.${CLASS.detailsOptions}~.${CLASS.detailsClose}{margin-left:0;}` +
        `.${CLASS.detailsOptions}::before{content:"";flex:none;` +
        `width:${calculateBarIconPixels(tokens)}px;height:${calculateBarIconPixels(tokens)}px;` +
        `background:currentColor;}` +
        // The panel's question, at the window's own type and no wider than the panel draws it.
        `.${CLASS.detailsOptionsView}{max-width:${tokens.meterWidthPixels}px;}` +
        `.${CLASS.detailsOptionsView} .${CLASS.optionsHeading}{` +
        `font-size:${tokens.fontSmallPixels}px;}` +
        `.${CLASS.detailsOptionsView} .${CLASS.detailsNote}{margin-top:${half};}` +
        `.${CLASS.detailsBody}{flex:1 1 auto;min-height:0;display:flex;}` +
        `.${CLASS.detailsMain},.${CLASS.detailsInspector}{min-height:0;overflow-y:auto;` +
        `overscroll-behavior:contain;box-sizing:border-box;padding:${region};}` +
        // The column the log's rows stand in, so a row's offset is read against it.
        `.${CLASS.detailsMain}{flex:1 1 auto;min-width:0;position:relative;}` +
        `.${CLASS.detailsInspector}{flex:none;width:${tokens.inspectorWidthPixels}px;` +
        `scrollbar-width:none;overflow-x:hidden;` +
        `border-left:${rule};background:${raised};}` +
        `.${CLASS.detailsReadout}{flex:none;padding:${half} ${wide};border-top:${rule};` +
        `color:${quiet};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}` +
        `.${CLASS.detailsBlock}{margin-bottom:${wide};}` +
        `.${CLASS.detailsHeading}{display:flex;flex-wrap:wrap;align-items:baseline;` +
        `gap:${small};font-weight:600;}` +
        `.${CLASS.detailsQuiet},.${CLASS.detailsNote}{font-size:${tokens.fontSmallPixels}px;` +
        `font-weight:400;color:${quiet};}` +
        `.${CLASS.detailsNote}{margin-top:${small};}` +
        `.${CLASS.detailsTiles}{display:flex;flex-wrap:wrap;gap:${small};}` +
        `.${CLASS.detailsTile}{flex:1 1 ${tileWidth}px;display:flex;flex-direction:column;` +
        `padding:${small} ${wide};background:${raised};border:${rule};` +
        `border-radius:${radiusSmall};}` +
        `.${CLASS.detailsFigure}{font-weight:600;font-variant-numeric:tabular-nums;}` +
        // A chart is pressed and slid across, which would otherwise select its words.
        `.${CLASS.detailsChart}{position:relative;display:flex;flex-direction:column;` +
        `gap:${half};margin-top:${small};${NO_SELECTION}}` +
        // The turns' columns stand over every track of the chart and the gaps between them, under
        // the marks, so a press anywhere on the chart pins the turn under it: at five hundred
        // turns a mark is under two pixels wide, and a short bar under two high.
        `.${CLASS.detailsColumns}{position:absolute;top:0;bottom:0;right:0;z-index:1;` +
        `left:calc(${labelWidth}px + ${small});}` +
        // A mark that neither pins nor inspects lets a press through to the turn under it.
        `.${CLASS.detailsTrack} ${mark},.${CLASS.detailsSeries}{z-index:2;pointer-events:none;}` +
        `.${CLASS.detailsTrack} .${CLASS.detailsPress}{pointer-events:auto;}` +
        `.${CLASS.detailsRow}{display:flex;gap:${small};min-height:${rowHeight};}` +
        `.${CLASS.detailsRowTall}{min-height:calc(2 * ${rowHeight});}` +
        // A strip for a row of a few marks, its label in the small type to fit it.
        `.${CLASS.detailsRowThin}{min-height:calc(${rowHeight} / 2);}` +
        `.${CLASS.detailsRowThin} .${CLASS.detailsLabel}{font-size:${tokens.fontSmallPixels}px;` +
        `line-height:1;}` +
        `.${CLASS.detailsRowThin} .${CLASS.detailsLabel},` +
        `.${CLASS.detailsRowThin} .${CLASS.detailsLabel}>*{overflow:visible;}` +
        `.${CLASS.detailsRowPlot}{min-height:calc(${PLOT_ROWS} * ${rowHeight});}` +
        `.${CLASS.detailsRowBare}{min-height:0;padding-top:${half};}` +
        // Over the turns' columns, which would take a press on its words for a turn.
        `.${CLASS.detailsRowBare} .${CLASS.detailsLabel}{position:relative;z-index:2;` +
        `flex:1 1 auto;width:auto;` +
        `flex-direction:row;align-items:baseline;justify-content:flex-start;gap:${small};}` +
        `.${CLASS.detailsRowBare} .${CLASS.detailsTrack}{display:none;}` +
        `.${CLASS.detailsSeries}{position:absolute;top:0;bottom:0;left:0;right:0;` +
        `pointer-events:none;background:no-repeat 0 0/100% 100%;}` +
        `.${CLASS.detailsLabel}{flex:none;width:${labelWidth}px;display:flex;` +
        `flex-direction:column;justify-content:center;overflow:hidden;white-space:nowrap;` +
        `text-overflow:ellipsis;line-height:${tokens.lineHeightTitlePixels}px;}` +
        `.${CLASS.detailsLabel}>*{overflow:hidden;text-overflow:ellipsis;}` +
        `.${CLASS.detailsRowHeading} .${CLASS.detailsLabel}{font-weight:600;}` +
        `.${CLASS.detailsRowIndented} .${CLASS.detailsLabel}{box-sizing:border-box;` +
        `padding-left:${wide};}` +
        `.${CLASS.detailsTrack}{position:relative;flex:1 1 auto;min-width:0;` +
        `background:${track};border-radius:${radiusSmall};}` +
        `.${CLASS.detailsAxis} .${CLASS.detailsTrack}{background:transparent;}` +
        `.${CLASS.detailsTick}{position:absolute;top:0;bottom:0;padding-left:${half};` +
        `border-left:${rule};white-space:nowrap;font-size:${tokens.fontSmallPixels}px;` +
        `color:${quiet};pointer-events:none;}` +
        `.${CLASS.detailsColumn}{position:absolute;top:0;bottom:0;cursor:pointer;}` +
        `.${CLASS.detailsColumn}:hover{background:${border};}` +
        `.${CLASS.detailsColumn}.${CLASS.detailsChosen}{background:${details};}` +
        `.${CLASS.detailsPin}{position:absolute;top:0;bottom:0;width:${ROW_SIDE_WIDTH_PIXELS}px;` +
        `margin-left:-${RULE_WIDTH_PIXELS}px;background:${details};pointer-events:none;` +
        `z-index:3;}` +
        `${mark}{position:absolute;top:0;bottom:0;box-sizing:border-box;display:flex;` +
        `align-items:center;justify-content:center;` +
        `font-size:${tokens.fontSmallPixels}px;line-height:1;color:${quiet};` +
        `background:currentColor;}` +
        `${faint}{opacity:${BAR_TINT};}` +
        `${stripes}{background:transparent;border:${RULE_WIDTH_PIXELS}px dashed currentColor;}` +
        `${gap}{background:transparent;border:${ROW_SIDE_WIDTH_PIXELS}px dotted ${suspect};}` +
        `${ready}{background:transparent;border:${RULE_WIDTH_PIXELS}px solid currentColor;}` +
        `${early}{background:${suspect};}` +
        // A lost turn is a stub in its taker's ink: a signal there would mean something else.
        `${lost}{top:auto;height:${LOST_HEIGHT_PERCENT}%;}` +
        `${hushed}{background:${border};}` +
        `${diamond},${cross},${dot}{background:transparent;border:none;}` +
        `${diamond}::before{content:"\\25C6";}` +
        `${cross}::before{content:"\\2715";color:${text};}` +
        `${dot}::before{content:"\\25CF";}` +
        `${diamond}${early}{color:${suspect};}` +
        `${diamond}${hushed}{color:${text};}` +
        `${tick}{top:auto;height:50%;background:transparent;` +
        `border-left:${RULE_WIDTH_PIXELS}px solid currentColor;}` +
        `${tick}${lost}{height:${LOST_TICK_HEIGHT_PERCENT}%;}` +
        `.${CLASS.detailsList}{display:flex;flex-direction:column;gap:${half};}` +
        `.${CLASS.detailsListRow}{display:flex;align-items:center;gap:${small};` +
        `min-height:${rowHeight};padding:0 ${small};` +
        `border-left:${ROW_SIDE_WIDTH_PIXELS}px solid ${border};background:${raised};` +
        `border-radius:${radiusSmall};}` +
        `.${CLASS.detailsListRow}>*{flex:none;white-space:nowrap;}` +
        `.${CLASS.detailsListRow}>.${CLASS.detailsGrow}{flex:1 1 auto;min-width:0;overflow:hidden;` +
        `text-overflow:ellipsis;}` +
        `.${CLASS.detailsListRow}.${CLASS.detailsChosen}{background:${track};}` +
        `.${CLASS.detailsPress}{cursor:pointer;}` +
        `.${CLASS.detailsPress}:hover{color:${text};}` +
        // The key stands under its block's heading and stays at the top of the column while the
        // block scrolls under it, over the chart's columns, marks and pin. Chrome sticks it inside
        // the column's padding, which would leave a strip of chart over it: it rises by that much.
        `.${CLASS.detailsLegend}{position:sticky;` +
        `top:calc(-1 * var(${VARIABLE_PREFIX}region-down));z-index:4;` +
        `display:flex;flex-wrap:wrap;gap:${half} calc(2 * ${wide});margin:${small} 0;` +
        `padding:${half} 0;background:${surface};border-bottom:${rule};` +
        `font-size:${tokens.fontSmallPixels}px;color:${quiet};}` +
        `.${CLASS.detailsLine} .${CLASS.detailsLegend}{position:relative;}` +
        // A run is told from the next by its word and the wider gap: a rule between runs would
        // stand at the head of a line a run wraps to, and indent it.
        `.${CLASS.detailsLegendGroup}{display:flex;flex-wrap:wrap;align-items:center;` +
        `gap:${half} ${wide};}` +
        `.${CLASS.detailsLegendGroup}>*{display:inline-flex;align-items:center;gap:${small};}` +
        `.${CLASS.detailsLegendHeading}{font-weight:600;color:${text};}` +
        `.${CLASS.detailsLegendSlot}{display:inline-flex;align-items:center;` +
        `justify-content:center;min-width:${tokens.fontPixels}px;` +
        `height:${tokens.fontSmallPixels}px;}` +
        `.${CLASS.detailsLegend} ${mark}{position:relative;display:inline-flex;` +
        `width:${tokens.fontPixels}px;height:${tokens.fontSmallPixels}px;}` +
        `.${CLASS.detailsLegend} ${tick}{width:${RULE_WIDTH_PIXELS}px;}` +
        // A lost turn is a stub standing on the foot of its room, level with the full marks.
        `.${CLASS.detailsLegend} ${lost}{height:${
            Math.round(tokens.fontSmallPixels * LOST_HEIGHT_PERCENT / PERCENT_WHOLE)
        }px;align-self:flex-end;}` +
        `.${CLASS.detailsLegend} .${CLASS.detailsPin}{position:relative;display:inline-flex;` +
        `height:${tokens.fontSmallPixels}px;margin:0;}` +
        `.${CLASS.detailsLegendLine}{display:inline-flex;width:${tokens.fontPixels * 2}px;` +
        `border-top:${PLOT_STROKE_PIXELS}px solid ${text};}` +
        `.${CLASS.detailsLegendBroken}{border-top:${PLOT_STROKE_PIXELS}px dashed ${text};}` +
        `.${CLASS.detailsFacts}{display:flex;flex-direction:column;gap:${half};` +
        `margin:${small} 0;}` +
        `.${CLASS.detailsFacts}>*{display:flex;justify-content:space-between;gap:${wide};}` +
        `.${CLASS.detailsFacts}>*>:first-child{color:${quiet};min-width:0;overflow:hidden;` +
        `text-overflow:ellipsis;white-space:nowrap;}` +
        `.${CLASS.detailsFacts} .${CLASS.detailsFigure}{flex:none;white-space:nowrap;}` +
        // A note under a row is its own text, not a span, so it wraps rather than cuts.
        `.${CLASS.detailsFacts}>.${CLASS.detailsFactNote}{margin-top:calc(-1 * ${half});` +
        `color:${quiet};font-size:${tokens.fontSmallPixels}px;}` +
        `.${CLASS.detailsInspector} .${CLASS.detailsHeading}{display:block;white-space:nowrap;` +
        `overflow:hidden;text-overflow:ellipsis;}` +
        `.${CLASS.detailsSectionHidden}{display:none;}` +
        `.${CLASS.detailsLine}{flex:none;padding:${region};border-bottom:${rule};` +
        `${NO_SELECTION}}` +
        `.${CLASS.detailsLine} .${CLASS.detailsBlock}{margin-bottom:0;}` +
        `.${CLASS.detailsTable}{display:flex;flex-direction:column;gap:${half};}` +
        `.${CLASS.detailsTableRow}{display:flex;align-items:center;gap:${small};` +
        `min-height:${TARGET_PIXELS_MINIMUM}px;padding-left:${half};` +
        `border-left:${ROW_SIDE_WIDTH_PIXELS}px solid ${border};border-radius:${radiusSmall};}` +
        `.${CLASS.detailsTableHeading}{font-weight:600;background:${track};}` +
        // A row nobody stands behind says so in its name: the hatch is the panel's bar's alone.
        `.${CLASS.detailsTableApart} .${CLASS.detailsTableName}{font-style:italic;}` +
        `.${CLASS.detailsTableName}{flex:1 1 auto;min-width:0;overflow:hidden;` +
        `text-overflow:ellipsis;white-space:nowrap;}` +
        `.${CLASS.detailsTableCell}{flex:none;` +
        `width:${TABLE_CELL_WIDTH_LETTERS * tokens.fontPixels}px;display:flex;` +
        `justify-content:flex-end;align-items:baseline;gap:${wide};` +
        `font-variant-numeric:tabular-nums;white-space:nowrap;}` +
        `.${CLASS.detailsTableCell}.${CLASS.detailsChosen}{font-weight:600;}` +
        `.${CLASS.detailsTableCompact} .${CLASS.detailsTableCell}{` +
        `width:${TABLE_CELL_COMPACT_WIDTH_LETTERS * tokens.fontPixels}px;}` +
        `.${CLASS.detailsTableHead} .${CLASS.detailsChosen}{color:${text};}` +
        `.${CLASS.detailsAdded}{font-size:${tokens.fontSmallPixels}px;color:${details};}` +
        `.${CLASS.detailsLog}{display:flex;flex-direction:column;gap:${half};}` +
        `.${CLASS.detailsLogRow}{display:flex;align-items:center;gap:${wide};` +
        `min-height:${rowHeight};padding:0 ${small};white-space:nowrap;overflow:hidden;` +
        `border-left:${ROW_SIDE_WIDTH_PIXELS}px solid ${border};background:${raised};` +
        `border-radius:${radiusSmall};cursor:pointer;}` +
        `.${CLASS.detailsLogRow}:hover{background:${track};}` +
        `.${CLASS.detailsLogRow}.${CLASS.detailsChosen}{background:${track};` +
        `box-shadow:inset 0 0 0 ${RULE_WIDTH_PIXELS}px ${details};}` +
        // A lost turn's edge is broken, as its stub on the line is short: no ink of its own. What it
        // was lost to runs past the column, which a lost turn's few parts leave room for.
        `.${CLASS.detailsLogLost}{border-left:${ROW_SIDE_WIDTH_PIXELS}px dashed ${border};}` +
        `.${CLASS.detailsLogLost} .${CLASS.detailsLogWhat}{color:${quiet};font-style:italic;` +
        `width:auto;min-width:${LOG_WHAT_WIDTH_LETTERS * tokens.fontPixels}px;flex:0 1 auto;}` +
        `.${CLASS.detailsLogLost} .${CLASS.detailsLogWhat}::before{content:"\\2298  ";}` +
        `.${CLASS.detailsLogRow}>*{flex:none;overflow:hidden;text-overflow:ellipsis;}` +
        `.${CLASS.detailsLogOpener}{width:${LOG_OPENER_WIDTH_LETTERS * tokens.fontPixels}px;` +
        `font-weight:600;}` +
        `.${CLASS.detailsLogOwn}{width:${LOG_OWN_WIDTH_LETTERS * tokens.fontPixels}px;` +
        `color:${quiet};}` +
        `.${CLASS.detailsLogWhat}{width:${LOG_WHAT_WIDTH_LETTERS * tokens.fontPixels}px;}` +
        `.${CLASS.detailsLogRow}>.${CLASS.detailsLogParts}{flex:1 1 auto;min-width:0;` +
        `display:flex;gap:${wide};font-variant-numeric:tabular-nums;}` +
        `.${CLASS.detailsLogParts}>*{flex:none;}` +
        `.${CLASS.detailsLogMore}{width:${LOG_MORE_WIDTH_LETTERS * tokens.fontPixels}px;` +
        `color:${quiet};text-align:right;}` +
        `.${CLASS.detailsLogParts}>.${CLASS.detailsLogHidden}{display:none;}` +
        `.${CLASS.detailsPartDamage}{color:${damage};}` +
        `.${CLASS.detailsPartHeal}{color:${heal};}` +
        `.${CLASS.detailsPartCritical},.${CLASS.detailsPartBonus},` +
        `.${CLASS.detailsPartStatus}{color:${text};}` +
        `.${CLASS.detailsPartDeath}{color:${text};font-weight:600;}` +
        `.${CLASS.detailsTip}{position:fixed;z-index:${LAYER.tip};display:none;box-sizing:border-box;` +
        `max-width:${tokens.inspectorWidthPixels * 2}px;padding:${small} ${wide};` +
        `background:${raised};border:${rule};border-radius:${radiusSmall};` +
        `box-shadow:${SHAPE.windowShadow};pointer-events:none;` +
        `transform:translate(var(${TIP_VARIABLES.across},0),var(${TIP_VARIABLES.down},0));}` +
        `.${CLASS.detailsTip}.${CLASS.detailsTipShown}{display:block;}` +
        `.${CLASS.detailsTip}>:first-child{font-weight:600;}` +
        `.${CLASS.detailsFallen}{font-size:${tokens.fontSmallPixels}px;}` +
        // What the centre does not touch goes quiet rather than faint: a faded word would fall
        // under the contrast its ink is held to.
        `[${DETAILS_FOCUS.window}="on"] [${DETAILS_FOCUS.element}=""]{color:${quiet};}` +
        `[${DETAILS_FOCUS.element}="${FOCUS_ROLE.person}"],` +
        `[${DETAILS_FOCUS.element}="${FOCUS_ROLE.source}"]{box-shadow:${focusRing};}` +
        `[${DETAILS_FOCUS.element}="${FOCUS_ROLE.target}"]{` +
        `box-shadow:inset 0 0 0 ${RULE_WIDTH_PIXELS}px ${text};}` +
        // A line is centred on by standing over the rest, which recede, and never by a ring
        // around the whole plot it fills.
        `.${CLASS.detailsSeries}[${DETAILS_FOCUS.element}]{box-shadow:none;}` +
        `[${DETAILS_FOCUS.window}="on"] .${CLASS.detailsSeries}[${DETAILS_FOCUS.element}=""]{` +
        `opacity:${SERIES_RECEDED};}` +
        `.${CLASS.detailsSeries}[${DETAILS_FOCUS.element}="${FOCUS_ROLE.person}"]{z-index:3;}`;
}

/**
 * The corner, drawn as the two strokes a text box's own corner is drawn with, in the ink that
 * says a control is there; a finer drawing reads as a speck at twelve pixels.
 */
function composeSizeGripRules(): string {
    const strokes = "transparent 0 50%,currentColor 50% 60%,transparent 60% 72%," +
        "currentColor 72% 82%,transparent 82%";
    // A box is placed against its parent's padding edge, inside the border: the meter draws one and
    // the helper does not, so the meter's corner stands a rule further out to meet the window's
    // edge. Measured in Chrome 154 on 2026-09-28, where at one offset a 60px drag made the meter
    // 59px wider.
    const meterOutside = `-${RULE_WIDTH_PIXELS}px`;
    return `.${CLASS.sizeGrip}{position:absolute;right:0;bottom:0;` +
        `width:${SIZE_GRIP.sizePixels}px;height:${SIZE_GRIP.sizePixels}px;z-index:${LAYER.grip};` +
        `color:var(${VARIABLE_PREFIX}quiet);background:linear-gradient(135deg,${strokes});` +
        `cursor:nwse-resize;touch-action:none;${NO_SELECTION}}` +
        `.${CLASS.meter}>.${CLASS.sizeGrip}{right:${meterOutside};bottom:${meterOutside};}` +
        `.${CLASS.sizeGrip}:hover{color:var(${VARIABLE_PREFIX}text);}`;
}
