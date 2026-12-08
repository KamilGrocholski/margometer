/**
 * The published skill table, read off the page and frozen.
 *
 * Every row below is invented. The page is the operator's own writing and none of its sentences
 * enter this repository (`NOTICE.md`), so what a transcript would prove here — that the reader
 * matches the real page — is proved instead by the frozen reading, which is a transcript and is
 * in git: `tests/repository/skill-durations.test.ts` holds it against `captures/`.
 */

import { assert, assertEquals, assertStrictEquals, assertThrows } from "@std/assert";
import { HTML_CHARACTERS_MAXIMUM } from "#/libs/html-text.ts";
import { SKILL_EFFECTS_MAXIMUM, SKILLS_DATED_MAXIMUM } from "#/src/core/aura-standing.ts";
import { BLOWS_GRANTED_MAXIMUM, SKILLS_GRANTING_MAXIMUM } from "#/src/core/fight-decoder.ts";
import { COOLDOWN_TURNS_MAXIMUM, SKILLS_COOLING_MAXIMUM } from "#/src/core/fight-turns.ts";
import { SkillTableError } from "#/tools/margometer-tool-error.ts";
import {
    CACHE_ROOT,
    composeAuraSkills,
    composeGrantedBlows,
    composeShoutSkills,
    composeSkillCooldowns,
    EFFECTS_MAXIMUM,
    readCachedSkillTable,
    readFrozenSkillTable,
    requireSkillsOfMargonemApi,
    ROWS_MAXIMUM,
} from "#/tools/skill-table.ts";

Deno.test("a duration is read off the level it is stated on, and none where none is", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("264", "taken_dmg_per-all=6@8,7@8;<br>cooldown=8"),
    );
    assertStrictEquals(skills.length, 1, "one row, one skill");
    assertEquals(skills[0]?.effects, [
        { key: "taken_dmg_per-all", turns: [8, 8], amounts: [6, 7], values: [6, 7] },
        { key: "cooldown", turns: [], amounts: [], values: [8] },
    ], "the marked half is the turns, the half in front of it the value, and none is none");
});

/** Eight cells, which is what the page serves: id, tags, name, description, prof, levels, … */
function composeRow(id: string, effects: string): string {
    return `<tr><td>${id}&nbsp;</td><td> spl</td><td>Nazwa&nbsp;</td><td>Opis&nbsp;</td>` +
        `<td>4&nbsp;</td><td>10&nbsp;</td><td>${effects}&nbsp;</td><td>reqp=m&nbsp;</td></tr>`;
}

Deno.test("a level stating no duration is passed over rather than read as nothing", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("7", "critmval_l=1,2,3;<br>slowfreeze_per=45@2,50@3"),
    );
    assertEquals(skills[0]?.effects, [
        { key: "critmval_l", turns: [], amounts: [], values: [1, 2, 3] },
        { key: "slowfreeze_per", turns: [2, 3], amounts: [45, 50], values: [45, 50] },
    ], "a run of plain values is a duration nowhere, not a duration of zero");
});

Deno.test("a value the page writes as arithmetic is read as no duration at all", () => {
    // `mana=0.3*cplvl` and `dmg-target_absolute=10*cplvl` are stated per level and dated nowhere.
    const skills = requireSkillsOfMargonemApi(composeRow("8", "mana=0.3*cplvl,0.32*cplvl"));
    assertEquals(
        skills[0]?.effects,
        [{ key: "mana", turns: [], amounts: [], values: [] }],
        "nothing marked, and no figure a reading could use",
    );
});

Deno.test("a page of another shape is refused rather than read off by one", () => {
    // Read off by one, the description column lands where the effects were — and a duration
    // drawn from prose is the number that might be wrong looking exactly like one that is right.
    const short =
        "<tr><td>264&nbsp;</td><td>Nazwa&nbsp;</td><td>taken_dmg_per-all=6@8&nbsp;</td></tr>";
    assertThrows(
        () => requireSkillsOfMargonemApi(short),
        SkillTableError,
        "columns",
        "a row of the wrong width leaves the table with no row it will take",
    );
    assertThrows(
        () => requireSkillsOfMargonemApi(composeRow("89", "aura-sa_per=11@8") + short),
        SkillTableError,
        "columns",
        "a row of the wrong width is refused beside rows of the right one",
    );
    assertThrows(
        () => requireSkillsOfMargonemApi(""),
        SkillTableError,
        "columns",
        "and so does no page",
    );
    assertEquals(
        requireSkillsOfMargonemApi(`<tr><th>id</th></tr>${composeRow("89", "aura-sa_per=11@8")}`)
            .map((skill) => skill.id),
        [89],
        "a row holding no cell is no row of the table",
    );
});

