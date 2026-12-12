/**
 * The game client's own JavaScript, fetched and dated. Production decides and development is only
 * for reading, and what is fetched never leaves `.cache/`: the client is somebody else's work, read
 * locally to understand a protocol the add-on already receives (`NOTICE.md`, `SECURITY.md`).
 */

import { assert, assertStrictEquals } from "@std/assert";
import { encodeJson, parseJson } from "#/libs/json-text.ts";
import * as errors from "#/libs/errors.ts";
import { isOneOf, type VocabularyWord } from "#/libs/vocabulary.ts";
import { isRecord } from "#/libs/unknown-value.ts";
import {
    parseMargonemClientBuildId,
    parseMargonemClientBundleName,
} from "#/src/ports/margonem-client-build.ts";
import { MargoMeterToolError } from "./margometer-tool-error.ts";
import { type CommandLine, readCommandLine } from "./command-line.ts";

/** The client's page or bundle could not be read the way this tool expects, or its cache is broken. */
export class MargonemClientSourceError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("MargonemClientSource", reason, options);
    }
}

/** A world that did not answer. Its own class, because "the game moved on" and "nobody could ask" lead to different verdicts. */
export class MargonemUnreachableError extends MargoMeterToolError {
    constructor(reason: string, options?: ErrorOptions) {
        super("MargonemUnreachable", reason, options);
    }
}

export const MARGONEM_CHANNEL = { production: "production", development: "development" } as const;
export type MargonemChannel = VocabularyWord<typeof MARGONEM_CHANNEL>;

export interface CachedMargonemClientSource {
    channel: MargonemChannel;
    build: string;
    host: string;
    fetchedAt: string;
    bundlePath: string;
}

const MARGONEM_CHANNELS = Object.values(MARGONEM_CHANNEL);
/**
 * Production is any world: `tempest` and `luvia` served one build, read 2026-08-25
 * (`src/ports/margonem-client-build.ts`). `tempest` was the world most recordings in `captures/`
 * came from on 2026-10-06, so a claim read here stays comparable with the material.
 */
const CHANNEL_HOSTS: Readonly<Record<MargonemChannel, string>> = {
    [MARGONEM_CHANNEL.production]: "https://tempest.margonem.pl",
    [MARGONEM_CHANNEL.development]: "https://experimental.margonem.pl",
};
/** Exported so a test asks git whether it is ignored: that line is the promise no bundle enters. */
export const CACHE_ROOT = ".cache/game-client/";
const MANIFEST_NAME = "provenance.json";
const BUNDLE_NAME = "main.js";
const INDENT_SPACES = 2;
const MANIFEST_FIELDS = ["build", "host", "fetchedAt", "bundlePath"] as const;

const CLIENT_COMMAND = { status: "status", fetch: "fetch" } as const;
export const COMMAND_LINE = {
    task: "margonem:client-source",
    summary:
        "The game client's own JavaScript, fetched into .cache/ and dated, so a claim about it names the build it was read on.",
    commands: [
        {
            name: CLIENT_COMMAND.status,
            summary: "the build each channel serves against the one cached",
            operands: null,
        },
        {
            name: CLIENT_COMMAND.fetch,
            summary: "fetch one channel's client into .cache/",
            operands: {
                name: "channel",
                summary: "which channel; none is production",
                minimum: 0,
                maximum: 1,
                choices: MARGONEM_CHANNELS,
                isPath: false,
            },
        },
    ],
    flags: [],
    operands: null,
    examples: [
        "deno task margonem:client-source status",
        "deno task margonem:client-source fetch development",
    ],
} as const satisfies CommandLine;

/** A channel named at a terminal, or a refusal naming it. */
export function requireMargonemChannel(channel: string): MargonemChannel {
    if (!isOneOf(MARGONEM_CHANNELS, channel)) {
        throw new MargonemClientSourceError(`unknown channel "${channel}"`);
    }
    return channel;
}

/**
 * The id off the script filename, which is the one the add-on stamps onto a recording. The inline
 * `__build` a world states beside it names what every world shares, not this bundle (2026-08-25).
 */
