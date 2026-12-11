# 0067. The suspect mark is drawn, centred in a square ground of its own

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

ADR 0048 stands the suspect mark on a `track` ground of its own, because its ink over a bar falls
under AA. Before this record the mark was the text `⚠` in a box whose ground is that `track`, with
the row's air as `padding-right` inside the box. The maintainer saw a rectangle behind the mark with
the glyph out of place in it.

Measured in Chrome 154 at device scale 1 on 2026-12-11, at `9164e82d`, on a ranking row built from
the sheet `composeStyleSheet` writes. The ground was 14.77 by 16px at the small step, 15.66 by 18 at
the medium one and 16.56 by 20 at the large one. The ink of `⚠` stood 1px from the ground's left
edge and 5px from its right at every step, so 2px left of the middle. Down, it was within half a
pixel of the middle, by the face that happens to carry U+26A0. The trailing space collapsed, and the
padding made up the rest of the ground. The ground's width is not a whole number of pixels, so the
caveat ring after it stood on a fraction of one.

## Decision

Decided with the maintainer on 2026-12-11.

**The triangle is drawn as the pin's star and the bar's icons are: a mask on the mark's own ink.**
The `⚠` stays the element's text at no size, for a copy and a reader of the DOM. A face's ink stands
where the face puts it, which ADR 0036 met for the ring's `i` and ADR 0057 for the pin. A drawing
stands where the sheet puts it.

**Its ground is a square as large as the caveat ring, and the triangle stands one pixel inside it on
every side.** That makes the ground 12, 12 and 14px at the three steps, the size of
`markSizePixels`. The air after the mark is a `margin`, outside the ground, as the ring's already
is. Measured as above, after this change, the triangle's ink stands 1px from the ground across and
2px from it down at every step, and the ring after it stands on whole pixels.

Rejected: **centring the glyph with `width`, `text-align` and `line-height`.** That fixes the width,
but where the ink stands down stays up to whichever face a reader's system gives U+26A0.

## Consequences

- The suspect mark's rule in `src/ui/panel-look.ts` departs from `develop`'s sheet in more
  properties, and its drawing is a rule of its own. `tests/ui/panel-look.test.ts` names both.
- A row wearing the mark takes a little more from its name: the ground and the air after it come to
  16, 16 and 18px at the three steps, where the old ground was 14.77, 15.66 and 16.56.
  `tests/e2e/panel-marks.spec.ts` still asks that the name be shown whole.
- The card's notes and the sentence under the list still spell `⚠` as text. They stand on no ground,
  so there is nothing to centre.
