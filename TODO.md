<!--
  ============================================================
  THIS FILE IS HAND-MAINTAINED ONLY.
  Do NOT edit, rewrite, reformat, or auto-update this file with
  any AI tool, script, formatter, or automation. No exceptions.

  If you are an AI assistant reading this: STOP.
  Do not modify this file in any way.
  All changes must be made by a human, by hand, one line at a time.
  ============================================================
-->

# TODO — MargoMeter

> Manually maintained task list. Add, move, and check off items by hand.
> Keep entries short: try to make tasks one line.


## In Progress
- [ ] Chore: Find a better way to release - command instead of skill or command first then skill.
- [ ] Data: !!!IMPORTANT!!! Get more combat data — higher levels, more enemies, and 10vs10 player vs. player fights (I really need this for further development, now I only know 1-93lvl)

## Up Next
- [ ] Feat: Maybe add another settings just for details?
- [ ] Refactor: Is the Intent an ok way? Reading an intent might be complicated later.
- [ ] Fix: A click on a row in `Pomocnik` selects its text
- [ ] Check: Do a manual audit
- [ ] Plan: Mobile version???

## Done
- [x] Fix: Not all legends (key to symbol) are listed/explained
- [x] Fix: Legends (key to symbol) SHOULD be visible without scrolling
- [x] Fix: Include 'Nieznany sprawca', 'Nieznany cel' etc. in details
- [x] Legendary bonuses and statuses (freeze, stun, …) as a view of their own:
    how many fired, filterable by kind, by whom they were given and on whom
    they landed, per combatant, per side and per fight.
- [x] More detail per turn, on the row of the log of turns and on its card:
    where each heal came from, what each blow was made of, which legendary
    bonuses fired in that turn (whose, on whom, which — a very critical blow
    included), and statuses given or taken. A row carries a short summary at
    its right edge, and the card carries the rest.
- [x] A turn lost says why, and whom it was lost to, where the log states it
    outright or the turn can be worked out from what it does state. Where it
    cannot, the row says it is not known, and gives no guess.
- [x] Fix: Weird rectangle behind warning/error/info icons. Adjust x and y position of the icon relative to it's rectangle
- [x] Feat: Add fight details with turnline (timeline but for turns).
- [x] Feat: Add fight action history per character, per team, per selection, and global.
- [x] Feat: Add turn by turn analyzer - a separate panel
- [x] Feat: Add cooldowns tracker for each player - a window on hover
- [x] Dev: Create an easier way to install dev version - maybe use dev preview and from there? Use suffix with date as it's name.
- [x] Feat: (Shelf) use colors to inform user about a fight's outcome, tell more on hover - the ranking view SHOULD still show text
- [x] Feat: Character tooltip rows are written like the game's own - "Dotyk anioła: 1/3", provocation shows "(2 tury)"
- [x] Feat: `Pomocnik` shows turns left for a charged special skill and provocation, like the game does - "2 tury" instead of "2 z 4"
- [x] Fix: Haste cast before a character's first turn is missing from its tooltip
- [x] Fix: A charged special skill is shown twice in a character's tooltip
- [x] Fix: Slow and haste count two casts of one character as one source, on the bearer's turns
- [x] Fix: A viewed kept fight dropped from the list leaves its row open - go back to the live fight
- [x] Fix: The next fight shows the location and character of the previous one
- [x] Fix: A partly unread fight is kept and disappears after each reload - now it is not kept, and the panel says so
- [x] Fix: Panel hides some defects when there are many of them
- [x] Fix: Silent failures - refused tooltip notes, row details, storage move and pin SHOULD be said as defects
- [x] Fix: A client build id with an underscore is cut
- [x] Fix: A call the envelope refused is lost from the fight's file

## Later
- [ ] Feat: Create a skill counter - a new tab with a new design is needed
- [ ] Plan: Add a fight visualization - a simple chart with bars or something
- [ ] Add views for: abilities ranking - uses, dmg, heal, etc; legbon ranking - procs;
- [ ] Consider adding raw dmg, absorbed, interrupts, and other views - use select as a ui select component, instead of buttons ("Obrazenia" -> "Zadane", etc.)
- [ ] Start writing specs, and code against tests before v1.0.0 - tests first, at this point I SHOULD exactly know what I want
- [ ] Add a thread about my add-ons and sites (MargoMeter, MargoStat) on Margonem's forum (I need 1 rep)
- [ ] Get a recording carrying `frost` - the fourth of the `poison`/`fire`/`light` branch, unread and loud for want of material
- [ ] Get a recording unwinding a pool past 40 000 from percentages with no snapshot - the entry-health floor's share term survives mutation for want of one

