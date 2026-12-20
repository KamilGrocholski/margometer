/**
 * The figures, over the fights that produced them.
 *
 * Every sample runs through the decoder rather than being handed a typed event: what the panel
 * will draw has to survive the whole path, and a statistic built on an invented event proves
 * nothing about the protocol. Every tally here is verified as well, so a balance a change breaks
 * reddens whichever test reaches it.
 */

import {
    assert,
    assertEquals,
    assertExists,
    AssertionError,
    assertLessOrEqual,
    assertStrictEquals,
    assertThrows,
} from "@std/assert";
import { BATTLE_EVENT, type BattleEvent } from "#/src/core/battle-event.ts";
import { indexSideHeals, type SideHeal } from "#/src/core/combatant-health.ts";
import { type CombatantRoster, indexCombatantRoster } from "#/src/core/combatant-roster.ts";
import {
    decodePayloadMessages,
    FIGURE_MAXIMUM,
    MESSAGE_PARTS_MAXIMUM,
} from "#/src/core/fight-decoder.ts";
import {
    type CombatantFigures,
    CUT_MAXIMUM,
    type FightStatistics,
    tallyFightStatistics,
    tallyUnreadMessages,
    verifyFightStatistics,
} from "#/src/core/fight-statistics.ts";
import { SESSION_OPTIONS } from "#/src/core/fight-session.ts";
import { BLOWS_GRANTED } from "#/tests/frozen-tables.ts";
import { readRecordedFights, tallyRecordedFight } from "#/tests/recorded-fights.ts";

/**
 * `2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: a blow absorption stood in front
 * of.
 */
const ABSORBED =
    "467968=100.00;-10000249=99.69;+pierce;+dmgd=1557;+acdmg=16;-absorb=545;-dmgd=1012";
/**
 * `2026-08-04-tempest-lowca-vs-odyncze-1785244275300-none.json`: health moving with nobody at the
 * other end.
 */
const POISON = "-255967=19.27;0;poison=140,14";
const HEAL = "482845=100.00;0;heal=99";

/**
 * `2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`: damage stated against a
 * name, on the
 * announcement that dealt it. The name is resolved through a roster, so the sample carries one.
 */
const NAMED_DAMAGE =
    "195782=96.83;114881=80.61;tspell=Zdruzgotanie;skillId=39;+oth_dmg=1529,a,Gracz 1(80.61%);" +
    "combo-max=3";

/**
 * The same transcript with its announcement taken away and an ordinary damage pair put in, which
 * is the one shape `captures/` does not carry: 0 of the 1,175 figures stated against a name stand
 * under no announcement, 2026-09-13. Written by hand for that reason — **W4**.
 */
const NAMED_DAMAGE_UNANNOUNCED = "195782=96.83;114881=80.61;+dmg=917;-dmg=760;" +
    "+oth_dmg=1529,a,Gracz 3(80.61%)";

/** An announcement of the game's own that nothing of the damage family follows. */
const AURA =
    "466476=94.30;466476=94.30;tspell=Aura ochrony;skillId=76;aura-ac_per=20;aura-resall=15";
/**
 * `2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: the announcement `ABSORBED` swings
 * under.
 */
const ANNOUNCED = "467968=100.00;-10000249=100.00;tspell=Zatruta strzała;skillId=232";
/**
 * `2026-08-12-experimental-tancerz-vs-wojownik-1781609507010-none.json`: the same shape with a
 * block in front of it,
 * so the swing went out and landed nothing.
 */
const BLOCKED = [
    "114881=95.35;195782=96.83;tspell=Błyskawiczny cios;skillId=209",
    "114881=95.35;195782=96.83;+dmg=1259;+dmgo=839;+acdmg=17;-blok=378;-dmg=0",
];

/**
 * `2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: a critical blow that pierced and
 * destroyed armour.
 */
const CRITICAL = "467968=100.00;-10000249=99.69;+crit;+pierce;+dmgd=1557;+acdmg=16;-dmgd=1012";
/** The same shape with the defending side's own flag on it, which is not the striker's. */
const EVADED = "467968=100.00;-10000249=99.69;-evade;+dmgd=900;-dmgd=0";
/**
 * `2026-10-02-luvia-grupa-vs-amaimon-auto-BTPBneEN-0.21.0.json`: the boss's blow, parried. Its cold
 * half is stated raw and never applied, so the blow lands nothing at all.
 */
const PARRIED =
    "-10020804=30.33;61801=60.10;-poison_lowdmg_per=10;+dmg=1091;+dmgc=2140;-parry;-dmg=0";
/** A key the register refuses an end: decoded, and charged to nobody until somebody knows. */
const UNSETTLED = "467968=100.00;-10000249=99.69;-tenacity;+dmgd=100;-dmgd=100";

/**
 * `2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json`: an announcement and the two blows
 * it went out as. The published help says every attack of one skill is one turn (article 372
 * §2.1, read 2026-09-02), and the second blow arrives announced as nothing.
 */
const TWO_HIT_ANNOUNCEMENT = "441390=100.00;-10000249=99.60;tspell=Podwójne trafienie;skillId=239";
const TWO_HIT_FIRST = "441390=100.00;-10000249=99.57;+dmgd=926;+dmgf=138;+dmgc=799;+resdmg=2;" +
    "-absorb=44;-absorbm=294;-dmgd=81;-dmgc=8";
const TWO_HIT_SECOND = "441390=100.00;-10000249=99.40;+pierce;+dmgd=809;+dmgf=105;+dmgc=799;" +
    "+resdmg=2;-absorb=283;-absorbm=814;-dmgd=526;-dmgf=7;-dmgc=21";
/**
 * `2026-08-04-tempest-lowca-vs-odyncze-1785244275300-none.json`: two default attacks by one
 * combatant, one after the other. The queue hands a fast combatant consecutive turns, so these
 * are two of them and not one struck twice.
 */
const BARE_BLOW = "482845=100.00;-161518=70.07;+dmgd=466;+acdmg=5;-dmgd=223";
const BARE_BLOW_AGAIN = "482845=100.00;-161518=21.34;+crit;+dmgd=612;+acdmg=5;-dmgd=363";
/** The same recording: the other default action, which strikes nothing (§2.3). */
const STEP = "-255967=100.00;0;step";
/**
 * `2026-08-25-luvia-grupa-vs-draugr-none-none.json`: a turn that went on making a skill ready,
 * and the same key stated beside its own combatant's blow, where it rides that blow's turn.
 */
const PREPARE_ALONE = "-10124094=21.17;0;prepare=Osobisty rozrachunek(100%)";
const PREPARE_BLOW = "-10124094=23.21;22914=43.63;+dmg=3275;+acdmg=96;-absorb=136;-dmg=2365";
const PREPARE_BESIDE = "-10124094=23.21;0;prepare=Osobisty rozrachunek(0%)";
/**
 * `2026-08-15-tempest-grupa-vs-draugr-2-1786514810315-none.json`, payload 0: an announcement, the
 * damage it landed on five combatants **by name**, and the two preparations stated after it. The
 * damage is that same combatant striking (`docs/protocol-keys.md` reads `+oth_dmg`'s cause
 * off the message actor), so nothing between the announcement and the preparations is anybody
 * else's.
 */
const NAMED_BLOW_ANNOUNCEMENT = "-10000544;0;tspell=Szarża zastępcy";
const NAMED_BLOW = "-10000544=100.00;466475=79.85;+oth_dmg=2581, ,Gracz 1(83.52%);" +
    "+oth_dmg=3004, ,Gracz 5(76.78%);+oth_dmg=2609, ,Gracz 6(86.06%);" +
    "+oth_dmg=2750, ,Gracz 7(79.85%);+oth_dmg=3139, ,Gracz 8(74.82%)";
const NAMED_BLOW_PREPARE = "-10000544=100.00;0;prepare=Osobisty rozrachunek(0%)";
const NAMED_BLOW_PREPARE_READY = "-10000544=100.00;0;prepare=Osobisty rozrachunek(100%)";
/** The same recording: health moving on the combatant who struck, which is nobody's action. */
const STRIKER_POISON = "-10000544=98.62;0;poison=204,20";

/**
 * The shape `2026-08-06-tempest-grupa-vs-hildur-1785244275300-none.json` announces a turn its
 * holder spent on nothing in, with the game's words and the NPC's name replaced: the reading is by
 * shape and never by words (`docs/turns-taken.md`), and the game's sentences are not ours to keep.
 */
const TURN_LOST = "0;0;txt=Potwór 1 - x (y)";
/** The same shape, ending in a full stop, which is how the game writes its other lines. */
const DEAD_TARGET = "0;0;txt=Gracz 5 - x.";
/** And the loot line, which puts a colon after the name. */
const LOOT = "0;0;txt=Potwór 1: x";

/**
 * Health the protocol says came back, to nobody it named. **`captures/` carries neither shape**,
 * so both are written by hand — which is also why the figure went uncounted for as long as it
 * did: nothing in the material could have shown it missing.
 */
const RESTORED_TO_NOBODY = "0;0;heal=99";
const RESTORED_TO_A_STRANGER = "1=50.00;0;legbon_lastheal=40,Nieznajoma(50.00%)";

/**
 * Probes, every one: the recordings never reach these branches, and each was a mutation of
 * `src/core/fight-statistics.ts` that lit nothing until it was written out here.
 */
