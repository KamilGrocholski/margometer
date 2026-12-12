/**
 * The base every failure that runs in a terminal wears, disjoint from the browser's so nothing in
 * the bundle can meet it, and abstract so no base is ever thrown (`AGENTS.md` E13).
 */

export abstract class MargoMeterToolError extends Error {
    readonly code: string;

    protected constructor(code: string, reason: string, options?: ErrorOptions) {
        super(reason, options);
        this.code = code;
        this.name = `MargoMeterTool/${code}`;
    }
}
