/**
 * A panel view for a test, with every option a test is not asking about left quiet: no window
 * that moves, the panel's own words, and nobody listening for what it asks or could not do.
 */

import {
    initPanelView,
    type PanelView,
    type PanelViewOptions,
    type WaitingContent,
} from "#/src/ui/panel-element.ts";
import type { PanelDocument } from "#/src/ui/panel-document.ts";
import {
    DETAILS_TYPE_STEP_DEFAULT,
    NO_WINDOW_SIZES,
    TYPE_STEP_DEFAULT,
} from "#/src/ui/panel-choice.ts";

/** The build a test's panel says drew it. */
export const TEST_VERSION = "0.0.0-test";

/** Waiting with nothing to say, which is the panel before its first fight. */
export const NOTHING_WAITING: WaitingContent = {
    isMeterCollapsed: false,
    defects: [],
    hasFightToSave: false,
    detailsOpenedAt: null,
    areDetailsAhead: true,
    detailsShownAt: null,
    isFightUnread: false,
    keptUnread: null,
    options: null,
    typeStep: TYPE_STEP_DEFAULT,
    windowSizes: NO_WINDOW_SIZES,
};

export function initTestView(
    document: PanelDocument,
    options: Partial<PanelViewOptions> = {},
): PanelView {
    return initPanelView(document, {
        addOnVersion: TEST_VERSION,
        typeStep: TYPE_STEP_DEFAULT,
        detailsTypeStep: DETAILS_TYPE_STEP_DEFAULT,
        onIntent: () => {},
        onFailure: () => {},
        meterPlacement: null,
        helperPlacement: null,
        translate: null,
        ...options,
    });
}