Deno.test("a manifest that stands and cannot be read is refused, and none is no reading", () => {
    const held = Deno.cwd();
    const directory = Deno.makeTempDirSync({ prefix: "margometer-cache-" });
    try {
        Deno.chdir(directory);
        assertStrictEquals(readCachedSkillTable(), null, "nothing cached is an answer");
        // A directory where the manifest stands: there, and no text to read off it.
        Deno.mkdirSync(`${CACHE_ROOT}provenance.json`, { recursive: true });
        assertThrows(() => readCachedSkillTable(), SkillTableError, "cannot be read");
    } finally {
        Deno.chdir(held);
        Deno.removeSync(directory, { recursive: true });
    }
});

Deno.test("a page is read up to its bound in rows and refused one past it", () => {
    const serving = (count: number) =>
        Array.from({ length: count }, (_, rowIndex) => composeRow(String(rowIndex), "")).join("");
    assertStrictEquals(requireSkillsOfMargonemApi(serving(ROWS_MAXIMUM)).length, ROWS_MAXIMUM);
    assertThrows(
        () => requireSkillsOfMargonemApi(serving(ROWS_MAXIMUM + 1)),
        SkillTableError,
        "more than",
    );
});

Deno.test("a page past the length one is walked to is refused before a row is read", () => {
    const row = composeRow("7", "");
    const padded = (length: number) => `${row}${" ".repeat(length - row.length)}`;
    assertStrictEquals(
        requireSkillsOfMargonemApi(padded(HTML_CHARACTERS_MAXIMUM)).length,
        1,
        "a page at the bound is read",
    );
    assertThrows(
        () => requireSkillsOfMargonemApi(padded(HTML_CHARACTERS_MAXIMUM + 1)),
        SkillTableError,
        "past the",
    );
});

Deno.test("a skill is read up to its bound in effects and refused one past it", () => {
    const stating = (count: number) =>
        composeRow("7", Array.from({ length: count }, () => "aura-sa_per=11@8").join(";"));
    const [skill] = requireSkillsOfMargonemApi(stating(EFFECTS_MAXIMUM));
    assertStrictEquals(skill?.effects.length, EFFECTS_MAXIMUM, "at the bound, every effect");
    assertThrows(
        () => requireSkillsOfMargonemApi(stating(EFFECTS_MAXIMUM + 1)),
        SkillTableError,
        "more than",
    );
});

Deno.test("the skills reaching a side are carried up to their bound and refused one past it", () => {
    const reaching = (count: number) =>
        requireSkillsOfMargonemApi(
            Array.from({ length: count }, (_, rowIndex) =>
                composeRow(String(rowIndex + 1), "aura-sa_per=11@8")).join(""),
        );
    assertStrictEquals(
        composeAuraSkills(reaching(SKILLS_DATED_MAXIMUM)).length,
        SKILLS_DATED_MAXIMUM,
        "at the bound, every one",
    );
    assertThrows(
        () => composeAuraSkills(reaching(SKILLS_DATED_MAXIMUM + 1)),
        SkillTableError,
        "more than",
    );
});

Deno.test("a manifest naming a page that is gone is refused, naming what fetches one", () => {
    const held = Deno.cwd();
    const directory = Deno.makeTempDirSync({ prefix: "margometer-cache-" });
    try {
        Deno.chdir(directory);
        const pagePath = `${CACHE_ROOT}skills.html`;
        const manifest = { url: "u", fetchedAt: "t", pagePath, pageLength: 1 };
        Deno.mkdirSync(CACHE_ROOT, { recursive: true });
        Deno.writeTextFileSync(`${CACHE_ROOT}provenance.json`, JSON.stringify(manifest));
        assertThrows(() => readFrozenSkillTable(), SkillTableError, "margonem:skills fetch");
        Deno.writeTextFileSync(pagePath, "");
        assertThrows(() => readFrozenSkillTable(), SkillTableError, "is empty", "nor one empty");
        Deno.writeTextFileSync(
            `${CACHE_ROOT}provenance.json`,
            JSON.stringify({ ...manifest, fetchedAt: "" }),
        );
        assertThrows(() => readCachedSkillTable(), SkillTableError, "empty date", "nor undated");
        Deno.writeTextFileSync(`${CACHE_ROOT}provenance.json`, JSON.stringify(manifest));
        assertStrictEquals(readCachedSkillTable()?.fetchedAt, "t", "while a dated one is read");
    } finally {
        Deno.chdir(held);
        Deno.removeSync(directory, { recursive: true });
    }
});