export function requireMargonemWorldPageBuild(html: string): string {
    const build = parseMargonemClientBuildId(html);
    if (build === null) {
        throw new MargonemClientSourceError("no build id on the page — the layout changed");
    }
    assert(!build.includes("/"), "a build is an id rather than a path");
    return build;
}

/** The address the bundle is served under, read off the page rather than composed from the id. */
export function requireMargonemWorldPageBundleAddress(html: string, host: string): string {
    assert(host.startsWith("https://"), "a bundle is asked for over the protocol the world serves");
    const name = parseMargonemClientBundleName(html);
    if (name === null) {
        throw new MargonemClientSourceError(
            `no client bundle named on ${host} — the layout changed`,
        );
    }
    return `${host}/js/${name}`;
}

/** What is cached right now, or null. Absence is an answer; an unreadable manifest is not. */
export function readCachedMargonemClientSource(
    channel: MargonemChannel,
): CachedMargonemClientSource | null {
    const text = errors.attempt(() => Deno.readTextFileSync(composeManifestPath(channel)));
    if (text instanceof Error) {
        if (text.cause instanceof Deno.errors.NotFound) return null;
        throw new MargonemClientSourceError(`cache manifest for ${channel} cannot be read`, {
            cause: text,
        });
    }
    const parsed = parseJson(text);
    if (parsed instanceof Error) {
        throw new MargonemClientSourceError(`cache manifest for ${channel} is unreadable`, {
            cause: parsed,
        });
    }
    return requireCachedMargonemClientSource(parsed, channel);
}

function composeManifestPath(channel: MargonemChannel): string {
    const path = `${CACHE_ROOT}${channel}/${MANIFEST_NAME}`;
    assert(path.startsWith(CACHE_ROOT), "a manifest sits under the cache nothing leaves");
    return path;
}

/** The build a frozen table would be lifted from, refusing rather than reading an empty cache. */
export function readCachedBuild(): string {
    const cached = readCachedMargonemClientSource(MARGONEM_CHANNEL.production);
    if (cached === null) {
        throw new MargonemClientSourceError(
            "nothing cached for production — run `deno task margonem:client-source fetch production`",
        );
    }
    assertStrictEquals(
        cached.channel,
        MARGONEM_CHANNEL.production,
        "the channel the table stands on",
    );
    return cached.build;
}

/**
 * The manifest decides whether the cache is stale, so a field it does not carry stops here rather
 * than reaching the comparison as `undefined` (C13).
 */
export function requireCachedMargonemClientSource(
    manifest: unknown,
    channel: MargonemChannel,
): CachedMargonemClientSource {
    if (!isRecord(manifest)) {
        throw new MargonemClientSourceError(`cache manifest for ${channel} is no object`);
    }
    if (manifest.channel !== channel) {
        throw new MargonemClientSourceError(
            `cache manifest for ${channel} says it holds ${manifest.channel}`,
        );
    }
    const stated: Record<string, string> = {};
    for (const field of MANIFEST_FIELDS) {
        const held = manifest[field];
        if (typeof held !== "string") {
            throw new MargonemClientSourceError(
                `cache manifest for ${channel}: ${field} is not stated`,
            );
        }
        if (held.length === 0) {
            throw new MargonemClientSourceError(`cache manifest for ${channel}: ${field} is empty`);
        }
        stated[field] = held;
    }
    const cachedSource = {
        channel,
        build: stated.build ?? "",
        host: stated.host ?? "",
        fetchedAt: stated.fetchedAt ?? "",
        bundlePath: stated.bundlePath ?? "",
    };
    assert(cachedSource.build.length > 0, "a reading that was admitted knows its own build");
    return cachedSource;
}

/** The cached bundle, refusing rather than pretending when there is none. */
export function readCachedBundle(channel: MargonemChannel): string {
    const cached = readCachedMargonemClientSource(channel);
    if (cached === null) {
        throw new MargonemClientSourceError(
            `nothing cached for ${channel} — run \`deno task margonem:client-source fetch ${channel}\``,
        );
    }
    const bundle = errors.attempt(() => Deno.readTextFileSync(cached.bundlePath));
    if (bundle instanceof Error) {
        throw new MargonemClientSourceError(
            `${cached.bundlePath} cannot be read — run \`deno task margonem:client-source fetch ${channel}\``,
            { cause: bundle },
        );
    }
    if (bundle.length === 0) {
        throw new MargonemClientSourceError(
            `${cached.bundlePath} is empty — run \`deno task margonem:client-source fetch ${channel}\``,
        );
    }
    return bundle;
}