const PROBE_ROSTER_TWO_SIDES = [
    { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
    { id: 2, name: "Gracz 2", side: 2, profession: "w", level: 40, healthMaximum: 1000 },
];

Deno.test("a blow lands on both of its ends, and raw stays apart from applied", () => {
    const statistics = tally(
        decode([ABSORBED], null),
        new Map(),
    );
    const dealer = statistics.byCombatantId.get(467968);
    assertStrictEquals(dealer?.damageDealtRaw, 1557, "what the actor put out");
    assertStrictEquals(dealer?.damageDealtApplied, 1012, "and what of it landed");
    assertStrictEquals(dealer?.damageDealtAbsorbed, 545, "and what a pool took of it");
    assertStrictEquals(dealer?.damageDealt, 1557, "which together are what they dealt");
    assertStrictEquals(dealer?.damageTakenApplied, 0, "the actor took nothing here");
    assertStrictEquals(dealer?.damageTaken, 0, "nothing at all");
    const target = statistics.byCombatantId.get(-10000249);
    assertStrictEquals(target?.damageTakenApplied, 1012, "the target lost what landed");
    assertStrictEquals(target?.damageTakenAbsorbed, 545, "and their pool this much of it");
    assertStrictEquals(target?.damageTaken, 1557, "which together are what they took");
    assertStrictEquals(target?.damagePrevented, 0, "so no defence is said to have stopped it");
    assertStrictEquals(tallyUnreadMessages(statistics), 0, "nothing about this blow went unread");
});

/** Tallied, and held to its balances, which is the pair a caller always runs. */
function tally(
    events: readonly BattleEvent[],
    heals: ReadonlyMap<BattleEvent, SideHeal>,
): FightStatistics {
    const statistics = tallyFightStatistics(events, heals);
    verifyFightStatistics(statistics);
    return statistics;
}

/** One payload decoded from no standing, as the session decodes one. */
function decode(messages: readonly string[], roster: CombatantRoster | null): BattleEvent[] {
    const context = { roster, announcementStanding: null, tables: BLOWS_GRANTED };
    return [...decodePayloadMessages(messages, context).events];
}

/**
 * `ABSORBED` states a raw figure equal to what landed and what a pool took, so a total read off
 * the raw half would pass there. This blow's raw is four times either.
 */
Deno.test("what was dealt is what landed and what a pool took, and never the raw", () => {
    const statistics = tally(decode([TWO_HIT_FIRST], null), new Map());
    const dealer = statistics.byCombatantId.get(441390);
    assertStrictEquals(dealer?.damageDealtRaw, 1863, "what the actor put out");
    assertStrictEquals(dealer?.damageDealtApplied, 89, "what reached health");
    assertStrictEquals(dealer?.damageDealtAbsorbed, 338, "what the two pools took");
    assertStrictEquals(dealer?.damageDealt, 427, "and what they dealt is the last two together");
    assertStrictEquals(
        dealer?.damageDealtBlowLargest,
        427,
        "which is the hardest blow they struck",
    );
    const struck = statistics.byCombatantId.get(-10000249);
    assertStrictEquals(struck?.damageTakenBlowLargest, 427, "and the hardest one taken");
    assertEquals(
        [...dealer?.damageDealtAbsorbedByDefence ?? []],
        [["absorb", 44], ["absorbm", 294]],
        "under the pool each part drained",
    );
    const kinds = [...statistics.byCombatantId.get(-10000249)?.damageTakenByKind ?? []];
    assertEquals(
        kinds,
        [["dmgd", 125], ["dmgc", 8], ["dmgf|dmgc", 294]],
        "a pool under the one element it could take from, or under all of them, never shared out",
    );
});

/**
 * A figure stated against a name is damage its announcement dealt, and the skill row is the only
 * place it can be read: it is not a swing, so no count of blows accounts for it, and a section
 * that skipped it would close the whole of it into the row for a blow nothing announced.
 */
Deno.test("damage stated against a name is charged to the skill that announced it", () => {
    const roster = indexCombatantRoster([
        { id: 195782, name: "Gracz 2", side: 1, profession: "t", level: 100, healthMaximum: 5000 },
        { id: 114881, name: "Gracz 1", side: 2, profession: "w", level: 100, healthMaximum: 5000 },
    ]);
    const events = decode([NAMED_DAMAGE], roster);
    const statistics = tally(events, new Map());
    const dealer = statistics.byCombatantId.get(195782);
    assertStrictEquals(dealer?.damageDealtApplied, 1529, "the figure reaches whoever announced it");
    const skill = dealer?.skills.get("Zdruzgotanie");
    assertStrictEquals(skill?.damageDealt, 1529, "and the skill row holds the whole of it");
    assertStrictEquals(
        skill?.damageDealtByOpponent.get("114881"),
        1529,
        "cut by the name it was stated of",
    );
    assertStrictEquals(
        dealer?.blowsStruck,
        0,
        "no blow was struck: this rides one aimed elsewhere",
    );
    assertStrictEquals(
        dealer?.blowsWithoutSkill,
        0,
        "so no blow is counted as standing behind nothing",
    );
    assertStrictEquals(skill?.blows, 0, "and the skill's own count of swings holds none either");
});

/**
 * The closing row's figure is a remainder and the level under it is a second walk, so a figure
 * reaching the first without reaching the second would answer one press two ways
 * (`develop ADR 0081`).
 * A swing is still a swing: one blow went out, however many names it landed on.
 */
Deno.test("damage stated against a name with nothing announcing it reaches the closing cut", () => {
    const roster = indexCombatantRoster([
        { id: 195782, name: "Gracz 2", side: 1, profession: "t", level: 100, healthMaximum: 5000 },
        { id: 114881, name: "Gracz 1", side: 2, profession: "w", level: 100, healthMaximum: 5000 },
        { id: 300001, name: "Gracz 3", side: 2, profession: "w", level: 100, healthMaximum: 5000 },
    ]);
    const events = decode([NAMED_DAMAGE_UNANNOUNCED], roster);
    const statistics = tally(events, new Map());
    const dealer = statistics.byCombatantId.get(195782);
    assertStrictEquals(
        dealer?.damageDealtApplied,
        2289,
        "the blow and the figure it stated by name",
    );
    assertStrictEquals(dealer?.blowsWithoutSkill, 1, "one swing, whatever it landed on");
    const dealt = dealer?.damageDealtWithoutSkillByOpponent;
    assertStrictEquals(dealt?.get("114881"), 760, "the end the blow was aimed at");
    assertStrictEquals(dealt?.get("300001"), 1529, "and the end it was stated against");
    const aimed = statistics.byCombatantId.get(114881);
    assertStrictEquals(
        aimed?.damageTakenWithoutSkillByOpponent.get("195782"),
        760,
        "read back at it",
    );
    const named = statistics.byCombatantId.get(300001);
    assertStrictEquals(
        named?.damageTakenWithoutSkillByOpponent.get("195782"),
        1529,
        "and at the other",
    );
});

/**
 * The two counts a skill row keeps apart, and the panel reads the second: an announcement that
 * never swung is not a thing damage was dealt with, whatever it declared.
 */
Deno.test("an announcement counts a use, and a swing only where one went out", () => {
    const alone = tally(
        decode([AURA], null),
        new Map(),
    );
    const aura = alone.byCombatantId.get(466476)?.skills.get("Aura ochrony");
    assertStrictEquals(aura?.uses, 1, "the announcement was made once");
    assertStrictEquals(aura?.blows, 0, "and nothing was struck under it");
    assertStrictEquals(
        aura?.damageDealt,
        0,
        "so it dealt nothing, which is a reading and not a gap",
    );
    const struck = tally(
        decode([ANNOUNCED, ABSORBED], null),
        new Map(),
    );
    const arrow = struck.byCombatantId.get(467968)?.skills.get("Zatruta strzała");
    assertStrictEquals(arrow?.uses, 1, "the same one announcement");
    assertStrictEquals(arrow?.blows, 1, "with one swing behind it");
    assertStrictEquals(
        arrow?.damageDealt,
        1557,
        "dealing what that blow landed and what a pool took",
    );
});

Deno.test("a swing that landed nothing is still a swing under its announcement", () => {
    const statistics = tally(
        decode(BLOCKED, null),
        new Map(),
    );
    const skill = statistics.byCombatantId.get(114881)?.skills.get("Błyskawiczny cios");
    assertStrictEquals(skill?.damageDealt, 0, "a block stopped the whole of it");
    assertStrictEquals(skill?.blows, 1, "and the swing that was stopped still went out");
});

Deno.test("health moving without an actor is taken by somebody and dealt by nobody", () => {
    const statistics = tally(
        decode([POISON], null),
        new Map(),
    );
    const bitten = statistics.byCombatantId.get(-255967);
    assertStrictEquals(bitten?.damageTakenApplied, 140, "the tick is health this combatant lost");
    assertStrictEquals(
        statistics.damageDealtByNobody,
        140,
        "and the log ties it to no actor at all",
    );
    assertStrictEquals(bitten?.healthRestored, 0, "which is not healing, and zero is a reading");
});

Deno.test("health restored is not damage, and its own key says who gave it", () => {
    const statistics = tally(
        decode([HEAL], null),
        new Map(),
    );
    const healed = statistics.byCombatantId.get(482845);
    assertStrictEquals(healed?.healthRestored, 99, "the health the protocol says came back");
    assertStrictEquals(healed?.damageTakenApplied, 0, "no total of damage moved");
    assertStrictEquals(
        statistics.damageDealtByNobody,
        0,
        "and no actor was invented to balance it",
    );
    // `heal` carries `_Cause:_ the subject's own` in `docs/protocol-keys.md`, so the giver
    // is the one healed: on the published help's word, not because the grammar names one end.
    assertStrictEquals(healed?.healthGiven, 99, "the same combatant is credited with giving it");
    assertStrictEquals(
        statistics.healthGivenByNobody,
        0,
        "so none of it is left charged to nobody",
    );
});

/**
 * A key the help does not call the subject's own is charged to nobody unless something announced
 * it. `bandage` is the shape: both ends are one person and the help still says the cause is the
 * message actor rather than the subject, so it never joins the self-sourced list on the grammar.
 */
Deno.test("a restoring key nothing announced and no help claims is charged to nobody", () => {
    const bandaged = "482845=100.00;0;bandage=40";
    const statistics = tally(
        decode([bandaged], null),
        new Map(),
    );
    const healed = statistics.byCombatantId.get(482845);
    assertStrictEquals(healed?.healthRestored, 40, "the health still came back");
    assertStrictEquals(healed?.healthGiven, 0, "and this combatant is credited with none of it");
    assertStrictEquals(
        statistics.healthGivenByNobody,
        40,
        "the whole of it stands apart, charged to nobody",
    );
});

/**
 * The same key with the announcement it was stated on, which is where the giver comes from
 * (`docs/protocol-keys.md`, `_Cause:_ the announcement's actor`). The healer is not the
 * healed here, so a reading that took the message's own slots would credit the wrong person.
 */
Deno.test("a restoring key credits whoever announced it, and names the skill on their row", () => {
    const announced = "469657=95.78;445202=100.00;tspell=Leczenie ran;skillId=78;heal_target=11733";
    const statistics = tally(
        decode([announced], null),
        new Map(),
    );
    assertStrictEquals(statistics.healthGivenByNobody, 0, "nothing is left charged to nobody");
    const healer = statistics.byCombatantId.get(469657);
    assertStrictEquals(healer?.healthGiven, 11733, "the announcer is credited with giving it");
    assertStrictEquals(healer?.healthRestored, 0, "and with receiving none of it");
    assertStrictEquals(
        healer?.skills.get("Leczenie ran")?.healthGiven,
        11733,
        "under the skill's own name",
    );
    const healed = statistics.byCombatantId.get(445202);
    assertStrictEquals(healed?.healthRestored, 11733, "the health reached the target slot");
    assertStrictEquals(healed?.healthGiven, 0, "which gave none of it");
});

/**
 * What an opened pair adds up: an announcement's own row, or the key, and never both.
 *
 * The key stands on the giver's row here and nowhere else on it, because the pair names whoever
 * received the health — which is whose cause the key is. A flat cut of a giver by key would word
 * their row with somebody else's.
 */
Deno.test("health between two is charged to the skill that announced it, or to the key", () => {
    const announced = "469657=95.78;445202=100.00;tspell=Leczenie ran;skillId=78;heal_target=11733";
    const statistics = tally(
        decode([announced, HEAL], null),
        new Map(),
    );
    const healer = statistics.byCombatantId.get(469657);
    assertStrictEquals(
        healer?.healthGivenByReceiver.get("445202"),
        11733,
        "the pair holds the figure",
    );
    assertStrictEquals(
        healer?.skills.get("Leczenie ran")?.healthGivenByReceiver.get("445202"),
        11733,
        "and the announcement's own row holds the whole of it",
    );
    assertStrictEquals(
        healer?.healthGivenWithoutSkillByReceiverAndKey.get("445202"),
        undefined,
        "so no key stands beside it, which would state the figure twice",
    );
    // The other branch, on a key the help calls the subject's own: nothing announced it, so the
    // pair of them with themselves is where it stands.
    const alone = statistics.byCombatantId.get(482845);
    assertStrictEquals(
        alone?.healthGivenByReceiver.get("482845"),
        99,
        "a self-sourced pair is a pair",
    );
    assertEquals(
        [...alone?.healthGivenWithoutSkillByReceiverAndKey.get("482845") ?? []],
        [["heal", 99]],
        "and the key the protocol wrote it under is what the pair holds",
    );
    assertStrictEquals(alone?.skills.size, 0, "with no announcement to hold it instead");
});

/** The one healing shape whose giver the protocol names outright, in the actor slot of the cast. */
Deno.test("a cast credits its caster with everything it put back, member by member", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 2, name: "Gracz 2", side: 1, profession: "m", level: 40, healthMaximum: 2000 },
    ]);
    const events = decode(
        [
            "1=100.00;0;step",
            "2=100.00;0;step",
            "1=50.00;0;poison=500",
            "2=50.00;0;poison=1000",
            "1=50.00;1=50.00;tspell=Fala leczenia;skillId=199;healall_per=30",
        ],
        roster,
    );
    const statistics = tally(events, indexSideHeals(events, roster));
    assertStrictEquals(
        statistics.byCombatantId.get(1)?.healthGiven,
        900,
        "the caster gave both shares",
    );
    assertStrictEquals(
        statistics.byCombatantId.get(2)?.healthGiven,
        0,
        "and the other member gave none",
    );
    assertStrictEquals(statistics.healthGivenByNobody, 0, "with nothing left charged to nobody");
    const cast = statistics.byCombatantId.get(1)?.skills.get("Fala leczenia");
    assertStrictEquals(
        cast?.healthGiven,
        900,
        "the skill that announced it holds what it put back",
    );
    assertStrictEquals(cast?.healthGivenByReceiver.get("2"), 600, "cut by whom each share reached");
    assertStrictEquals(
        statistics.totals.healthGiven,
        statistics.totals.healthRestored,
        "and it balances",
    );
});

