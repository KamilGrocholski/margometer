# 0062. Each person's course is a line, and the turn pinned wears the details colour

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

ADR 0061 drew a fight's course two ways, what each turn added and what each side stood at after it,
and both put a side on a row. A reader who wanted to see who of their own side carried the damage,
and when, had the ranking at one turn at a time and nothing across the fight.

Screenshots of every tab over `2026-08-27-luvia-grupa-vs-amaimon-53XkBRxF-0.9.0`, at the default
13px in Chrome on 2026-12-10, found the rest:

- a turn's column on the line was about four pixels wide, so pinning one turn took a steady hand;
- the pin was a line in the plain ink one rule wide, and the chosen column the quiet ink, which the
  hover's `border` grey stands next to;
- what the pinned turn added was printed in `ours`, on the other side's rows too, where it read as
  the reader's side;
- at the fight's end everybody who fell had a name in the quiet ink, so most of the ranking was
  grey, though the fall already stands beside the name in words;
- the ranking's rows held a name and four figures across the main column, with the space between
  them empty;
- the chosen tab differed from the others by its ground alone, a skill's name was cut through a
  letter, and the sixth tile of a person stood alone on a second row.

## Decision

Decided with the maintainer on 2026-12-10, who asked for the lines by person.

**_Przebieg_ gains a third view, _Każdy z osobna_: a line for every person shown, of one figure
tallied up to each turn, all on one axis.** A line is in its person's profession, whole for the
reader's side and broken for the other, so the side is said by a shape as well (_The Colour Never
Alone Rule_). The figure is chosen above the plot, among the ranking's four and three more, and the
list under it ranks everybody by it after the turn pinned, with what that turn added. The sides'
filter is the plot's scale, so a boss who would flatten everybody else can be left out.

**A line is centred on by standing over the others, which recede to an opacity.** ADR 0061 refused
an opacity for what the centre does not touch, because a faded word falls under its ink's contrast;
a line prints no word, so `tests/ui/panel-look.test.ts` excuses the line's layer by its class and
nothing else.

**Inside the details window, `details` marks the turn pinned and what it added**: the pin, two rules
wide, the pinned column, and the `+` beside every figure. It is the window's own colour and says the
same thing it says on the bar, the details, so the hue still means one thing, and neither side wears
it.

**A turn's column stands over the whole chart, from its axis down through every row and the gaps
between them, under the marks**, so a press anywhere on a chart pins the turn under it. At 500 turns
of a ten-against-ten fight `deno task fight:fabricate` wrote, a column is under two pixels wide, and
the course's bars of a quiet turn under two high (Chrome, 13px, 2026-12-10); a press had to land on
one. A mark that neither pins nor inspects lets the press through.

**A press held and moved across a chart pins every turn it crosses, and selects no word on the
way.** **On _Przebieg_ the turn under the pointer is pinned with no press at all**, as the
maintainer asked: the course is read by sliding along it. Leaving the chart keeps the turn last
pointed at.

**A redraw of the same tab keeps the place the main column and the inspector were scrolled to**; a
press redraws the whole window, which opened every one at its top. Another tab opens at its top.

**A ranking row carries a bar of its share of the column it is sorted by**, across the whole row and
against the biggest shown, as the panel's own ranking row does. **A fallen name keeps the plain
ink**; the words beside it say the fall.

**Inside the window no mark wears `defect` or `caveat`.** A lost turn is a stub in its taker's ink,
a standing state is in its bearer's, and a fall's cross is in the plain ink: `defect` and `caveat`
say what the panel could not do and what a figure leaves out, which none of the three is.

**A key draws each mark as the chart does**, in the ink of the first of its kind there, and a row of
the game's steps, which holds a few ticks a fight, is a strip half a row high.

**A jump says where it goes as the steps do**, the arrow on its side: `‹ zgon #N` and `zgon #N ›`,
either way to a fall and to a lost turn.

**A heading with nothing of its own to draw stands as a line of words**, with no track empty across
the chart: on _Przebieg_ and _Efekty_ every group opened on one, a row high. **A person is chosen
under their side's word**, a line a side, and **the ranking's sorted column carries an arrow**.
**The log stands ten turns either side of the one pinned.** **The line under the window says on
_Przebieg_ that the pointer pins**, since no press is asked there.

**The window closes on its own control alone, and no longer on a press of the other button inside
it**, which ADR 0058 gave it, as the maintainer asked. The menu stays stopped. **A ranking's column
is as wide as its heading with the arrow**, so the heading chosen stands inside its column.

**The chosen tab is underlined, the sides' filter stands behind a rule from the tabs, a cut name
ends in an ellipsis, and a person's six tiles stand on one row.**

Rejected: **a line for every person on the side views' rows, one row a person.** At ten against ten
it is a tab of rows each too short to read a slope off.

Rejected: **a label at each line's end.** Three of one profession share a colour, and their ends
gather where the figures are close, so the labels would stand on each other; the list and the hover
say whose a line is.

Rejected: **a hue per person instead of per profession.** A person would wear a colour other than
the one the panel gives them, and ten more hues would stand among the signals' (`DESIGN.md`, _The
palette_).

Rejected: **pinning on hover on every tab.** The line over the tabs is crossed on the way to the
tabs and the inspector, and would pin every turn passed; the course is the one tab read along its
axis.

Rejected: **a wider turn column.** A long fight's line would outgrow the window, and a scroll would
hide the turns either side of the pin.

## Consequences

- `COURSE_SHAPE` has a third word, `people`, and a chart row carries its lines; a line is a data-URI
  SVG on a layer of its own, the way the bar's icons are drawn.
- `DESIGN.md`'s `details` row says what the colour marks in the window.
- `tests/ui/panel-details.test.ts` holds that every line has a height a turn, the other side's
  broken and the list ranked; the side views keep their own test.
- `tests/e2e/panel-details.spec.ts` holds a press off the bars pinning, a slide selecting nothing,
  the scroll kept, and the course following the pointer; `tests/ui/panel-details.test.ts` that the
  course alone follows it.
- `tests/repository/browser-support.test.ts` reads a sheet of up to 65536 characters, the sheet
  having passed its old bound of 32768.
- `tests/ui/panel-details.test.ts` holds that no mark of any tab is inked in `defect`, `caveat` or
  `suspect`, and that every key stands in the ink of its first mark.
