/**
 * What a reader chose, field by field, over a store that answers, refuses, or holds something
 * nobody here wrote.
 *
 * Absent is the default and no failure; a field that does not read back is a failure naming our
 * field. The stored text is the one `develop` writes, so a reader moving between the two keeps it.
 */

import {
    assertEquals,
    assertInstanceOf,
    AssertionError,
    assertStrictEquals,
    assertThrows,
} from "@std/assert";
import * as errors from "#/libs/errors.ts";
import { JsonUnreadable } from "#/libs/json-text.ts";
import { FieldWrongType } from "#/libs/unknown-value.ts";
import {
    initBrowserStore,
    initMemoryStore,
    type KeyValueStore,
    STORE_KEY,
    StoreRefused,
} from "#/src/ports/browser-store.ts";
import {
    deleteWindowSize,
    readDetailsTypeStep,
    readStorageChoice,
    readTypeStep,
    readWindowCollapsed,
    readWindowPosition,
    readWindowSize,
    SETTING_KEY,
    type SettingKey,
    SettingTooLong,
    SettingUnreadable,
    STORAGE_DEFAULT,
    writeDetailsTypeStep,
    writeStorageChoice,
    writeTypeStep,
    writeWindowCollapsed,
    writeWindowPosition,
    writeWindowSize,
} from "#/src/runtime/settings.ts";
import {
    PANEL_WINDOW,
    STORAGE_CHOICE,
    TYPE_STEP,
    TYPE_STEP_DEFAULT,
    TYPE_STEPS,
} from "#/src/ui/panel-choice.ts";

/** What a setting unreadable can carry as its cause: what reading its text met. */
type MetFailure = typeof JsonUnreadable | typeof FieldWrongType;

const REFUSAL = new DOMException("this browser forbids storage", "SecurityError");

Deno.test("the store a reader chose reads back, and nothing chosen is the default", () => {
    const store = initMemoryStore();
    assertStrictEquals(readStorageChoice(store), STORAGE_DEFAULT, "nothing stored is the default");
    assertStrictEquals(STORAGE_DEFAULT, STORAGE_CHOICE.local, "which is the browser's own store");
    for (const choice of Object.values(STORAGE_CHOICE)) {
        writeStorageChoice(store, choice);
        assertStrictEquals(readStorageChoice(store), choice, `${choice} reads back as itself`);
        assertStrictEquals(store.read(STORE_KEY.storage), choice, "and is stored as its own word");
    }
});

Deno.test("a choice nobody here wrote is refused by name, and a store's refusal passes on", () => {
    const store = initMemoryStore();
    store.write(STORE_KEY.storage, "cloud");
    const key = SETTING_KEY.storage;
    expectSettingUnreadable(readStorageChoice(store), key, "a word outside the vocabulary");
    store.write(STORE_KEY.storage, "");
    expectSettingUnreadable(readStorageChoice(store), key, "and the empty word is not one either");
    expectStoreRefused(readStorageChoice(composeRefusingStore()), "the store's answer is kept");
    const written = writeStorageChoice(composeRefusingStore(), STORAGE_CHOICE.session);
    expectStoreRefused(written, "on writing too");
});

function expectSettingUnreadable(answer: unknown, key: SettingKey, message: string): void {
    assertInstanceOf(answer, SettingUnreadable, message);
    assertStrictEquals(answer.key, key, `${message}, naming our field`);
}

function expectStoreRefused(answer: unknown, message: string): void {
    assertInstanceOf(answer, StoreRefused, message);
    assertInstanceOf(answer.cause, errors.Caught, `${message}, as a throw caught`);
    assertStrictEquals(answer.cause.cause, REFUSAL, `${message}, carrying what the store threw`);
}

function composeRefusingStore(): KeyValueStore {
    const refuse = (): never => {
        throw REFUSAL;
    };
    return initBrowserStore({ getItem: refuse, setItem: refuse, removeItem: refuse });
}