/**
 * The share of restored health a giver can be read for, over the whole corpus. Figures rather
 * than an inequality, because what this pins is the reading rule and not a direction: a rule that
 * quietly stopped crediting the self-sourced keys would still satisfy "most of it".
 *
 * The material answers for every point, which is a claim about the material and not a law — the
 * test above keeps the shape of a key nothing announces, so the nought here is a reading and not
 * a branch that has gone dead.
 */
Deno.test("the corpus says who gave every point of health it put back", () => {
    let restored = 0;
    let given = 0;
    let nobody = 0;
    for (const { combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        restored += statistics.totals.healthRestored;
        given += statistics.totals.healthGiven;
        nobody += statistics.healthGivenByNobody;
    }
    assertStrictEquals(restored, 4_547_163, "the health the recordings put back, 2026-12-20");
    assertStrictEquals(given, 4_547_163, "all of which has a giver the reading can name");
    assertStrictEquals(nobody, 0, "and none of it is left charged to nobody");
    assertStrictEquals(
        given + nobody,
        restored,
        "every point put back is counted once on each side",
    );
});

Deno.test("a fight nothing was read from states nothing rather than zeroes", () => {
    const statistics = tally([], new Map());
    assertStrictEquals(statistics.byCombatantId.size, 0, "no combatant is invented");
    assertStrictEquals(tallyUnreadMessages(statistics), 0, "and nothing went unread either");
});

Deno.test("every point applied is counted once at each end, in every recording", () => {
    let dealt = 0;
    let taken = 0;
    let fights = 0;
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, new Map());
        let fightDealt = statistics.damageDealtByNobody;
        let fightTaken = statistics.damageTakenByNobody;
        for (const figures of statistics.byCombatantId.values()) {
            assert(figures.damageDealtRaw >= 0, `${path}: a total below nothing`);
            assert(figures.damageTakenApplied >= 0, `${path}: a total below nothing`);
            fightDealt += figures.damageDealtApplied;
            fightTaken += figures.damageTakenApplied;
        }
        assertStrictEquals(fightDealt, fightTaken, `${path}: a point landed at one end only`);
        dealt += fightDealt;
        taken += fightTaken;
        fights += 1;
    }
    assertStrictEquals(fights, readRecordedFights().length, "every recording was totalled");
    assert(dealt > 0, "the recordings carry damage");
    assertStrictEquals(dealt, taken, "and it balances across all of them");
});

Deno.test("a cast sized reaches the figures, and one nobody could place is counted", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 2, name: "Gracz 2", side: 1, profession: "m", level: 40, healthMaximum: 2000 },
    ]);
    const events = decode(
        [
            "1=100.00;0;step",
            "2=100.00;0;step",
            "1=50.00;0;poison=500",
            "2=50.00;0;poison=1000",
            "1=50.00;1=50.00;tspell=Fala leczenia;skillId=199;healall_per=30",
        ],
        roster,
    );
    const sized = tally(events, indexSideHeals(events, roster));
    assertStrictEquals(
        sized.byCombatantId.get(1)?.healthRestored,
        300,
        "a share of the first pool",
    );
    assertStrictEquals(sized.byCombatantId.get(2)?.healthRestored, 600, "and of the second");
    assertStrictEquals(sized.sideHealsUnsized, 0, "with nothing left unplaced");

    const unsized = tally(events, new Map());
    assertStrictEquals(
        unsized.byCombatantId.get(1)?.healthRestored,
        0,
        "unsized, it restores nothing",
    );
    assertStrictEquals(unsized.sideHealsUnsized, 1, "and the cast is counted as one nobody placed");
});

