[Polski](README.md) · **English**

# MargoMeter

A damage meter for [Margonem](https://www.margonem.pl/): a panel over the game counts the fight as
it happens, and a details window takes it apart turn by turn. SKADA or Details!, for Margonem.

## See it live

**[kamilgrocholski.github.io/margometer][preview]** replays a recorded fight in your browser, with
no game behind it, and opens with the install: what you need first, the button, and the version
behind it.

[preview]: https://kamilgrocholski.github.io/margometer/

## Install

1. **Install a userscript manager** in a desktop browser: [Tampermonkey][tampermonkey] (Chrome,
   Edge, Firefox, Safari) or [Violentmonkey][violentmonkey] (not Safari).
2. **In Chrome and Edge, turn on user scripts** on the extension's own page, in
   `chrome://extensions`. Without it nothing runs and nothing says so. In Safari, enable the manager
   in the browser's extension settings instead.
3. **Click “Install” on [the add-on's page on Greasy Fork][install]** — the manager offers to
   install it. Earlier releases are on [the releases page][latest].
4. **Open the game and start a fight.** The panel appears over it. If it does not, go back to
   step 2.

An installed copy checks for a newer version on its own.

[install]: https://greasyfork.org/en/scripts/610629-margometer
[latest]: https://github.com/KamilGrocholski/margometer/releases/latest
[tampermonkey]: https://www.tampermonkey.net/
[violentmonkey]: https://violentmonkey.github.io/

## The panel

The panel counts from the first turn: who dealt how much, who took how much, who healed how much,
and with what. A click on a row goes a level deeper, a pointer on a combatant opens their card, and
the second window beside it says whose turn it is and who is charging a special attack. Finished
fights stay on the shelf.

<table>
<tr>
<td valign="top" align="center">
<img src="screenshots/panel-ranking.png" width="390"
alt="Combatants ranked by damage taken, with the second window beside the panel">
<br><sub><b>The ranking</b></sub>
<br><br>
<img src="screenshots/panel-deep.png" width="390"
alt="The deepest level: what passed between the two">
<br><sub><b>The third level</b></sub>
<br><br>
<img src="screenshots/panel-shelf.png" width="390"
alt="The shelf of fights that are still kept">
<br><sub><b>The shelf</b></sub>
</td>
<td valign="top" align="center">
<img src="screenshots/panel-opened.png" width="390"
alt="An opened row: who the damage came from">
<br><sub><b>An opened row</b></sub>
<br><br>
<img src="screenshots/panel-half-named.png" width="390"
alt="The unknown source opened: whom it reached and with what">
<br><sub><b>The unknown source</b></sub>
</td>
</tr>
<tr>
<td colspan="2" align="center">
<img src="screenshots/panel-card.png" width="530"
alt="A combatant's card open beside the panel">
<br><sub><b>A combatant's card</b></sub>
</td>
</tr>
</table>

## The details window

The chart icon on the panel's bar, or "Szczegóły" beside a fight on the shelf, opens the fight in a
large window over the game — a fight still going too, which the window then follows. Along the top
runs the turn line, a stroke for every turn of both sides, and a click pins a turn, so every tab
shows the fight as it stood after it. On the right, the window tells about whatever is pointed at: a
combatant, a turn, a skill. "Wszyscy", "My" and "Oni" narrow every tab to a side.

### Ranking

Every combatant after the chosen turn: damage dealt and taken, healing given and received, and what
that turn added. A header sorts, and a click on a row goes into it as it does in the panel.

<img src="screenshots/panel-details-ranking.png" width="800"
alt="The Ranking tab: the combatants in a table after the fight's last turn">

### Course

Damage dealt and taken, healing and what was absorbed, turn by turn for both sides — per turn,
running, or each combatant on their own.

<img src="screenshots/panel-details-course.png" width="800"
alt="The Course tab: bars of damage and healing turn by turn, for each side apart">

### Overview

The fight in figures — combatants, skill uses, gaps in effects, skills that waited ready, and those
nobody used — and under them every combatant's health over the whole fight, with their turns and
skills.

<img src="screenshots/panel-details-overview.png" width="800"
alt="The Overview tab: the fight's figures, and every combatant's health below them">

### Skills

A row is a skill, a mark on it is each use, and the cooldown stands under the name. A click on the
name opens the skill out over the combatants who used it.

<img src="screenshots/panel-details-skills.png" width="800"
alt="The Skills tab: every use of every skill along the fight">

### Effects

What stood on whom and for how many of their own turns, and where an effect was gone for a moment
and came back.

<img src="screenshots/panel-details-effects.png" width="800"
alt="The Effects tab: bars of effects on every combatant, with the gaps outlined">

### Bonuses and statuses

Legendary bonuses, stuns, freezes, wounds and lost turns — who gave them, to whom, from side to side
and on oneself. A click on a row shows every firing.

<img src="screenshots/panel-details-bonuses.png" width="800"
alt="The Bonuses and statuses tab: a table of firings, chosen by giver and receiver">

### Turns

A log of every turn of the fight: who, with what, at whom, and how much. A pointer on one shows the
whole turn, and a click pins it.

<img src="screenshots/panel-details-turns.png" width="800"
alt="The Turns tab: the fight's log, a row for every turn">

### Combatant

One combatant over their own turns: health, every skill with its cooldown, for your own character
the cooldowns the game stated too, and every status that stood on them.

<img src="screenshots/panel-details-person.png" width="800"
alt="The Combatant tab: one combatant's health, turns, skills and statuses">

## Support

If MargoMeter is useful to you, you can [buy me a coffee on buycoffee.to][coffee], BLIK included.

[coffee]: https://buycoffee.to/kamil-grocholski
