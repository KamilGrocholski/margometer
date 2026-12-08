# 0059. An open details window stands over the game's windows and under its captcha

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

ADR 0058 put the details window inside the panel's host, and the host stands on the game's interface
layer, `10`, so that every window, menu and alert the game opens covers the panel
(`develop ADR 0114`). The details window took that layer with it. A window of the game's, its chat
or one of its menus opened over the details window and cut into the turn axis the window exists to
show.

`develop ADR 0114` read the layers off `/css/style.BLVAkooC.css`, served beside bundle `Bb28FQty` by
`tempest.margonem.pl`, on 2026-09-23: the windows, the chat and the alerts at 11, the sticky tips at
12, the loader at 13, the console at 14, the popup menus at 15, the mobile alerts at 17, the
low-health vignette at 22, the captcha at 25, and the tip layer at 112.

## Decision

Decided with the maintainer on 2026-12-08.

**While a details window is open, the host stands at `24`: over every layer the game opens a window,
a menu or an alert on, and under its captcha.** The window is opened on purpose and closed by one
press, so for as long as it stands it is what the player is looking at. The host takes a class while
the window is open, and `:host()` lifts it. Closed, the host is back on `10`.

**The captcha stays over it.** A captcha answered late costs the player, and a window of ours must
never be what hides one.

Rejected: **over everything the game draws.** It puts the captcha under a window of ours.

Rejected: **a second host for the window alone**, so the meter keeps `10` while the window is
lifted. The window's listeners, its card and its regions would need a second root. While the window
is open, the meter beside it standing over a game window costs nothing the window does not already
cover.

## Consequences

- `PLACE.detailsLayer` in `src/ui/panel-look.ts` holds the number, and `DESIGN.md` states it beside
  the panel's layer.
- `tests/e2e/panel-layer.spec.ts` holds the order against stand-ins at 24 and 25, and holds the
  return to `10` once the window is closed.
- The numbers are a reading of 2026-09-23, and nothing re-reads them. A game that renumbers its
  captcha or its windows moves the window over or under them and turns no guard red, as
  `develop ADR 0114` already says of the panel.