/**
 * The mark on a row answers *whose figure is short*, which the fight-wide count cannot: a reader
 * looking at one person had no way to ask whether the suspicion under the list was about them.
 */
Deno.test("an unread message is charged to both of the ends it named, once each", () => {
    const events = decode(
        [
            "1=87.63;2=87.63;tspell=Zdrowa atmosfera;skillId=79;whatever_per=30",
        ],
        null,
    );
    const statistics = tally(events, new Map());
    assertStrictEquals(statistics.unreadMessagesUnknownKey, 1, "one key had no meaning yet");
    assertStrictEquals(
        statistics.byCombatantId.get(1)?.unreadMessagesUnknownKey,
        1,
        "and it names this end",
    );
    assertStrictEquals(
        statistics.byCombatantId.get(2)?.unreadMessagesUnknownKey,
        1,
        "and this one",
    );
    assertStrictEquals(statistics.unreadMessagesGrammarRefused, 0, "and the grammar took it apart");
});

Deno.test("a message naming one end twice charges that row once", () => {
    const events = decode(
        [
            "469657=87.63;469657=87.63;tspell=Zdrowa atmosfera;skillId=79;whatever_per=30",
        ],
        null,
    );
    const statistics = tally(events, new Map());
    assertStrictEquals(statistics.unreadMessagesUnknownKey, 1, "one message");
    assertStrictEquals(
        statistics.byCombatantId.get(469657)?.unreadMessagesUnknownKey,
        1,
        "and one row's suspicion",
    );
});

Deno.test("a message the grammar refuses is charged to nobody, because it named nobody", () => {
    const statistics = tally(
        decode(["gracz;0;step"], null),
        new Map(),
    );
    assertStrictEquals(
        statistics.unreadMessagesGrammarRefused,
        1,
        "the fight knows it lost a message",
    );
    assertStrictEquals(
        statistics.unreadMessagesUnknownKey,
        0,
        "and calls it neither of the other two",
    );
    assertStrictEquals(
        statistics.unreadMessagesNoParameter,
        0,
        "which is a different thing to be short of",
    );
    assertStrictEquals(statistics.byCombatantId.size, 0, "and no row is marked for it");
});

Deno.test("a cast nobody could place is charged to whoever announced it", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 2, name: "Gracz 2", side: 1, profession: "m", level: 40, healthMaximum: 2000 },
    ]);
    const events = decode(
        [
            "1=50.00;1=50.00;tspell=Fala leczenia;skillId=199;healall_per=30",
        ],
        roster,
    );
    const unsized = tally(events, new Map());
    assertStrictEquals(unsized.sideHealsUnsized, 1, "the fight counts the cast it could not place");
    assertStrictEquals(
        unsized.byCombatantId.get(1)?.sideHealsUnsized,
        1,
        "and the caster carries it",
    );
    assertStrictEquals(
        unsized.byCombatantId.size,
        1,
        "and nobody else has a row for it to stand on",
    );
});

Deno.test("what the recordings restore is mostly what a cast put back", () => {
    let restored = 0;
    let unplaced = 0;
    for (const { combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        restored += statistics.totals.healthRestored;
        unplaced += statistics.sideHealsUnsized;
    }
    assertStrictEquals(unplaced, 0, "every cast the corpus holds is sized onto its side");
    assert(restored > 2_000_000, "and the health they put back is most of what was restored");
});

Deno.test("a blow is cut by what it was dealt with and by whom it reached", () => {
    const statistics = tally(
        decode([ABSORBED], null),
        new Map(),
    );
    const dealer = statistics.byCombatantId.get(467968);
    assertStrictEquals(
        dealer?.damageDealtByKind.get("dmgd"),
        1557,
        "the element the key names, with what the pool took of it",
    );
    assertStrictEquals(dealer?.damageDealtByKind.get("absorb"), undefined, "and no pool as a kind");
    assertStrictEquals(
        dealer?.damageDealtByOpponent.get("-10000249"),
        1557,
        "and the end it reached",
    );
    const target = statistics.byCombatantId.get(-10000249);
    assertStrictEquals(
        target?.damageTakenByKind.get("dmgd"),
        1557,
        "the same figure, the other way",
    );
    assertStrictEquals(target?.damageTakenByOpponent.get("467968"), 1557, "and from whom");
});

/**
 * Probes: what each pool takes from is the published help's (`src/core/protocol-key.ts`), and the
 * raw half says which of those elements the blow put out. Zero, one and two of them are each a case.
 */
Deno.test("a pool's part stands under the one element it took from, or under every candidate", () => {
    const roster = indexCombatantRoster(PROBE_ROSTER_TWO_SIDES);
    const tallyTakenByKind = (blow: string) => {
        const statistics = tally(decode([`1=90.00;2=80.00;${blow}`], roster), new Map());
        return [...statistics.byCombatantId.get(2)?.damageTakenByKind ?? []];
    };
    assertEquals(
        tallyTakenByKind("+dmg=100;+dmgo=40;-absorb=5;-dmg=60;-dmgo=30"),
        [["dmg", 65], ["dmgo", 30]],
        "auxiliary damage is no absorption's to take",
    );
    assertEquals(
        tallyTakenByKind("+dmgf=50;+dmgd=40;-absorbm=50;-dmgd=30"),
        [["dmgd", 30], ["dmgf", 50]],
        "an element a pool took whole is still the one it took from",
    );
    assertEquals(
        tallyTakenByKind("+dmgf=0;+dmgc=50;-absorbm=5;-dmgc=40"),
        [["dmgc", 45]],
        "an element that put out nothing is none a pool took from",
    );
    assertEquals(
        tallyTakenByKind("+dmgc=50;+dmgl=40;-absorbm=20;-dmgc=30;-dmgl=40"),
        [["dmgc", 30], ["dmgl", 40], ["dmgc|dmgl", 20]],
        "two of the pool's elements, and neither credited with any of it",
    );
    assertEquals(
        tallyTakenByKind("+dmg=100;+dmgd=50;-absorb=10;-dmg=60;-dmgd=40"),
        [["dmg", 60], ["dmgd", 40], ["dmg|dmgd", 10]],
        "the same of the physical pool",
    );
    assertEquals(
        tallyTakenByKind("+dmgd=50;-absorbm=7;-dmgd=40"),
        [["dmgd", 40], ["dmgf|dmgc|dmgl", 7]],
        "and a pool none of whose elements rode the blow stands under every one of them",
    );
});

Deno.test("every cut of a combatant comes to that combatant's own total", () => {
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        for (const [combatantId, figures] of statistics.byCombatantId) {
            let dealtByKind = 0;
            for (const amount of figures.damageDealtByKind.values()) dealtByKind += amount;
            assertStrictEquals(
                dealtByKind,
                figures.damageDealt,
                `${path}: ${combatantId} dealt by kind`,
            );
            let tallyTakenByKind = 0;
            for (const amount of figures.damageTakenByKind.values()) tallyTakenByKind += amount;
            assertStrictEquals(
                tallyTakenByKind,
                figures.damageTaken,
                `${path}: ${combatantId} taken by kind`,
            );
            // What no end was named for stands beside the cut by the other end, and the two make
            // the whole: a blow with no target is damage nobody could be charged with taking.
            let damageDealtByOpponent = figures.damageDealtToNobody;
            for (const amount of figures.damageDealtByOpponent.values()) {
                damageDealtByOpponent += amount;
            }
            assertStrictEquals(
                damageDealtByOpponent,
                figures.damageDealt,
                `${path}: ${combatantId} to whom`,
            );
            let takenByOpponent = figures.damageTakenFromNobody;
            for (const amount of figures.damageTakenByOpponent.values()) takenByOpponent += amount;
            assertStrictEquals(
                takenByOpponent,
                figures.damageTaken,
                `${path}: ${combatantId} from whom`,
            );
        }
    }
});

/**
 * Every cut of a figure is a cut **of that figure**: the two flat ones and the one that cuts by
 * both ends at once have to come to the same total, or the panel is drawing a figure nobody has.
 */
Deno.test("a cut by both ends comes to the same figure as the cut by one", () => {
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        for (const [combatantId, figures] of statistics.byCombatantId) {
            const where = `${path}: ${combatantId}`;
            for (
                const [flat, deep] of [
                    [figures.damageDealtByOpponent, figures.damageDealtByOpponentAndKind],
                    [figures.damageTakenByOpponent, figures.damageTakenByOpponentAndKind],
                ] as const
            ) {
                for (const [opponent, amount] of flat) {
                    const kinds = deep.get(opponent);
                    assertExists(kinds, `${where}: a pair cut by one end and not by both`);
                    let total = 0;
                    for (const figure of kinds.values()) total += figure;
                    assertStrictEquals(
                        total,
                        amount,
                        `${where}: the two cuts disagree about ${opponent}`,
                    );
                }
            }
            // And every skill is a part of what its announcer dealt or put back, never more.
            let dealt = 0;
            let restored = 0;
            for (const skill of figures.skills.values()) {
                dealt += skill.damageDealt;
                restored += skill.healthGiven;
            }
            assert(dealt <= figures.damageDealt, `${where}: a skill dealt more than they`);
            assert(restored <= figures.healthGiven, `${where}: a skill put back more than they`);
            assert(
                figures.blowsWithoutSkill <= figures.blowsStruck,
                `${where}: more blows nothing announced than blows`,
            );
        }
    }
});