Deno.test("the size of type a reader chose reads back, and nothing chosen is the default", () => {
    const store = initMemoryStore();
    assertStrictEquals(readTypeStep(store), TYPE_STEP_DEFAULT, "nothing stored is the default");
    assertStrictEquals(
        TYPE_STEP_DEFAULT,
        TYPE_STEP.medium,
        "which is the middle step",
    );
    for (const step of TYPE_STEPS) {
        writeTypeStep(store, step);
        assertStrictEquals(readTypeStep(store), step, `${step} reads back as itself`);
        assertStrictEquals(store.read(STORE_KEY.typeStep), step, "and is stored as its own word");
    }
    store.write(STORE_KEY.typeStep, "13");
    expectSettingUnreadable(
        readTypeStep(store),
        SETTING_KEY.typeStep,
        "a size is not a pixel count",
    );
    store.write(STORE_KEY.typeStep, "");
    expectSettingUnreadable(readTypeStep(store), SETTING_KEY.typeStep, "nor the empty word");
    expectStoreRefused(readTypeStep(composeRefusingStore()), "the store's answer is kept");
    expectStoreRefused(writeTypeStep(composeRefusingStore(), TYPE_STEP.large), "on writing too");
});

Deno.test("the details window's size of type is its own, and nothing chosen reads large", () => {
    const store = initMemoryStore();
    assertStrictEquals(readDetailsTypeStep(store), TYPE_STEP.large, "nothing stored reads large");
    writeTypeStep(store, TYPE_STEP.small);
    assertStrictEquals(readDetailsTypeStep(store), TYPE_STEP.large, "whatever the panel's is");
    for (const step of TYPE_STEPS) {
        writeDetailsTypeStep(store, step);
        assertStrictEquals(readDetailsTypeStep(store), step, `${step} reads back as itself`);
        assertStrictEquals(
            store.read(STORE_KEY.detailsTypeStep),
            step,
            "and is stored as its own word",
        );
        assertStrictEquals(readTypeStep(store), TYPE_STEP.small, "beside the panel's, untouched");
    }
    const key = SETTING_KEY.detailsTypeStep;
    store.write(STORE_KEY.detailsTypeStep, "14");
    expectSettingUnreadable(readDetailsTypeStep(store), key, "a size is not a pixel count");
    store.write(STORE_KEY.detailsTypeStep, "");
    expectSettingUnreadable(readDetailsTypeStep(store), key, "nor the empty word");
    expectStoreRefused(readDetailsTypeStep(composeRefusingStore()), "the store's answer is kept");
    const written = writeDetailsTypeStep(composeRefusingStore(), TYPE_STEP.small);
    expectStoreRefused(written, "on writing too");
});

Deno.test("a window's size reads back per window, and goes when it is given back", () => {
    const store = initMemoryStore();
    for (const window of [PANEL_WINDOW.meter, PANEL_WINDOW.helper]) {
        assertStrictEquals(
            readWindowSize(store, window),
            null,
            `${window}: nothing stored is no size`,
        );
    }
    writeWindowSize(store, PANEL_WINDOW.meter, { width: 320, height: 350 });
    assertStrictEquals(
        store.read(STORE_KEY.meterSize),
        '{"width":320,"height":350}',
        "as two numbers",
    );
    assertEquals(readWindowSize(store, PANEL_WINDOW.meter), { width: 320, height: 350 }, "back");
    assertStrictEquals(
        readWindowSize(store, PANEL_WINDOW.helper),
        null,
        "and the other window's is its own",
    );
    writeWindowSize(store, PANEL_WINDOW.helper, { width: 1, height: 1 });
    assertEquals(
        readWindowSize(store, PANEL_WINDOW.helper),
        { width: 1, height: 1 },
        "one is a size",
    );
    deleteWindowSize(store, PANEL_WINDOW.meter);
    assertStrictEquals(store.read(STORE_KEY.meterSize), null, "given back, it is gone");
    assertEquals(
        readWindowSize(store, PANEL_WINDOW.helper),
        { width: 1, height: 1 },
        "not the other",
    );
    assertThrows(
        () => writeWindowSize(store, PANEL_WINDOW.meter, { width: 0, height: 10 }),
        AssertionError,
        "narrower than nothing",
    );
});

