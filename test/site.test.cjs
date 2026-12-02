"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { pages, LANGUAGES } = require("../site/build.cjs");

test("generated site pages are up to date (run npm run site)", () => {
    for (const { file, html } of pages()) {
        assert.ok(fs.existsSync(file), `${file} is missing`);
        assert.equal(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"), html, `${file} is out of date`);
    }
});

test("every language has a README with the benchmark table markers", () => {
    for (const { readme } of LANGUAGES) {
        const text = fs.readFileSync(path.join(__dirname, "..", readme), "utf8");
        assert.match(text, /<!-- BENCHMARK-TABLE[^>]*-->/, readme);
        assert.ok(text.includes("<!-- /BENCHMARK-TABLE -->"), readme);
    }
});