/**
 * The inequality an opened pair on the screen about what reached this combatant rests on, over
 * every recording. The announcements are the **actor's**, so the panel reads them off that
 * combatant's row and closes what is left against `Zwykły cios` — and a sum that overshot would
 * leave `composePairParts` asserting rather than drawing.
 *
 * Both edges are counted as well as summed. An inequality passes trivially where the left side is
 * always nothing, so a pair holding the whole of its figure under announcements and a pair holding
 * none of it must both occur, or the rule is being read on faith.
 */
Deno.test("what one dealt another is the announcements aimed at them, and never more", () => {
    let whole = 0;
    let none = 0;
    let between = 0;
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        for (const [combatantId, figures] of statistics.byCombatantId) {
            for (const [opponent, kinds] of figures.damageTakenByOpponentAndKind) {
                let total = 0;
                for (const figure of kinds.values()) total += figure;
                let held = 0;
                for (
                    const skill
                        of statistics.byCombatantId.get(Number(opponent))?.skills.values() ??
                            []
                ) {
                    held += skill.damageDealtByOpponent.get(`${combatantId}`) ?? 0;
                }
                assert(
                    held <= total,
                    `${path}: ${opponent} announced more against ${combatantId} than reached them`,
                );
                if (total === 0) continue;
                if (held === 0) none += 1;
                else if (held === total) whole += 1;
                else between += 1;
            }
        }
    }
    assert(whole > 0, "some pair holds the whole of its figure under announcements");
    assert(none > 0, "and some pair holds none of it, so the closing row has something to say");
    assert(between > 0, "and some holds part, which is the case both edges leave out");
});

/**
 * The equation an opened healing pair rests on, over every recording.
 *
 * A section that came to less than the figure over it is a column of shares adding to
 * ninety-something, and a reader cannot tell a missing figure from one that was never there. The
 * two branches are counted as well as summed: a writer that had stopped charging the keys would
 * still balance, by charging everything to the skills.
 */
Deno.test("what one gave another is the skills announced for it plus the keys, exactly", () => {
    let pairs = 0;
    let announced = 0;
    let stated = 0;
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        for (const [combatantId, figures] of statistics.byCombatantId) {
            for (const [receiver, amount] of figures.healthGivenByReceiver) {
                pairs += 1;
                let held = 0;
                for (const skill of figures.skills.values()) {
                    const figure = skill.healthGivenByReceiver.get(receiver) ?? 0;
                    if (figure > 0) announced += 1;
                    held += figure;
                }
                const keys = figures.healthGivenWithoutSkillByReceiverAndKey.get(receiver);
                for (const figure of keys?.values() ?? []) {
                    stated += 1;
                    held += figure;
                }
                assertStrictEquals(
                    held,
                    amount,
                    `${path}: ${combatantId} to ${receiver} is not what its parts hold`,
                );
            }
            // The same equation on the receiving side, which is the one the panel's own section
            // is built from: what reached this combatant is the announcements aimed at them plus
            // the keys nothing announced, and nothing is left over to close a section against.
            let reached = 0;
            for (const held of statistics.byCombatantId.values()) {
                for (const skill of held.skills.values()) {
                    reached += skill.healthGivenByReceiver.get(`${combatantId}`) ?? 0;
                }
            }
            for (const figure of figures.healthRestoredWithoutSkillByKey.values()) {
                reached += figure;
            }
            assertStrictEquals(
                reached,
                figures.healthRestored,
                `${path}: what reached ${combatantId} is not what its parts hold`,
            );
            // And the other way round, so a pair written on one row and not the other is a
            // finding rather than a section that quietly lists nobody.
            for (const giver of figures.healthRestoredByGiver.keys()) {
                const held = statistics.byCombatantId.get(Number(giver));
                assertStrictEquals(
                    held?.healthGivenByReceiver.has(`${combatantId}`),
                    true,
                    `${path}: ${giver} healed ${combatantId} on one row only`,
                );
            }
        }
    }
    assert(pairs > 0, "the corpus holds pairs to check this on");
    assert(announced > 0, "some of them stand on an announcement");
    assert(stated > 0, "and some on a key the game named with nothing announced in front of it");
});

Deno.test("what fired beside a blow lands on the row of whoever it belongs to", () => {
    const statistics = tally(
        decode([CRITICAL], null),
        new Map(),
    );
    const striker = statistics.byCombatantId.get(467968);
    const struck = statistics.byCombatantId.get(-10000249);
    assertEquals(
        [...striker?.procsWhenStriking ?? []],
        [["+crit", 1], ["+pierce", 1]],
        "the striker's",
    );
    assertStrictEquals(
        striker?.blowsCritical,
        1,
        "and the blow is counted as one that landed critically",
    );
    assertEquals(
        [...striker?.procsWhenStruck ?? []],
        [],
        "and nothing of it is theirs defensively",
    );
    assertEquals(
        [...struck?.procsWhenStriking ?? []],
        [],
        "the struck combatant swung nothing here",
    );
    assertEquals([...struck?.procsWhenStruck ?? []], [], "and fired nothing of their own either");
    assertEquals([...striker?.statisticsDestroyed ?? []], [["acdmg", 16]], "what it took off them");
    assertEquals(
        [...struck?.statisticsDestroyed ?? []],
        [],
        "which is charged to the striker alone",
    );
});

Deno.test("a flag the defence fired is the defence's, whichever sign the key wears", () => {
    const statistics = tally(
        decode([EVADED], null),
        new Map(),
    );
    assertEquals(
        [...statistics.byCombatantId.get(-10000249)?.procsWhenStruck ?? []],
        [["-evade", 1]],
        "an evade sits on the row of whoever evaded, not of whoever was evaded",
    );
    assertEquals(
        [...statistics.byCombatantId.get(467968)?.procsWhenStriking ?? []],
        [],
        "and never on the striker's, which is what reading the sign would have got wrong",
    );
    assertStrictEquals(
        statistics.byCombatantId.get(467968)?.blowsCritical,
        0,
        "nothing critical here",
    );
});

Deno.test("a parry is the parrying side's, and the blow it stopped lands nothing", () => {
    const statistics = tally(decode([PARRIED], null), new Map());
    const parrier = statistics.byCombatantId.get(61801);
    const striker = statistics.byCombatantId.get(-10020804);
    assertEquals(
        [...parrier?.procsWhenStruck ?? []],
        [["-parry", 1]],
        "a parry sits on the row of whoever parried",
    );
    assertEquals(
        [...striker?.procsWhenStriking ?? []],
        [],
        "and never on the striker's, whose blow it stopped",
    );
    assertStrictEquals(striker?.damageDealtRaw, 3231, "both halves of the blow were put out");
    assertStrictEquals(striker?.damageDealt, 0, "and none of it landed");
    assertStrictEquals(parrier?.damageTaken, 0, "so the parrier took nothing");
});

Deno.test("a proc nobody can place is charged to nobody rather than to whoever was handy", () => {
    const statistics = tally(
        decode([UNSETTLED], null),
        new Map(),
    );
    assertStrictEquals(
        tallyUnreadMessages(statistics),
        0,
        "the key is read: it is whose it is that is unknown",
    );
    for (const figures of statistics.byCombatantId.values()) {
        assertEquals([...figures.procsWhenStriking], [], "and no row is handed it as theirs");
        assertEquals([...figures.procsWhenStruck], [], "at either end of the blow it rode");
    }
});

Deno.test("what a defence stopped is kept as the sum and as the defences it is made of", () => {
    const statistics = tally(
        decode([ABSORBED], null),
        new Map(),
    );
    const target = statistics.byCombatantId.get(-10000249);
    assertStrictEquals(target?.damageTakenAbsorbed, 545, "the one number a counter states");
    assertEquals(
        [...target?.damageTakenAbsorbedByDefence ?? []],
        [["absorb", 545]],
        "and which of them",
    );
    const blocked = tally(decode(BLOCKED, null), new Map()).byCombatantId.get(195782);
    assertStrictEquals(blocked?.damagePrevented, 378, "a block drains nothing, so it is prevented");
    assertEquals([...blocked?.damagePreventedByDefence ?? []], [["blok", 378]], "by the block");
    assertStrictEquals(blocked?.damageTakenAbsorbed, 0, "and no pool took a point of it");
    assertStrictEquals(blocked?.damageTaken, 0, "so the blow cost them nothing at all");
});

/**
 * Probes: no recording carries a pool on a blow missing an end, 2026-09-27. What the pool took
 * stands wherever the blow's health does, so the half-named counts balance either way.
 */