Deno.test("a size that is not two whole numbers above nought is refused by name", () => {
    const store = initMemoryStore();
    const key = SETTING_KEY.meterSize;
    // Each with the failure met on the way, where one was: a number that is no size meets none.
    const unread: [string, MetFailure | undefined][] = [
        ['{"width":0,"height":350}', undefined],
        ['{"width":320,"height":-1}', undefined],
        ['{"width":320.5,"height":350}', undefined],
        ['{"width":"320","height":350}', FieldWrongType],
        ['{"width":320}', undefined],
        ["320x350", JsonUnreadable],
    ];
    for (const [text, met] of unread) {
        store.write(STORE_KEY.meterSize, text);
        const answer = readWindowSize(store, PANEL_WINDOW.meter);
        expectSettingUnreadable(answer, key, text);
        expectCause(answer, met, text);
    }
    store.write(STORE_KEY.meterSize, `{"width":320,"height":${"0".repeat(4096)}}`);
    assertInstanceOf(
        readWindowSize(store, PANEL_WINDOW.meter),
        SettingTooLong,
        "and text too long",
    );
    expectStoreRefused(readWindowSize(composeRefusingStore(), PANEL_WINDOW.meter), "a refusal");
    expectStoreRefused(deleteWindowSize(composeRefusingStore(), PANEL_WINDOW.meter), "on removing");
});

/** The failure a setting unreadable carries as its cause, or that it carries none. */
function expectCause(answer: unknown, met: MetFailure | undefined, message: string): void {
    assertInstanceOf(answer, Error, message);
    if (met === undefined) assertStrictEquals(answer.cause, undefined, `${message}, met nothing`);
    else assertInstanceOf(answer.cause, met, `${message}, carrying what was met`);
}

Deno.test("a fold is the one mark, and anything else stored there is not read as one", () => {
    const store = initMemoryStore();
    assertStrictEquals(
        readWindowCollapsed(store, PANEL_WINDOW.meter),
        false,
        "nothing stored: unfolded",
    );
    writeWindowCollapsed(store, PANEL_WINDOW.meter, true);
    assertStrictEquals(store.read(STORE_KEY.meterFolded), "1", "a fold is stored as the mark");
    assertStrictEquals(
        readWindowCollapsed(store, PANEL_WINDOW.meter),
        true,
        "and reads back folded",
    );
    writeWindowCollapsed(store, PANEL_WINDOW.meter, false);
    assertStrictEquals(store.read(STORE_KEY.meterFolded), "", "an unfolding leaves empty text");
    assertStrictEquals(
        readWindowCollapsed(store, PANEL_WINDOW.meter),
        false,
        "which reads unfolded",
    );
    store.write(STORE_KEY.meterFolded, "yes");
    expectSettingUnreadable(
        readWindowCollapsed(store, PANEL_WINDOW.meter),
        SETTING_KEY.meterFolded,
        "a word nobody here wrote is refused, naming the panel's fold",
    );
    expectStoreRefused(
        readWindowCollapsed(composeRefusingStore(), PANEL_WINDOW.helper),
        "passed on",
    );
});