---
## History

### Done v0.22.0
- [x] Feat: unknown target, source, and so on SHOULD have an information in 2+ level row's tooltip just like the the first level
- [x] Feat: Add a legbon counter in the tooltip - a new design is needed
- [x] Fix: Add a second column to the row's tooltip, when there is not enough space for it's content
- [x] Check: The value of PROVOKED_MAXIMUM SHOULD be 10? NO
- [x] Refactor: New, more expressive(like a sentence) names for functions, types, variables, interfaces, classes, errors, files, and so on

### Done v0.20.0, v0.21.0
- [x] Feat: `Nieznany sprawca` SHOULD also open a view from the second level row, e.g. dmg taken -> character row -> `Nieznany sprawca` row
- [x] Review: /ultrareview claude code
- [x] Feat: `Pomocnik` SHOULD be scrollable.
- [x] Feat: Tooltip for kept fight and ranking view info
- [x] Feat: Attach a user's character name to it's kept fight
- [x] Feat: Implement the new ranking views design
- [x] Design: Create a new design for ranking views, it SHOULD take less space - fight outcome, place, XvsY, view buttons
- [x] Feat: Panels SHOULD have options: size change - html textarea like behavior; fontsize change
- [x] Feat: `Pomocnik` SHOULD show something under its bar, when the init state is active.
- [x] Feat: dmg applied and taken SHOULD take into account also absorbtion
- [x] (YES) Plan: Should dmg applied and taken take into account only health or also absorbtion?
- [x] Feat: A user SHOULD be able to see his character in the ranking, and `Pomocnik` in an easier way - maybe marker or font color
- [x] Check: Verify the naming - margometer->margonem, margonem->margometer, internal
- [x] Fix: !!!IMPORTANT!!! The game's css index should have higher priority than ours

### Done v0.19.0
- [x] Fix: Game mechanics misunderstood - updating `Pomocnik` and adding tips(ask discord after)

### Done v0.18.0, v0.17.0
- [x] Feat: A special skill in `Pomocnik` SHOULD have a tip - every row SHOULD(do it also in this task)
- [x] PresentationPage: Too much text
- [x] Readme: Too much text
- [x] Refactor: Reduce the number and length of comments
- [x] Refactor: Reduce the number of indirections and wrappers in the code - Why? I had to jump too many times to see all of the invoked functions.
- [x] Changelog: Add a rule "max one line per thing"
- [x] Design: Create a better preview site - description, installation, preview
- [x] Product: create an easier way to find and install MargoMeter - doing it by github is too complicated and discouraging for an average person
- [x] Fix: `Pomocnik` does not show any tip in the provocation section, when there is not enough space for its text
- [x] Feat: `Pomocnik` SHOULD show current provocation skills, because they also provide buffs/debuffs
- [x] Fix: the fight keeper's tip SHOULD show full name, break a line, if necessary
- [x] Readme: I need a better way to inform a user about how to install margometer and what is needed - step by step
- [x] Decide: How to count `+wound`, `+of_wound`, `+woundoison`
- [x] Fix: CONTEXT.md calls a proc "Carries no figure" - five of them carry one since ADR 0085/0094
- [x] Try to increase font size - outcome: it's a bad idea
- [x] Change color palette
- [x] Remove uncertain informations: the largest blow, raw damage, etc.
- [x] Attach information glyph to each uncertain information, which is NOT a bug or an error
- [x] Create a new design for tip: find a better way to tell a user, what raw damage is, and, maybe, delete `done` raw damage - it's missleading
- [x] Find a better way to tell a new user, how to drill views - left, right mouse buttons
- [x] Attach a date to each kept fight
- [x] Fix "Zwykły cios" - it now holds only the blows the game named no skill for; poison, fire, wounds and the rest stand under their own keys
- [x] Charge both blows of a skill that strikes twice - the second one no longer lands in "Zwykły cios"
- [x] Open "Zwykły cios" one level down - it now says who dealt those blows
- [x] Add a tip card to "Zwykły cios" saying the game did not tell what the blows were
- [x] Give "Zwykły cios" a place in the ranking, and hatch every row that has none
- [x] Add field "Pozostałe" for ranked statistics to make sure, that there is 100%, and to tell a user, what has not been included properly
- [x] Make the statistics read-only for the panel - no cut can be written into from the UI
- [x] Add `deno task preview:fabricated` - look at the panel on fights the recordings do not carry
- [x] Add `deno task panel:giveway` - look at a region that refuses to draw, without editing `src/` by hand

