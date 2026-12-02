"use strict";
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { test } = require("node:test");
const { splitArgs, slimOptions } = require("../lib/cli-args.cjs");

const CLI = path.join(__dirname, "..", "bin", "electron-build-slim.cjs");
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });

test("splits --slim-* options from electron-builder arguments", () => {
    const { slim, rest } = splitArgs([
        "--win",
        "--slim-level",
        "max",
        "--slim-keep=a,b",
        "--slim-strip-webgpu",
        "--x64",
        "--slim-no-smoke",
    ]);
    assert.deepEqual(rest, ["--win", "--x64"]);
    assert.deepEqual(slim, { level: "max", keep: "a,b", "strip-webgpu": true, "no-smoke": true });
    assert.deepEqual(slimOptions(slim), {
        level: "max",
        languages: undefined,
        stripWebgpu: true,
        keep: ["a", "b"],
        entries: undefined,
    });
});

test("an unknown --slim-* option is an error instead of swallowing the next argument", () => {
    assert.throws(() => splitArgs(["--slim-strip-webgu", "--win"]), /Unknown option --slim-strip-webgu/);
});

test("a --slim-* option without its value is an error", () => {
    assert.throws(() => splitArgs(["--slim-level"]), /--slim-level needs a value/);
    assert.throws(() => splitArgs(["--slim-keep", "--win"]), /--slim-keep needs a value/);
    assert.throws(() => splitArgs(["--slim-keep="]), /--slim-keep needs a value/);
    assert.throws(() => splitArgs(["--slim-no-smoke=yes"]), /does not take a value/);
    assert.throws(() => slimOptions({ level: "tiny" }), /--slim-level must be/);
});

test("--version prints the package version", () => {
    const result = run("--version");
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), require("../package.json").version);
});

test("usage errors print one line and the usage, with exit code 1 and no stack trace", () => {
    const result = run("report");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^electron-build-slim: report needs the path of an app\.asar file/);
    assert.match(result.stderr, /--slim-level/);
    assert.doesNotMatch(result.stderr, /\n\s+at /);
});

test("argument errors fail before electron-builder runs", () => {
    const result = run("--win", "--slim-languages");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--slim-languages needs a value/);
});

test("config validation errors are not treated as a broken tool cache", () => {
    const { isConfigError } = require("../lib/run-builder.cjs");
    const plain = new Error("Invalid configuration object. electron-builder 26.18.0 has been initialized using ...");
    const legacy = Object.assign(new Error("configuration.notARealKey is unknown"), { name: "ValidationError" });
    assert.ok(isConfigError(plain));
    assert.ok(isConfigError(legacy));
    assert.ok(!isConfigError(new Error("ENOENT: makensis.exe")));
    assert.ok(!isConfigError(undefined));
});
