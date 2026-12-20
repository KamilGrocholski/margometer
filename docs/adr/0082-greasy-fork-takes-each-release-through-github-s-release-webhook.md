# 0082. Greasy Fork takes each release through GitHub's release webhook

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

After ADR 0081 the published page and both READMEs send a new player to the script's page on Greasy
Fork. Each release was posted there by hand, as the line `release:cut verify` printed under "read by
a person", so a release that was never posted left every new player on the version before it.

Greasy Fork has no upload API. Its `/en/help/api` says "there is no API for updates" (read
2026-12-20), and its prefill form needs a signed-in person to submit it. It does take GitHub's
`release` webhook. In its source (`greasyfork-org/greasyfork`, `main`, read 2026-12-20),
`lib/github.rb`'s `info_from_release_event` matches a script whose sync URL begins with
`https://github.com/OWNER/REPO/releases/latest/download/`. It then fetches the release's asset of
the same name from `browser_download_url`. `app/controllers/concerns/webhooks.rb` acts on the
`published` action alone, and checks the delivery against the user's secret. The banner's own
`@downloadURL` already has that shape. Greasy Fork answers a script's page as JSON at `.json` and
states its `version` there: `0.26.1` on 2026-12-20, the last tag.

## Decision

Decided with the maintainer on 2026-12-20.

**Greasy Fork syncs the script from the release's `margometer.user.js`, through a webhook on the
repository that sends release events alone.** The file Greasy Fork serves is the release's own,
fetched as it is published. A local build can no longer reach it, and no person has to post it. The
sync URL, the secret and the webhook are settings of the two sites. Nothing in the tree holds them.
This replaces ADR 0079's "the post is made by hand in any case" and ADR 0081's first consequence;
the rest of both records stands.

Rejected: a step in `release.yml` posting the file. Greasy Fork has no API that takes one, and the
prefill form waits for a person.

Rejected: Greasy Fork polling the sync URL by itself. A release would reach new players at the next
poll, not as it is published, and nothing would be delivered that anybody could read back.

**`release:cut verify` reads the version Greasy Fork serves**, and the line read by a person is
gone. A release the webhook missed is now a red row instead of a step somebody forgot.

## Consequences

- The webhook sees the files only because `release.yml` publishes the release with them attached.
  `gh release create` given files makes a draft, uploads them, then publishes it, so the `published`
  event carries both. A release published first and uploaded afterwards would reach Greasy Fork
  without the asset.
- A red Greasy Fork row in `verify` is read in the repository's webhook settings, under the
  delivery's response.
- The first release after this one proves the webhook. `verify` over 0.26.1 proves only that the
  version is read.