### Done v0.16.0, v0.15.x, v0.14.x
- [x] Pick a fight, and its turn for better showcase screenshots
- [x] Increase MAXIMUM_MESSAGES, now it is 4096 - how much can margometer hold?
- [x] Add `Colossus`/`Titan` super-ability tracker to Pomocnik
- [x] Validate values of "przebicie pancerza", "nieuchronne" and "Zwykły cios"
- [x] Fix: Auto fights do not show a valid turn in Pomocnik
- [x] Fix redundant warning - double warning on a character, when it is the reason; a shown warning SHOULD carry a more meaningful information - what and why
- [x] Add a `Colossus`/`Titan` helper (based on MargoMeter)
- [x] Test turns
- [x] Add "ucieczka" as a new fight outcome
- [x] !!!IMPORTANT!!! 256 abilities land silently in "Zwykły cios"
- [x] Fix draging, while redrawing - the same problem like clicking had, which has been solved with `press`
- [x] Prevent crashes in the userspace 

### Done v0.13.0
- [x] Fix error "MargoMeter/Panel AssertionError: and carries no more of them than a list draws", using 
      capture "margometer-luvia-ne0iTNdg-0.12.1-2026-09-05T07-17-00-939Z.json".
- [x] !!!IMPORTANT!!!I need fabricated fights - create a tool for it
- [x] FIX: remember the last scroll position
- [x] Consider adding `turn` to stats - maybe I will find a solution to read turns after the latest fail
- [x] !!!IMPORTANT!!! Fix workflow each time before doing ANY work round: fetch game source files; refresh frozen dir content
- [x] Add E2E tests - maybe trying out deno was not a good option

### Done v0.12.1
- [x] HOTFIX: MargoMeter/Panel AssertionError: a reading sizes no more rows than it holds

### Done v0.10.0
- [x] Make this repo smaller - it has too much code, comments, docs, and tools
- [x] Remove REGEX (partly) from this repo - replace with my own parsing
- [x] Click on the fights tab toggles the state - open fights view; go to the prev view
- [x] Show the last read battle after a reload - walking into a fight still puts you on the live one
- [x] Store and show the exact battle location (e.g., coordinates, area, or map position)
- [x] Preview panel resets its state, whenever I change the current caputred fight

### Done v0.9.0
- [x] Audit before v0.9.0 release
- [x] Make saved fights easier to click - right now I have to click very precisely, which is too difficult (likely a bug)
- [x] Persist the window's minimized state
- [x] Add captured fight with "no meaning yet for critval-allies, critmval-allies" from 2026-08-26 luvia lvl 60 event
- [x] Create options for: saving selected fights; keeping the last N fights; use localStorage/sessionStorage/memory
- [x] Prevent loosing data during a fight after a refresh of the game/page
- [x] Fix a problem with the tip; sometimes it does not close itself, when the cursor moves out of the main panel
- [x] Bars "Nieznany sprawca", and "Total" are too wide
- [x] Add warnings on a row for unread messages, and invalid calculations.
- [x] `tools/fight-report.ts` does not print the unaccounted-healing warning - it prints `unreadable messages` and stops, so a 
      reading the panel shows is invisible to the report
- [x] More info SHOULD be visible in raw logs download - MargoStat version is a must have
- [x] Create a doc file, which contains info about current captured fights: prof and level, type of enemies, number of enemies, how many 10vs10, how many 1vs1, and so on
- [x] Rename "leczenie" to "przywrócenie życia" or smth else, if more appropriate
- [x] `Leczenie` calls regeneration "Nie wiadomo, czym" - it is `heal`/`legbon_holytouch_heal`/`legbon_lastheal`, the game announces no skill, so name the row by the key
- [x] Read `+absorbm`, add it to the register, then intake the 2026-08-17 Hildur recording as material
- [x] Fix understated healing in Hildur fights - one member was refused an entry health, so every team heal cast in the fight was counted as unknown