Deno.test("a row whose id is not a number is refused, not passed over", () => {
    assertThrows(
        () =>
            requireSkillsOfMargonemApi(
                composeRow("89", "aura-sa_per=11@8") + composeRow("id", "aura-sa_per=11@8"),
            ),
        SkillTableError,
        "row 2 states no id",
        "a skill passed over would be missing from every table frozen off the page",
    );
});

/**
 * ⚠️ **The shout is the one key whose value is a count of characters** rather than a share, and it
 * is what the panel expands a provocation over. `FROZEN_SKILL_DURATIONS` keeps turns and drops
 * values, so this is the only place the count is read off a page shape. **develop ADR 0063.**
 */
Deno.test("a shout is carried by its own turns and by the fewest characters it covers", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("188", "shout=6@3,7@3,8@3;<br>alllowdmg=1@5;<br>red-sa=6") +
            composeRow("89", "aura-sa_per=11@8;<br>cooldown=6"),
    );
    assertEquals(
        composeShoutSkills(skills),
        [{ id: 188, turns: 3, coverageMinimum: 6 }],
        "three turns of its own where the skill's longest is five, and six at its lowest level",
    );
    assertEquals(
        composeAuraSkills(skills).find((skill) => skill.id === 188),
        { id: 188, turns: 5 },
        "the aura reading of the same skill is still the longest of its effects",
    );
});

Deno.test("a shout the page dates nowhere is carried nowhere", () => {
    const skills = requireSkillsOfMargonemApi(composeRow("188", "shout=6;<br>alllowdmg=1@5"));
    assertEquals(composeShoutSkills(skills), [], "a count with no turns beside it holds nobody");
});

Deno.test("only the skills reaching a side are carried, at the longest they state", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("188", "shout=6@3;<br>alllowdmg=1@5;<br>red-sa=6") +
            composeRow("8", "manaendest=40,45") +
            composeRow("89", "aura-sa_per=11@8;<br>cooldown=6"),
    );
    assertEquals(
        composeAuraSkills(skills),
        [{ id: 188, turns: 5 }, { id: 89, turns: 8 }],
        "the one reaching nobody is left behind, and the one stating two takes the longer",
    );
    assert(
        composeAuraSkills(skills).length < skills.length,
        "a side's table is the smaller of the two",
    );
});

/**
 * ⚠️ **This key is stated with no `@` anywhere on the page.** A walk that reads a value only
 * beside a duration reads the key and throws away the one figure it carries — which is what the
 * reader did until **develop ADR 0078**.
 */
Deno.test("a granted blow is read where the page states no duration beside it", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("239", "energy=10;<br>add_attacks=1;<br>cooldown=2") +
            composeRow("89", "aura-sa_per=11@8"),
    );
    assertEquals(
        composeGrantedBlows(skills),
        [{ id: 239, blowsGrantedMinimum: 1 }],
        "the skill granting one is carried, and the one granting none is left behind",
    );
});

Deno.test("a grant stated per level is carried at the fewest the page states", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("283", "add_attacks=2,2,3;<br>cooldown=4"),
    );
    assertEquals(
        composeGrantedBlows(skills),
        [{ id: 283, blowsGrantedMinimum: 2 }],
        "the panel does not know the caster's level, so it relies on what holds at every one",
    );
});