Deno.test("what a pool took on a blow missing an end is counted where its health is", () => {
    const roster = indexCombatantRoster(PROBE_ROSTER_TWO_SIDES);
    const fromNobody = tally(decode(["0;2=80.00;+dmg=100;-absorb=5;-dmg=60"], roster), new Map());
    const struck = fromNobody.byCombatantId.get(2);
    assertStrictEquals(
        fromNobody.damageDealtByNobody,
        65,
        "nobody dealt what landed and what the pool took",
    );
    assertStrictEquals(struck?.damageTakenFromNobody, 65, "and the one struck took it from nobody");
    assertStrictEquals(
        struck?.damageTakenFromNobodyByKind.get("dmg"),
        65,
        "the pool under the element it took from",
    );
    const toNobody = tally(decode(["1=90.00;0;+dmg=100;-absorb=5;-dmg=60"], roster), new Map());
    const striker = toNobody.byCombatantId.get(1);
    assertStrictEquals(
        toNobody.damageTakenByNobody,
        65,
        "nobody took what landed and what the pool took",
    );
    assertStrictEquals(striker?.damageDealtToNobody, 65, "and the striker dealt it to nobody");
    assertStrictEquals(
        striker?.damageDealtToNobodyByKind.get("dmg"),
        65,
        "the pool under the element it took from",
    );
    assertStrictEquals(
        striker?.damageDealtAbsorbed,
        5,
        "a pool's part charged to whoever drained it",
    );
});

/** Zero is a boundary (**W5**): a block alone leaves nothing absorbed, and one point is one. */
Deno.test("one point a pool took is one point dealt, and a block alone is none", () => {
    const blow = (defences: string) => `1=90.00;2=80.00;+dmg=100;${defences}-dmg=50`;
    const roster = indexCombatantRoster(PROBE_ROSTER_TWO_SIDES);
    const blocked = tally(decode([blow("-blok=4;")], roster), new Map()).byCombatantId;
    assertStrictEquals(blocked.get(1)?.damageDealtAbsorbed, 0, "a block drained no pool");
    assertStrictEquals(blocked.get(1)?.damageDealt, 50, "so what was dealt is what landed");
    const drained = tally(decode([blow("-absorb=1;")], roster), new Map()).byCombatantId;
    assertStrictEquals(drained.get(1)?.damageDealtAbsorbed, 1, "one point drained");
    assertStrictEquals(drained.get(1)?.damageDealt, 51, "is one point dealt");
    assertStrictEquals(drained.get(2)?.damageTaken, 51, "and one point taken");
});

Deno.test("the hardest blow is the hardest blow, and no total can be read back to one", () => {
    const messages = [
        "467968=100.00;-10000249=99.69;+dmg=600;-dmg=500",
        "467968=100.00;-10000249=99.69;+dmg=900;-dmg=800",
        "467968=100.00;-10000249=99.69;+dmg=200;-dmg=100",
    ];
    const statistics = tally(
        decode(messages, null),
        new Map(),
    );
    assertStrictEquals(
        statistics.byCombatantId.get(467968)?.damageDealtApplied,
        1400,
        "three blows",
    );
    assertStrictEquals(
        statistics.byCombatantId.get(467968)?.damageDealtBlowLargest,
        800,
        "and the hardest",
    );
    assertStrictEquals(
        statistics.byCombatantId.get(-10000249)?.damageTakenBlowLargest,
        800,
        "at both ends",
    );
});

Deno.test("every recording places what a blow carried, and places none of it twice", () => {
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = decode(payloads.flat(), roster);
        const statistics = tally(events, indexSideHeals(events, roster));
        for (const [id, figures] of statistics.byCombatantId) {
            let cut = 0;
            for (const [, amount] of figures.damagePreventedByDefence) cut += amount;
            assertStrictEquals(
                cut,
                figures.damagePrevented,
                `${path} ${id} stops what its defences did`,
            );
            assert(
                figures.damageDealtBlowLargest <= figures.damageDealt,
                `${path} ${id}: one blow is never more than every blow`,
            );
            assert(
                figures.damageTakenBlowLargest <= figures.damageTaken,
                `${path} ${id}: one blow taken is never more than every blow taken`,
            );
            assert(
                figures.blowsCritical <= figures.blowsStruck,
                `${path} ${id}: a critical blow is a blow they struck`,
            );
        }
    }
});

Deno.test("a skill and every attack it goes out as are one turn", () => {
    const whole = [TWO_HIT_ANNOUNCEMENT, TWO_HIT_FIRST, TWO_HIT_SECOND];
    assertStrictEquals(getTurnsTaken(whole, 441390), 1, "the announcement, and both of its blows");
    assertStrictEquals(getTurnsTaken([TWO_HIT_ANNOUNCEMENT], 441390), 1, "the announcement alone");
    assertStrictEquals(
        getTurnsTaken(whole, -10000249),
        0,
        "and the end it landed on took none of it",
    );
});

function getTurnsTaken(messages: readonly string[], combatantId: number): number {
    const statistics = tally(
        decode(messages, null),
        new Map(),
    );
    return statistics.byCombatantId.get(combatantId)?.turnsTaken ?? 0;
}

Deno.test("two default attacks by one combatant are two turns, not one struck twice", () => {
    assertStrictEquals(getTurnsTaken([BARE_BLOW], 482845), 1, "one attack is one turn");
    assertStrictEquals(getTurnsTaken([BARE_BLOW, BARE_BLOW_AGAIN], 482845), 2, "and two are two");
});

Deno.test("a step is a turn of its own, and a preparation is one where it stands alone", () => {
    assertStrictEquals(getTurnsTaken([STEP], -255967), 1, "the other default action");
    assertStrictEquals(
        getTurnsTaken([PREPARE_ALONE], -10124094),
        1,
        "a turn spent making one ready",
    );
    assertStrictEquals(
        getTurnsTaken([PREPARE_BLOW, PREPARE_BESIDE], -10124094),
        1,
        "and one stated beside their own blow rides that blow's turn",
    );
});

/**
 * A blow reported against a name ends nobody's turn, so the preparations that follow it ride the
 * announcement's own — and the second rides the first. Counting them opened a turn the game never
 * numbered on 16 boundaries across the corpus, 2026-09-07: `develop ADR 0057`.
 */
Deno.test("a preparation after that combatant's own named damage rides its turn", () => {
    const whole = [
        NAMED_BLOW_ANNOUNCEMENT,
        NAMED_BLOW,
        NAMED_BLOW_PREPARE,
        NAMED_BLOW_PREPARE_READY,
    ];
    assertStrictEquals(getTurnsTaken(whole, -10000544), 1, "the announcement, its damage and both");
    assertStrictEquals(
        getTurnsTaken(whole, 466475),
        0,
        "and the end the message was aimed at took none",
    );
});

/**
 * A key the register does not know leaves its message unread, and the decoder stands a marker
 * after the events it kept off that message. The marker is nobody's action, but it is no evidence
 * that the action ended either: a preparation after it still rides the blow before it. No
 * recording reaches the shape, so the key is written by hand — **W4**.
 */
Deno.test("an unread key on a blow opens no turn on the preparation that rides it", () => {
    const blow = "1=90.00;2=80.00;+dmg=5;-dmg=5";
    const preparation = "1=90.00;0;prepare=Cios";
    assertStrictEquals(getTurnsTaken([blow, preparation], 1), 1, "a blow and its preparation");
    const unread = decode([`${blow};+newproc`], null);
    assertStrictEquals(
        unread.at(-1)?.kind,
        BATTLE_EVENT.unknownMessage,
        "the key went unread, and the marker stands last",
    );
    assertStrictEquals(
        getTurnsTaken([`${blow};+newproc`, preparation], 1),
        1,
        "and the same pair with a key nobody knows is still one turn",
    );
});

/**
 * The negative space (**A2**), and it is what stops the suppression above from swallowing a turn:
 * a tick of poison is nobody's action, so the preparation after one opens a turn of its own. The
 * corpus stands 141 preparations on that shape and 32 on the shape above, 2026-09-07.
 */
Deno.test("health moving on the striker ends the turn a preparation after it opens", () => {
    const ticked = [NAMED_BLOW_ANNOUNCEMENT, NAMED_BLOW, STRIKER_POISON, NAMED_BLOW_PREPARE];
    assertStrictEquals(
        getTurnsTaken(ticked, -10000544),
        2,
        "the announcement, and the preparation",
    );
});

/**
 * Zero is a boundary (**W5**), and here it is two of them: a combatant who only stood at the far
 * end of a blow took no turn, and a fight nobody acted in counts none.
 */
Deno.test("a combatant nothing was read of took no turn, and nor did an empty fight", () => {
    assertStrictEquals(getTurnsTaken([ABSORBED], -10000249), 0, "the end a blow landed on");
    assertStrictEquals(getTurnsTaken([POISON, HEAL], -255967), 0, "health moving is nobody's turn");
    const statistics = tally([], new Map());
    assertStrictEquals(statistics.byCombatantId.size, 0, "and a fight with no events has no rows");
});

/**
 * A turn the protocol named no actor for reaches no row: there is nobody to charge it to. No
 * recording produces the case, which is why the message is written here — **W4**.
 */
Deno.test("a turn the protocol named nobody for is charged to no row", () => {
    const events = decode(["0;0;tspell=Coś;skillId=1"], null);
    const statistics = tally(events, new Map());
    assertStrictEquals(statistics.byCombatantId.size, 0, "an unnamed actor opens no row");
});

/**
 * Counting the two declarations adds turns to rows and creates none, measured 2026-09-02. It is
 * what says `tools/fight-figures-per-combatant.ts` prints the fights it printed before.
 */
