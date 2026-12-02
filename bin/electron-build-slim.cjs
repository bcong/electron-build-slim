#!/usr/bin/env node
"use strict";
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { analyze, targetsFromArgv } = require("../index.cjs");
const { splitArgs, slimOptions, list } = require("../lib/cli-args.cjs");

const USAGE = `electron-build-slim: use it instead of electron-builder to build a smaller app with your existing config.

  electron-build-slim [electron-builder args...] [--slim-* options]
      e.g. electron-build-slim --win --x64
           electron-build-slim --linux AppImage --arm64 --slim-level max

  --slim-level <safe|standard|max>  default: standard
        safe      drop only dependencies/files the app never loads
        standard  safe + installer compression store -> normal (installer only, no runtime effect)
        max       standard + maximum installer compression (never for AppImage/snap, which decompress at launch)
  --slim-languages <en-US,ko>       keep only these Chromium UI locales (default: keep all)
  --slim-strip-webgpu               remove Windows WebGPU-only DLLs (dxcompiler, dxil); only if the app does not use WebGPU
  --slim-keep <a,b>                 always ship these dependencies (e.g. dynamic require)
  --slim-entries <dir,dir>          where the app code lives (default: out/main+out/preload, else the whole project)
  --slim-no-smoke                   skip the post-build smoke check

  electron-build-slim --version                              print this tool's version
  electron-build-slim plan [target args] [--slim-keep a,b]   preview what is kept and dropped
  electron-build-slim report <app.asar> [count]               size of app.asar per package
  electron-build-slim smoke <win-unpacked etc.> [packages...] run only the smoke check

  Other electron-builder commands (install-app-deps, ...) are passed through to electron-builder.`;

const BUILDER_COMMANDS = new Set([
    "install-app-deps",
    "node-gyp-rebuild",
    "create-self-signed-cert",
    "start",
    "publish",
]);

class UsageError extends Error {}

const main = () => {
    const [command, ...others] = process.argv.slice(2);
    if (command === "--help" || command === "-h" || command === "help") {
        console.log(USAGE);
    } else if (command === "--version" || command === "-v") {
        console.log(require("../package.json").version);
    } else if (BUILDER_COMMANDS.has(command)) {
        const cli = require.resolve("electron-builder/cli.js", { paths: [process.cwd()] });
        process.exitCode = spawnSync(process.execPath, [cli, command, ...others], { stdio: "inherit" }).status ?? 1;
    } else if (command === "plan") {
        const { slim, rest } = splitArgs(others);
        const result = analyze({ targets: targetsFromArgv(rest), keep: list(slim.keep), entries: list(slim.entries) });
        console.log(`app code: ${result.entryDirs.join(", ")}`);
        console.log(`used by the app (${result.entries.length}): ${result.entries.join(", ")}`);
        console.log(`required without being declared (${result.undeclared.length}): ${result.undeclared.join(", ")}`);
        console.log(`kept (${result.keep.length}): ${result.keep.join(", ")}`);
        console.log(`dropped (${result.drop.length}): ${result.drop.join(", ")}`);
        console.log(`source-only folders dropped (${result.sourceOnly.length}): ${result.sourceOnly.join(", ")}`);
        console.log(
            `prebuilds for other platforms dropped (${result.prebuilds.length})${result.prebuilds.length ? `\n  ${result.prebuilds.join("\n  ")}` : ""}`,
        );
    } else if (command === "report") {
        const { asarSizes } = require("../lib/report.cjs");
        const [file, count = "30"] = others;
        if (!file) throw new UsageError("report needs the path of an app.asar file");
        const mb = (bytes) => (bytes / 1048576).toFixed(2).padStart(8);
        for (const row of asarSizes(file).slice(0, Number(count)))
            console.log(`${mb(row.packed + row.unpacked)} MB  (unpacked ${mb(row.unpacked)} MB)  ${row.name}`);
    } else if (command === "smoke") {
        const { smoke } = require("../lib/smoke.cjs");
        const { packagedRootDependencies } = require("../lib/build.cjs");
        const [appDir, ...packages] = others;
        if (!appDir) throw new UsageError("smoke needs a packaged app folder such as dist/win-unpacked");
        const names = packages.length > 0 ? packages : packagedRootDependencies(process.cwd(), path.resolve(appDir));
        const result = smoke({
            appDir,
            packages: names,
            shipped: require("../index.cjs").productionPackages(process.cwd()),
        });
        console.log(`${result.ok.length} ok, ${result.failed.length} failed, ${result.warnings.length} warnings`);
        for (const line of [...result.failed.map((l) => `failed  ${l}`), ...result.warnings.map((l) => `warning ${l}`)])
            console.log(`  ${line}`);
        process.exitCode = result.failed.length > 0 ? 1 : 0;
    } else {
        const { build } = require("../lib/build.cjs");
        const args = command === "build" ? others : process.argv.slice(2);
        const { slim, rest } = splitArgs(args);
        process.exitCode = build({ builderArgs: rest, smokeCheck: slim["no-smoke"] !== true, slim: slimOptions(slim) });
    }
};

try {
    main();
} catch (error) {
    // Expected problems (bad arguments, no app code found, ...) are shown as one line, not a stack trace.
    console.error(`electron-build-slim: ${error?.message ?? error}`);
    if (error instanceof UsageError) console.error(`\n${USAGE}`);
    else if (process.env.SLIM_DEBUG) console.error(error);
    process.exitCode = 1;
}