/** The page and the bundle it names, from one request so the id and the file belong together. */
export async function writeMargonemClientSourceCache(
    channel: MargonemChannel,
): Promise<CachedMargonemClientSource> {
    const host = CHANNEL_HOSTS[channel];
    const page = await readMargonemWorldPage(channel);
    const build = requireMargonemWorldPageBuild(page);
    const bundle = await readMargonemAnswerText(requireMargonemWorldPageBundleAddress(page, host));
    const directory = `${CACHE_ROOT}${channel}/`;
    Deno.mkdirSync(directory, { recursive: true });
    const bundlePath = `${directory}${BUNDLE_NAME}`;
    Deno.writeTextFileSync(bundlePath, bundle);
    const fetchedAt = new Date().toISOString();
    const cached: CachedMargonemClientSource = { channel, build, host, fetchedAt, bundlePath };
    const text = encodeJson(cached, INDENT_SPACES);
    if (text instanceof Error) {
        throw new MargonemClientSourceError(`provenance for ${channel} cannot be written`, {
            cause: text,
        });
    }
    Deno.writeTextFileSync(composeManifestPath(channel), `${text}\n`);
    return cached;
}

async function readMargonemWorldPage(channel: MargonemChannel): Promise<string> {
    const html = await readMargonemAnswerText(CHANNEL_HOSTS[channel]);
    if (html.length === 0) {
        throw new MargonemClientSourceError(`${CHANNEL_HOSTS[channel]} answered an empty page`);
    }
    return html;
}

/**
 * A request and the whole of its answer. The network is one of the two boundaries a tool has (E5):
 * a world that is down throws the runtime's own `TypeError`, and a caller that cannot tell that from
 * a page it read would call a reading stale on the strength of somebody else's outage.
 * ⚠️ **The body arrives after the status**, so a connection dropped mid-answer rejects in `text()`,
 * not in `fetch`, and the boundary holds both.
 */
export async function readMargonemAnswerText(address: string): Promise<string> {
    assert(address.startsWith("https://"), "a world is asked over the protocol it serves");
    let response: Response;
    try {
        response = await fetch(address);
    } catch (failure) {
        throw new MargonemUnreachableError(`${address} did not answer`, { cause: failure });
    }
    if (!response.ok) throw new MargonemUnreachableError(`${address} answered ${response.status}`);
    try {
        return await response.text();
    } catch (failure) {
        throw new MargonemUnreachableError(`${address} broke off its answer`, { cause: failure });
    }
}

/** The build a world is serving right now. */
export async function readServedBuild(channel: MargonemChannel): Promise<string> {
    return requireMargonemWorldPageBuild(await readMargonemWorldPage(channel));
}

async function writeMargonemClientStatusReport(): Promise<void> {
    for (const channel of MARGONEM_CHANNELS) {
        const cached = readCachedMargonemClientSource(channel);
        const served = await readServedBuild(channel);
        const state = cached === null
            ? "nothing cached"
            : cached.build === served
            ? "current"
            : "STALE";
        console.log(
            `${channel.padEnd(12)} served ${served}  cached ${cached?.build ?? "-"}  ${state}`,
        );
    }
    assertStrictEquals(
        MARGONEM_CHANNELS[0],
        MARGONEM_CHANNEL.production,
        "production is reported first",
    );
}

if (import.meta.main) {
    const asked = readCommandLine(COMMAND_LINE);
    if (asked.command === CLIENT_COMMAND.status) {
        await writeMargonemClientStatusReport();
    } else {
        assert(asked.command === CLIENT_COMMAND.fetch, "every command declared is run");
        const channel = asked.operands[0] ?? MARGONEM_CHANNEL.production;
        const cached = await writeMargonemClientSourceCache(requireMargonemChannel(channel));
        console.log(`cached ${cached.channel} build ${cached.build} → ${cached.bundlePath}`);
    }
}
