// Splits --slim-* options from the arguments passed through to electron-builder, and validates them.
"use strict";

// --slim-* options: true for flags, false for options that take a value.
const SLIM_OPTIONS = {
    level: false,
    languages: false,
    "strip-webgpu": true,
    keep: false,
    entries: false,
    "no-smoke": true,
};
const LEVELS = new Set(["safe", "standard", "max"]);

// An unknown --slim-* option or a missing value is an error, so a typo never swallows the next electron-builder argument.
const splitArgs = (args) => {
    const slim = {};
    const rest = [];
    for (let i = 0; i < args.length; i++) {
        const match = /^--slim-([a-z-]+)(?:=(.*))?$/s.exec(args[i]);
        if (!match) {
            rest.push(args[i]);
            continue;
        }
        const [, key, inline] = match;
        if (!Object.hasOwn(SLIM_OPTIONS, key))
            throw new Error(
                `Unknown option --slim-${key}. Known options: ${Object.keys(SLIM_OPTIONS)
                    .map((name) => `--slim-${name}`)
                    .join(", ")}`,
            );
        if (SLIM_OPTIONS[key]) {
            if (inline !== undefined) throw new Error(`--slim-${key} does not take a value`);
            slim[key] = true;
            continue;
        }
        const value = inline ?? args[i + 1];
        if (value === undefined || value === "" || (inline === undefined && value.startsWith("-")))
            throw new Error(`--slim-${key} needs a value`);
        if (inline === undefined) i++;
        slim[key] = value;
    }
    return { slim, rest };
};

const list = (value) =>
    value
        ?.split(",")
        .map((item) => item.trim())
        .filter(Boolean);

const slimOptions = (slim) => {
    const level = slim.level ?? "standard";
    if (!LEVELS.has(level)) throw new Error(`--slim-level must be safe, standard or max: ${level}`);
    return {
        level,
        languages: list(slim.languages),
        stripWebgpu: slim["strip-webgpu"] === true,
        keep: list(slim.keep),
        entries: list(slim.entries),
    };
};

module.exports = { splitArgs, slimOptions, list, SLIM_OPTIONS };