/** Two windows, two folds: one mark over both would put away the wrong window. */
Deno.test("each window's fold and place are under keys of their own", () => {
    const store = initMemoryStore();
    writeWindowCollapsed(store, PANEL_WINDOW.helper, true);
    assertStrictEquals(store.read(STORE_KEY.helperFolded), "1", "the helper's fold is its own key");
    assertStrictEquals(
        readWindowCollapsed(store, PANEL_WINDOW.meter),
        false,
        "the panel stays open",
    );
    assertStrictEquals(
        readWindowCollapsed(store, PANEL_WINDOW.helper),
        true,
        "the helper is folded",
    );
    writeWindowPosition(store, PANEL_WINDOW.helper, { left: 5, top: 6 });
    assertStrictEquals(store.read(STORE_KEY.helperPosition), '{"left":5,"top":6}', "its own place");
    assertStrictEquals(readWindowPosition(store, PANEL_WINDOW.meter), null, "and not the panel's");
    store.write(STORE_KEY.helperFolded, "?");
    expectSettingUnreadable(
        readWindowCollapsed(store, PANEL_WINDOW.helper),
        SETTING_KEY.helperFolded,
        "a failure names the helper's own fold",
    );
});

Deno.test("a position survives a reload, and nothing else is read as one", () => {
    const store = initMemoryStore();
    writeWindowPosition(store, PANEL_WINDOW.meter, { left: 12, top: 34 });
    assertStrictEquals(
        store.read(STORE_KEY.meterPosition),
        '{"left":12,"top":34}',
        "as develop does",
    );
    assertEquals(readWindowPosition(store, PANEL_WINDOW.meter), { left: 12, top: 34 }, "back");
    writeWindowPosition(store, PANEL_WINDOW.meter, { left: -3, top: 0 });
    assertEquals(readWindowPosition(store, PANEL_WINDOW.meter), { left: -3, top: 0 }, "zero");
    const samples: [string, MetFailure | undefined, string][] = [
        ["", JsonUnreadable, "nothing stored as empty text is no position"],
        ["{", JsonUnreadable, "and neither is text that was cut short"],
        ["[1,2]", undefined, "nor a shape of another kind"],
        ['{"left":1}', undefined, "a position states both numbers"],
        ['{"left":"1","top":2}', FieldWrongType, "as numbers, not text"],
        ['{"left":1,"top":"2"}', FieldWrongType, "the second as the first"],
        ['{"left":1.5,"top":2}', undefined, "and as whole ones"],
        ['{"left":1,"top":2.5}', undefined, "both of them"],
    ];
    for (const [text, met, message] of samples) {
        store.write(STORE_KEY.meterPosition, text);
        const answer = readWindowPosition(store, PANEL_WINDOW.meter);
        expectSettingUnreadable(answer, SETTING_KEY.meterPosition, message);
        expectCause(answer, met, message);
    }
});

Deno.test("a position is refused past its length, and read up to it", () => {
    const store = initMemoryStore();
    const padded = (length: number): string => {
        const body = '{"left":1,"top":2}';
        return `${body}${" ".repeat(length - body.length)}`;
    };
    store.write(STORE_KEY.meterPosition, padded(4096));
    assertEquals(readWindowPosition(store, PANEL_WINDOW.meter), { left: 1, top: 2 }, "at it");
    store.write(STORE_KEY.meterPosition, padded(4097));
    const past = readWindowPosition(store, PANEL_WINDOW.meter);
    assertInstanceOf(past, SettingTooLong, "one past it is too long, and is not parsed");
    assertStrictEquals(past.key, SETTING_KEY.meterPosition, "naming the panel's place");
});

/** A position that is not two whole numbers is the caller's bug, never text nobody can read. */
Deno.test("a position that is not two whole numbers is never written down", () => {
    const store = initMemoryStore();
    const fraction = { left: 1.5, top: 0 };
    assertThrows(() => writeWindowPosition(store, PANEL_WINDOW.meter, fraction), AssertionError);
    const notANumber = { left: 0, top: Number.NaN };
    assertThrows(() => writeWindowPosition(store, PANEL_WINDOW.meter, notANumber), AssertionError);
    assertStrictEquals(store.read(STORE_KEY.meterPosition), null, "and nothing reached the store");
});