/** What the add-on asserts of the tables is refused at the page, both sides of each edge. */
Deno.test("a shout or a grant the add-on could not hold is refused, and the least it holds is read", () => {
    const shouting = (effect: string) =>
        composeShoutSkills(requireSkillsOfMargonemApi(composeRow("188", effect)));
    assertEquals(shouting("shout=1@1"), [{ id: 188, turns: 1, coverageMinimum: 1 }], "the least");
    assertThrows(() => shouting("shout=1@0"), SkillTableError, "no turn");
    assertThrows(() => shouting("shout=0@1"), SkillTableError, "covering nobody");
    const granting = (count: number) =>
        composeGrantedBlows(requireSkillsOfMargonemApi(composeRow("239", `add_attacks=${count}`)));
    assertEquals(granting(1), [{ id: 239, blowsGrantedMinimum: 1 }], "one blow is a grant");
    assertThrows(() => granting(0), SkillTableError, "no blow");
    assertEquals(
        granting(BLOWS_GRANTED_MAXIMUM - 1),
        [{ id: 239, blowsGrantedMinimum: BLOWS_GRANTED_MAXIMUM - 1 }],
        "as many as an announcement reaches",
    );
    assertThrows(() => granting(BLOWS_GRANTED_MAXIMUM), SkillTableError, "past the");
});

Deno.test("the skills granting a blow are carried up to their bound and refused one past it", () => {
    const granting = (count: number) =>
        requireSkillsOfMargonemApi(
            Array.from({ length: count }, (_, rowIndex) =>
                composeRow(String(rowIndex + 1), "add_attacks=1")).join(""),
        );
    assertStrictEquals(
        composeGrantedBlows(granting(SKILLS_GRANTING_MAXIMUM)).length,
        SKILLS_GRANTING_MAXIMUM,
        "at the bound, every one",
    );
    assertThrows(
        () => composeGrantedBlows(granting(SKILLS_GRANTING_MAXIMUM + 1)),
        SkillTableError,
        "more than",
    );
});

/** The tool reads as many effects as the add-on does, so no row it freezes asserts there. */
Deno.test("a skill's effects are bounded where the add-on bounds them", () => {
    assertStrictEquals(EFFECTS_MAXIMUM, SKILL_EFFECTS_MAXIMUM, "one bound, the add-on's");
});

Deno.test("a grant the page writes as arithmetic is carried nowhere", () => {
    const skills = requireSkillsOfMargonemApi(composeRow("283", "add_attacks=0.5*cplvl"));
    assertEquals(composeGrantedBlows(skills), [], "a figure nothing could read is not a grant");
});

/** The cooldown has no `@`, so it is the one figure the durations table drops (ADR 0058). */
Deno.test("a cooldown is carried level by level, and a skill stating none is left behind", () => {
    const skills = requireSkillsOfMargonemApi(
        composeRow("89", "aura-sa_per=11@8;<br>cooldown=6") +
            composeRow("21", "fire=5;<br>cooldown=1,1,2") +
            composeRow("7", "energy=10"),
    );
    assertEquals(
        composeSkillCooldowns(skills),
        [{ id: 89, cooldowns: [6] }, { id: 21, cooldowns: [1, 1, 2] }],
        "every level kept, because which of them a fight may draw is the core's to say",
    );
});

Deno.test("a cooldown the add-on could not hold is refused, and the least and most it holds are read", () => {
    const cooling = (turns: number) =>
        composeSkillCooldowns(requireSkillsOfMargonemApi(composeRow("89", `cooldown=${turns}`)));
    assertEquals(cooling(0), [{ id: 89, cooldowns: [0] }], "none is a cooldown the table states");
    assertEquals(cooling(1), [{ id: 89, cooldowns: [1] }], "and one beside it");
    assertEquals(
        cooling(COOLDOWN_TURNS_MAXIMUM),
        [{ id: 89, cooldowns: [COOLDOWN_TURNS_MAXIMUM] }],
        "as long as the add-on reads",
    );
    assertThrows(() => cooling(COOLDOWN_TURNS_MAXIMUM + 1), SkillTableError, "past the");
    const stating = (count: number) =>
        requireSkillsOfMargonemApi(
            Array.from({ length: count }, (_, rowIndex) =>
                composeRow(String(rowIndex + 1), "cooldown=1")).join(""),
        );
    assertStrictEquals(
        composeSkillCooldowns(stating(SKILLS_COOLING_MAXIMUM)).length,
        SKILLS_COOLING_MAXIMUM,
        "at the bound, every one",
    );
    assertThrows(
        () => composeSkillCooldowns(stating(SKILLS_COOLING_MAXIMUM + 1)),
        SkillTableError,
        "more than",
    );
});
