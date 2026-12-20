# 0081. A player installs from Greasy Fork, and an installed copy polls the release

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

The published page's button and both READMEs handed over
`releases/latest/download/margometer.user.js` from this repository. GitHub states an asset's
downloads only through its API, release by release, and the script's count mixes new installs with
every update an installed copy takes. The script has stood on Greasy Fork since 2026-12-13
(`https://greasyfork.org/pl/scripts/610629-margometer`), posted by hand at each release
(`docs/releasing.md`), and that page counts its installs. On 2026-12-20 it stated version 0.26.1,
the last tag.

Greasy Fork serves its copy with the banner's `@downloadURL` and `@updateURL` replaced by its own
(`update.greasyfork.org/scripts/610629/MargoMeter.user.js`, read 2026-12-20): a copy installed there
polls Greasy Fork whatever the banner says.

The page and the repository's Sponsor button pointed at Buy Me a Coffee, which takes no BLIK, the
payment most players in Poland reach for.

## Decision

Decided with the maintainer on 2026-12-20.

**The page's button and both READMEs lead to the script's page on Greasy Fork.** A player presses
its own install button there, which Greasy Fork counts. This replaces ADR 0079's "Nothing in the
tree names the script's page there"; the rest of that record stands.

Rejected: the file at `update.greasyfork.org`. A manager offers it with one click less, but how
Greasy Fork counts a hit on it was not established.

**The banner keeps polling this repository's release.** A copy installed from GitHub gets a release
the moment it is published, and a copy installed from Greasy Fork polls Greasy Fork, which rewrote
its banner.

Rejected: the banner pointing at Greasy Fork. Update checks would count there, but a release left
unposted there would hold every installed copy back, where now it holds back only Greasy Fork's.

**Support is asked for through buycoffee.to**, on the page, in the repository's Sponsor button and
in both READMEs. Its button is the service's own picture, kept beside the page like the one before
it, so the page still fetches nothing.

## Consequences

- A release left unposted on Greasy Fork now leaves every new player on the previous version, not
  only those who found the script there. `docs/releasing.md`'s step says so.
- The page's install button opens Greasy Fork beside the page, as its other links do.
- Downloads of the release asset still happen through every copy polling it, and through anyone
  reading the releases page; Greasy Fork's count is new installs from its page, not players.