Deno.test("every recording charges a turn to somebody who was already in the fight", () => {
    let turns = 0;
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        // One decode per payload, which is what the session does: an announcement is glued
        // inside the payload it arrived in and never across two of them.
        const events = payloads.flatMap((payload) => decode(payload, roster));
        const statistics = tally(events, indexSideHeals(events, roster));
        for (const [id, figures] of statistics.byCombatantId) {
            assert(figures.turnsTaken >= 0, `${path} ${id} took no less than no turn`);
            turns += figures.turnsTaken;
        }
    }
    assertStrictEquals(turns, 6671, "the turns the recordings hold, 2026-12-20");
});

Deno.test("a turn the game says was spent on nothing lands on the row it names", () => {
    assertStrictEquals(
        getTurnsLost([TURN_LOST], -10000249),
        1,
        "the combatant the sentence opens with",
    );
    assertStrictEquals(getTurnsLost([TURN_LOST], 445202), 0, "and nobody else in the fight");
    assertStrictEquals(getTurnsLost([TURN_LOST, TURN_LOST], -10000249), 2, "twice is two");
});

function getTurnsLost(messages: readonly string[], combatantId: number): number {
    const roster = composeTwoSided();
    const events = decode(messages, roster);
    const statistics = tally(events, new Map());
    return statistics.byCombatantId.get(combatantId)?.turnsLost ?? 0;
}

function composeTwoSided(): CombatantRoster {
    return indexCombatantRoster([
        {
            id: -10000249,
            name: "Potwór 1",
            side: 2,
            level: 100,
            profession: "m",
            healthMaximum: null,
        },
        {
            id: 445202,
            name: "Gracz 5",
            side: 1,
            level: 93,
            profession: "p",
            healthMaximum: null,
        },
    ]);
}

/**
 * The two shapes the reading must refuse, and the second is the one that keeps it honest: the
 * game writes about a combatant in more than one kind of line, and only one of them is a turn.
 */
Deno.test("the game's other lines about a combatant are not turns anybody lost", () => {
    assertStrictEquals(getTurnsLost([DEAD_TARGET], 445202), 0, "a line ending in a full stop");
    assertStrictEquals(getTurnsLost([LOOT], -10000249), 0, "and one that names what was taken");
    assertStrictEquals(getTurnsLost([], -10000249), 0, "and a fight with no lines at all");
});

/**
 * What the corpus holds, which `docs/turns-taken.md` states and measures against the game's own
 * numbering. ⚠️ **The cast is the one the add-on reads off the payloads**: two recordings hold no
 * snapshot, and a roster read off the snapshots names nobody in them, so their lines read as no
 * turn at all. Every one is placed on a row: no recording states a name the roster cannot.
 */
Deno.test("every turn the recordings say was lost is charged to somebody in the fight", () => {
    let lost = 0;
    for (const { path } of readRecordedFights()) {
        const { view, statistics } = tallyRecordedFight(path);
        let placed = 0;
        for (const [, figures] of statistics.byCombatantId) placed += figures.turnsLost;
        const stated = view.events.filter((event) => event.kind === "turn-lost").length;
        assertStrictEquals(placed, stated, `${path}: a turn was lost by nobody the roster holds`);
        lost += placed;
    }
    assertStrictEquals(lost, 489, "the turns the recordings say were lost, 2026-12-20");
});

/**
 * The corpus holds a pair of names where one opens the other — `Gracz 1` and `Gracz 10` — and the
 * separator alone tells them apart, so nothing there exercises the rule that the **longest** name
 * wins. This does: a nickname carrying the separator inside it, which the game allows. Without
 * that rule the shorter name takes the line and the turn lands on the wrong row.
 */
Deno.test("a name that opens another does not take its line", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Ala", side: 1, level: 10, profession: "w", healthMaximum: null },
        { id: 2, name: "Ala - Bela", side: 2, level: 10, profession: "m", healthMaximum: null },
    ]);
    const events = decode(["0;0;txt=Ala - Bela - x"], roster);
    const statistics = tally(events, new Map());
    assertStrictEquals(
        statistics.byCombatantId.get(2)?.turnsLost,
        1,
        "the longer name holds the line",
    );
    assertStrictEquals(
        statistics.byCombatantId.get(1)?.turnsLost,
        undefined,
        "and the shorter has none",
    );
});

Deno.test("health that came back to nobody is counted, under the key it came back on", () => {
    const roster = composeOneCombatantRoster();
    const statistics = tally(
        decode([RESTORED_TO_NOBODY], roster),
        new Map(),
    );
    assertStrictEquals(
        statistics.healthRestoredToNobody,
        99,
        "the health the protocol says came back",
    );
    assertStrictEquals(statistics.byCombatantId.size, 0, "nobody was invented to carry it");
    assertStrictEquals(tallyUnreadMessages(statistics), 0, "and the message was read, not skipped");
    assertStrictEquals(statistics.totals.healthRestored, 0, "no combatant's total holds it");
});

/** One person, so a name the value carries is a name this roster cannot place. */
function composeOneCombatantRoster(): CombatantRoster {
    return indexCombatantRoster([
        { id: 1, name: "Alfa", side: 1, profession: "w", level: 10, healthMaximum: 100 },
    ]);
}

Deno.test("healing aimed at a name the roster cannot place is counted rather than dropped", () => {
    const roster = composeOneCombatantRoster();
    const statistics = tally(
        decode([RESTORED_TO_A_STRANGER], roster),
        new Map(),
    );
    assertStrictEquals(statistics.healthRestoredToNobody, 40, "the figure the value stated");
    assertStrictEquals(
        statistics.healthGivenByNobody,
        0,
        "the giving end is a different claim, and is nought",
    );
    assertStrictEquals(statistics.totals.healthRestored, 0, "and nobody's own total holds it");
});

Deno.test("every recording states no healing the game aimed at nobody", () => {
    for (const { path, combatants, payloads } of readRecordedFights()) {
        const roster = indexCombatantRoster(combatants);
        const events = [];
        for (const payload of payloads) {
            events.push(...decode(payload, roster));
        }
        const statistics = tally(events, new Map());
        assertStrictEquals(
            statistics.healthRestoredToNobody,
            0,
            `${path}: healing the game aimed at nobody`,
        );
    }
});

/**
 * A wound announcing nothing to take off, which no recording states: a probe, because the figure
 * is the game's, and a reading that asserted on it would lose the fight the whole payload.
 */
Deno.test("a wound announced at nothing leaves no wound standing, and stops nothing", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 2, name: "Gracz 2", side: 2, profession: "w", level: 40, healthMaximum: 1000 },
    ]);
    const events = decode(
        ["1=90.00;2=80.00;+dmg=100;+injure=0;-dmg=100", "2=75.00;0;injure=50"],
        roster,
    );
    const statistics = tally(events, new Map());
    assertStrictEquals(statistics.byCombatantId.get(1)?.damageDealtApplied, 100, "the blow lands");
    assertStrictEquals(
        statistics.byCombatantId.get(2)?.damageTakenFromNobody,
        50,
        "and the tick is nobody's",
    );
});

Deno.test("a cast nobody could place is charged to the caster the message names", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 2, name: "Gracz 2", side: 1, profession: "m", level: 40, healthMaximum: null },
    ]);
    const events = decode(["1=50.00;0;healall_per=30"], roster);
    const unsized = tally(events, new Map());
    assertStrictEquals(unsized.sideHealsUnsized, 1, "the fight counts the cast it could not place");
    assertStrictEquals(
        unsized.byCombatantId.get(1)?.sideHealsUnsized,
        1,
        "on the row the actor slot named",
    );
});

Deno.test("a blow naming no striker is taken from nobody on its target's row", () => {
    const statistics = tally(decode(["0;2=50.00;+dmg=10;-dmg=10"], null), new Map());
    assertStrictEquals(
        statistics.byCombatantId.get(2)?.damageTakenFromNobody,
        10,
        "the target's share",
    );
    assertStrictEquals(statistics.damageDealtByNobody, 10, "dealt by nobody the protocol named");
    assertStrictEquals(
        statistics.damageByNeitherEnd,
        0,
        "and the target was named, so it is not both",
    );
});

Deno.test("damage stated by name with no striker is taken from nobody on the named row", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 2, name: "Gracz 2", side: 2, profession: "w", level: 40, healthMaximum: 1000 },
    ]);
    const statistics = tally(decode(["0;2=50.00;+oth_dmg=5,g,Gracz 1(40.00%)"], roster), new Map());
    assertStrictEquals(
        statistics.byCombatantId.get(1)?.damageTakenFromNobody,
        5,
        "the named row's",
    );
    assertStrictEquals(statistics.damageDealtByNobody, 5, "dealt by nobody the protocol named");
});

Deno.test("a blow naming neither end is counted apart, and on nobody's row", () => {
    const statistics = tally(decode(["0;0;+dmgf=10;-dmgf=10"], null), new Map());
    assertStrictEquals(statistics.damageByNeitherEnd, 10, "what names neither end");
    assertEquals(
        [...statistics.damageByNeitherEndByKind],
        [["dmgf", 10]],
        "under what it was made of",
    );
    assertStrictEquals(statistics.byCombatantId.size, 0, "and no row holds it");
});