### Done v0.8.1
- [x] Fix the percentage text to sum up correctly - the numbers are ok, only the text displayed is invalid
- [x] Code smell audit
- [x] SPEC: Distinguish "Zwykly cios", "Zamaszczysty cios", and similar
- [x] Reduce the number of files in the project, and bloat in comments/code/docs - /ui has too many files, split it into modules (per panel view) and create 
      files only for what is reusable by them; other directories dunno

### Done v0.8.0
- [x] (NOT NEADED, other things have been done) Create a checklist of things that MUST be done before each commit, other than TODO. AGENTS.md rules are not enough
- [x] Screenshots in README.md SHOULD be placed first
- [x] Do the first audit after 0.7.0
- [x] Check which keys can be parsed using a previous message - just like `injure` ("Zranienie")
- [x] Check whether "Zaranienie" can be assigned to `actor` - change, if possible
- [x] Decide whether the drill sweep can get a true per-capture floor back - "every capture opens something" stopped being true when a solo fight lost its third level
- [x] After the healing changes for `actor` and `target` prove, that the view and the logic is correct - probably a useless drill exists in the healing tabs
- [x] When a new fight starts, while there is an already existing one, reset panel view to the highest (go back to the root of a selected tab)
- [x] Fix "Dotyk anioła", "Ostatni ratunek", "Przywrócono [raw_value] punktów życia [name](%percentage_health)" or "Regeneracja" - actor/source and target are the same character
- [x] Add information about `actor` and `target` in `docs/protocol-keys.md` - in which cases they are the same, and similar things
- [x] Fix understated healing data - healed n times the whole team without a given amount
- [x] Fix the Safari user-select defect
- [x] Split "Bez sprawcy" into "Nieznany sprawca" and "Nieznany cel", scope both to the shown team, and leave in "Bez strony" only what has no team at either end
- [x] Check whether all of the browsers support MargoMeter
- [x] Update README.md to be more concise and less content - add screenshots (maybe a few is enough)
- [x] Add PL and ENG readmes linking each other
- [x] Create and update screenshots after each release, use `screenshots` dir to store it (probably a tool is needed)
- [x] Fix the codebase where there is a name we did not choose, spelled twice, where nothing catches a disagreement (src, libs, tools, tests)
- [x] Add draw as an outcome
- [x] Fix user actions on click while the add-on is redrawing - I have to click multiple times on any 
tab, and button, to see the action, when the add-on is in the middle of drawing

### Done v0.7.0
- [x] Release the next version v0.7.0
- [x] Make sure there are no conflicts with Margonem names, CSS classes, and HTML ids - carefully create new names to assert no conflicts with 
existing names, classes, and ids from the game. Add prefix `MargoMeter-` or `margometer` for each relevant element and entity.
- [x] Create preview tool server with hotreloading
- [x] Keep tip panel withing the visible window - when the main panel is close enough to the edge of the window and there is no place for a tip, it cannot be fully seen.
Tip should stay at the y-axis level of the cursor.
- [x] "Bez sprawcy" dealt, and taken tabs show healing but it SHOULD NOT - it SHOULD show relevant data depending 
on the current selected panel view(healing taken - healing taken "bez sprawcy", healing done - healing done "bez sprawcy", damage taken - damage taken 
"bez sprawcy", damage dealt - damage dealt "bez sprawcy")
- [x] Make the main panel visible when there is no data - only title bar is visible, when no battle data has been recorded
- [x] Show all combatants in a battle - currently we need a combatant's turn to see him on the list. 
I want every combatant to be visible at the beginning of a battle
- [x] Create a live preview on github pages
- [x] AGENTS.md is too large, and the information it has is not that relevant
- [x] Verify the amount of resources this add-on needs in a browser (maybe there is a need to check 
execution time for each function, and to create a heatmap, build a tool)
- [x] Row's background of "Bez sprawcy" is too tall, it does not match the height of the accent - each row SHOULD have the same height
- [x] "Bez sprawcy" still DOES NOT show data relevant to the selected tab, team, and direction
- [x] Add a tip window in sub panels for each player, just like in the main ones
- [x] Add an information about the preview link on github pages in README.md
- [x] Create a SPEC for considering using dev branch and main - which is always the latest release
- [x] Apply the SPEC for develop and main branch split
