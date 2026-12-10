# 0064. A person's cooldowns stand on their own tab, which no other repeats

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

ADR 0058 gave the details window two tabs on the axis of one person's own turns: _Odnowienia_ and
_Postać_. Both drew the person's health, their turns and a lane for each of their skills' cooldowns,
under the same line of people to choose from. _Postać_ also drew the person's statuses, with tiles
above the chart. Only _Odnowienia_ drew a row of the turns where the game stated a cooldown, and a
note saying whether the track came from the game or was worked out from the skill table.

## Decision

Decided with the maintainer on 2026-12-10.

**The window has one tab for a person, _Postać_, and it carries everything _Odnowienia_ drew.** The
row of the game's statements stands under the cooldown lanes and above the statuses, and the note on
where the track came from stands under the chart. A person chosen from any tab opens on it.

Rejected: **_Odnowienia_ redrawn for everybody**, every caster's lanes on the whole fight's axis, as
_Efekty_ draws statuses. That is a new chart, not the end of a repeated one.

Rejected: **_Postać_ without cooldowns**, which leaves the lanes on _Odnowienia_ only. The two tabs
would still stand on one person's axis under one line of people.

## Consequences

- `tests/ui/panel-details.test.ts` holds that _Postać_ opens on the reader, with the row of the
  game's statements and the note that the game set the track, and that anybody else's has neither.
- A person chosen opens _Postać_ from every tab, since no other tab chooses a person.