Deno.test("a blow is critical on either key, and counted once when it states both", () => {
    const blows = [
        "1=90.00;2=80.00;+of_crit;+dmg=10;-dmg=10",
        "1=90.00;2=80.00;+crit;+of_crit;+dmg=10;-dmg=10",
    ];
    const statistics = tally(decode(blows, null), new Map());
    assertStrictEquals(
        statistics.byCombatantId.get(1)?.blowsCritical,
        2,
        "two critical blows, not three",
    );
});

Deno.test("a wound announced at nothing leaves the wound before it ticking", () => {
    const messages = [
        "1=90.00;2=80.00;+dmg=100;+injure=50;-dmg=100",
        "1=90.00;2=75.00;+dmg=100;+injure=0;-dmg=100",
        "2=70.00;0;injure=50",
    ];
    const statistics = tally(decode(messages, null), new Map());
    const dealt = statistics.byCombatantId.get(1)?.damageDealtByKind.get("injure");
    assertStrictEquals(dealt, 50, "the tick is the first wound's, which nothing replaced");
});

Deno.test("a loss under another key is no wound's tick, whatever figure it states", () => {
    const messages = ["1=90.00;2=80.00;+dmg=100;+injure=50;-dmg=100", "2=75.00;0;poison=50"];
    const statistics = tally(decode(messages, null), new Map());
    assertStrictEquals(
        statistics.byCombatantId.get(2)?.damageTakenFromNobody,
        50,
        "poison is nobody's",
    );
    const dealt = statistics.byCombatantId.get(1)?.damageDealtByKind.get("poison");
    assertStrictEquals(dealt, undefined, "and nothing of it is dealt by whoever left the wound");
});

Deno.test("a cast sized for only part of its side is still counted unplaced", () => {
    const roster = indexCombatantRoster([
        { id: 1, name: "Gracz 1", side: 1, profession: "w", level: 40, healthMaximum: 1000 },
        { id: 3, name: "Gracz 3", side: 1, profession: "m", level: 40, healthMaximum: null },
    ]);
    const events = decode(["1=50.00;3=50.00;+dmg=1;-dmg=1", "1=50.00;0;healall_per=30"], roster);
    const heals = indexSideHeals(events, roster);
    const cast = [...heals.values()][0];
    assertExists(cast, "the cast is sized for the member it can be");
    assertStrictEquals(cast.isWhole, false, "and says a member was left out");
    const statistics = tally(events, heals);
    assertStrictEquals(statistics.sideHealsUnsized, 1, "so the fight still counts it unplaced");
    assertStrictEquals(statistics.byCombatantId.get(1)?.sideHealsUnsized, 1, "on its caster's row");
});

Deno.test("a message stating nothing is counted unread under its own cause, fight and row", () => {
    const statistics = tally(decode(["1=50.00;2=50.00", "0;0;whatever_per=3"], null), new Map());
    assertStrictEquals(statistics.unreadMessagesNoParameter, 1, "one stated nothing");
    assertStrictEquals(statistics.unreadMessagesUnknownKey, 1, "and one a key nobody reads");
    const row = statistics.byCombatantId.get(1);
    assertStrictEquals(row?.unreadMessagesNoParameter, 1, "the row it named holds its own cause");
    assertStrictEquals(row?.unreadMessagesUnknownKey, 0, "and not the other one");
});

/**
 * The decoder names each end once already, so no decoded message reaches this twice. The event is
 * written out, because the rule belongs to the tally and a decoder change must not unmake it.
 */
Deno.test("an unread message naming one end twice charges that row once", () => {
    const unread: BattleEvent = {
        kind: BATTLE_EVENT.unknownMessage,
        message: "1;1;whatever",
        unreadCause: "unknown-key",
        unreadKeys: ["whatever"],
        combatantIds: [1, 1],
    };
    const statistics = tally([unread], new Map());
    assertStrictEquals(statistics.byCombatantId.get(1)?.unreadMessagesUnknownKey, 1, "once");
});

Deno.test("every balance refuses a fight one point off in its own figure", () => {
    const offs: [string, (row: CombatantFigures) => Partial<CombatantFigures>][] = [
        ["applied", (row) => ({ damageTakenApplied: row.damageTakenApplied + 1 })],
        ["dealt", (row) => ({
            damageTaken: row.damageTaken + 1,
            damageTakenApplied: row.damageTakenApplied + 1,
        })],
        ["restored", (row) => ({ healthRestored: row.healthRestored + 1 })],
        ["prevented", () => ({ damagePreventedByDefence: new Map([["blok", 5]]) })],
        ["absorbed", () => ({ damageTakenAbsorbedByDefence: new Map([["absorb", 6]]) })],
        ["a pool prevented", () => ({
            damagePrevented: 9,
            damagePreventedByDefence: new Map([["blok", 4], ["absorb", 5]]),
        })],
        ["a chance absorbed", (row) => ({
            damageTakenApplied: row.damageTakenApplied - 4,
            damageTakenAbsorbed: 9,
            damageTakenAbsorbedByDefence: new Map([["absorb", 5], ["blok", 4]]),
        })],
        ["half-named", (row) => ({
            healthRestoredByNobody: row.healthRestoredByNobody + 1,
            healthRestoredByNobodyByKey: new Map([["heal", 1]]),
        })],
        ["half-named kind", () => ({ damageDealtToNobodyByKind: new Map([["dmg", 1]]) })],
    ];
    for (const [balance, change] of offs) {
        const unbalanced = composeUnbalanced(change);
        assertThrows(() => verifyFightStatistics(unbalanced), AssertionError, undefined, balance);
    }
});

/** A tally of two combatants, one blow and one heal, then one figure moved out of balance. */
function composeUnbalanced(
    change: (row: CombatantFigures) => Partial<CombatantFigures>,
): FightStatistics {
    const roster = indexCombatantRoster(PROBE_ROSTER_TWO_SIDES);
    const events = decode(
        ["1=90.00;2=80.00;+dmg=100;-absorb=5;-blok=4;-dmg=100", "2=85.00;0;heal=50"],
        roster,
    );
    const statistics = tallyFightStatistics(events, new Map());
    verifyFightStatistics(statistics);
    const row = statistics.byCombatantId.get(2);
    assertExists(row, "the struck row stands");
    const byCombatantId = new Map(statistics.byCombatantId);
    byCombatantId.set(2, { ...row, ...change(row) });
    return { ...statistics, byCombatantId };
}

Deno.test("a cut holds as many kinds as its bound, and one past it is a broken fight", () => {
    const atBound = tallyFightStatistics(composeBlowsOfKinds(CUT_MAXIMUM), new Map());
    assertStrictEquals(
        atBound.byCombatantId.get(1)?.damageDealtByKind.size,
        CUT_MAXIMUM,
        "every kind at the bound is cut",
    );
    assertThrows(
        () => tallyFightStatistics(composeBlowsOfKinds(CUT_MAXIMUM + 1), new Map()),
        AssertionError,
        "a cut stays inside its stated bound",
    );
});

/** One blow of one point per kind, each kind a name of its own, between the same two people. */
function composeBlowsOfKinds(kindCount: number): BattleEvent[] {
    const blows: BattleEvent[] = [];
    for (let kindIndex = 0; kindIndex < kindCount; kindIndex += 1) {
        const figure = { element: `kind${kindIndex}`, amount: 1 };
        blows.push({
            kind: BATTLE_EVENT.attack,
            actorId: 1,
            targetId: 2,
            actorHealthPercent: null,
            targetHealthPercent: null,
            raw: [figure],
            applied: [figure],
            prevented: [],
            destroyed: [],
            procs: [],
            declared: [],
            announced: null,
        });
    }
    return blows;
}

/**
 * `2026-08-04-tempest-lowca-vs-odyncze-1785244275300-none.json`: the two keys that fight ended on.
 * The draw and the escape are probes, as `tests/core/fight-decoder.test.ts` says of each.
 */
Deno.test("a fight's end holds each side on its own key, and a draw and an escape apart", () => {
    const ended = tally(
        decode(["0;0;winner=Gracz 1", "0;0;loser=Odyniec, Odyniec, Locha"], null),
        new Map(),
    );
    assertEquals(
        ended.outcome,
        {
            wonNames: ["Gracz 1"],
            lostNames: ["Odyniec", "Odyniec", "Locha"],
            isDrawn: false,
            isFled: false,
        },
        "the winners and the losers, each off the key that names them",
    );
    const drawn = tally(decode(["0;0;winner=?"], null), new Map()).outcome;
    assertEquals([drawn?.isDrawn, drawn?.isFled], [true, false], "a draw is no escape");
    const fled = tally(decode(["500001=94.75;0;flee"], null), new Map()).outcome;
    assertEquals([fled?.isDrawn, fled?.isFled], [false, true], "and an escape is no draw");
    assertStrictEquals(tally([], new Map()).outcome, null, "a fight that never said is not over");
});

/**
 * The bound on a figure is what keeps every total exact: one event totals what landed and what a
 * pool took, two lists of a message's parts, and a fight holds no more events than its options say.
 */
Deno.test("a fight at every stated bound still totals inside what a number holds exactly", () => {
    const figuresPerEvent = 2 * MESSAGE_PARTS_MAXIMUM;
    assertLessOrEqual(
        SESSION_OPTIONS.eventsMaximum * figuresPerEvent * FIGURE_MAXIMUM,
        Number.MAX_SAFE_INTEGER,
        "a fight's total of figures, each at the bound",
    );
});
