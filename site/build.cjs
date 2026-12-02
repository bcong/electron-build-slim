// Renders the GitHub Pages site (docs/) from site/template.html and one string file per language in site/i18n/.
// Usage: node site/build.cjs          write docs/index.html and docs/<lang>/index.html
//        node site/build.cjs --check  exit 1 if a generated page is out of date
"use strict";
const fs = require("node:fs");
const path = require("node:path");

const SITE = "https://bcong.github.io/electron-build-slim/";
const REPO = "https://github.com/bcong/electron-build-slim";
const DOCS = path.join(__dirname, "..", "docs");

// `dir` is the folder under docs/ (English is the root). Paths stay relative because the site lives under /electron-build-slim/.
const LANGUAGES = [
    { code: "en", dir: "", name: "English", ogLocale: "en_US", readme: "README.md" },
    { code: "ko", dir: "ko", name: "한국어", ogLocale: "ko_KR", readme: "README.ko.md" },
    { code: "ja", dir: "ja", name: "日本語", ogLocale: "ja_JP", readme: "README.ja.md" },
    { code: "zh-CN", dir: "zh-cn", name: "简体中文", ogLocale: "zh_CN", readme: "README.zh-CN.md" },
    { code: "es", dir: "es", name: "Español", ogLocale: "es_ES", readme: "README.es.md" },
    { code: "de", dir: "de", name: "Deutsch", ogLocale: "de_DE", readme: "README.de.md" },
    { code: "fr", dir: "fr", name: "Français", ogLocale: "fr_FR", readme: "README.fr.md" },
    { code: "pt-BR", dir: "pt-br", name: "Português (Brasil)", ogLocale: "pt_BR", readme: "README.pt-BR.md" },
];

// Strings used inside attributes or <title> are escaped; all other strings are trusted HTML from site/i18n.
const PLAIN = new Set(["meta.title", "meta.description", "meta.ogDescription", "mark.aria", "nav.aria", "term.aria"]);
PLAIN.add("term.copyAria").add("footer.aria").add("lang.label");
const escapeHtml = (text) =>
    String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const readStrings = (code) => JSON.parse(fs.readFileSync(path.join(__dirname, "i18n", `${code}.json`), "utf8"));
const pageUrl = (lang) => `${SITE}${lang.dir ? `${lang.dir}/` : ""}`;
// Relative link from the page of `from` to the page of `to`.
const relativeLink = (from, to) => `${from.dir ? "../" : "./"}${to.dir ? `${to.dir}/` : ""}`;

const switcher = (lang, strings) => {
    const items = LANGUAGES.map(
        (other) =>
            `<li><a href="${relativeLink(lang, other)}" hreflang="${other.code}" lang="${other.code}"${
                other === lang ? ' aria-current="page"' : ""
            }>${other.name}<span>${other.code}</span></a></li>`,
    ).join("\n          ");
    const globe =
        '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor"/><path d="M1.5 8h13M8 1.5c-2 2.2-2 10.8 0 13M8 1.5c2 2.2 2 10.8 0 13" fill="none" stroke="currentColor"/></svg>';
    const caret =
        '<svg class="caret" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    return `<details class="lang">
        <summary aria-label="${escapeHtml(strings["lang.label"])}: ${escapeHtml(lang.name)}">${globe}<span>${lang.code.split("-")[0].toUpperCase()}</span>${caret}</summary>
        <ul>
          ${items}
        </ul>
      </details>`;
};

const render = (template, lang, english) => {
    const strings = readStrings(lang.code);
    const missing = Object.keys(english).filter((key) => !(key in strings));
    const extra = Object.keys(strings).filter((key) => !(key in english));
    if (missing.length || extra.length)
        throw new Error(`site/i18n/${lang.code}.json: missing [${missing.join(", ")}], unknown [${extra.join(", ")}]`);
    const alternates = [
        ...LANGUAGES.map((other) => `<link rel="alternate" hreflang="${other.code}" href="${pageUrl(other)}">`),
        `<link rel="alternate" hreflang="x-default" href="${SITE}">`,
    ].join("\n");
    const scriptStrings = JSON.stringify({
        results: `${lang.dir ? "../" : ""}results.json`,
        yes: strings["results.yes"],
        no: strings["results.no"],
        error: strings["results.error"],
        copy: strings["term.copy"],
        copied: strings["term.copied"],
    }).replace(/</g, "\\u003c");
    const values = {
        ...Object.fromEntries(
            Object.entries(strings).map(([key, value]) => [key, PLAIN.has(key) ? escapeHtml(value) : value]),
        ),
        lang: lang.code,
        canonical: pageUrl(lang),
        ogLocale: lang.ogLocale,
        alternates,
        switcher: switcher(lang, strings),
        readme: `${REPO}/blob/main/${lang.readme}`,
        scriptStrings,
    };
    return template.replace(/\{\{([\w.]+)\}\}/g, (match, key) => {
        if (!(key in values)) throw new Error(`site/template.html: no value for ${match} (${lang.code})`);
        return values[key];
    });
};

/** @returns {{ file: string, html: string }[]} */
const pages = () => {
    const template = fs.readFileSync(path.join(__dirname, "template.html"), "utf8").replace(/\r\n/g, "\n");
    const english = readStrings("en");
    return LANGUAGES.map((lang) => ({
        file: path.join(DOCS, lang.dir, "index.html"),
        html: render(template, lang, english),
    }));
};

if (require.main === module) {
    const check = process.argv.includes("--check");
    const stale = [];
    for (const { file, html } of pages()) {
        const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") : null;
        if (current === html) continue;
        stale.push(path.relative(process.cwd(), file));
        if (!check) {
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, html);
        }
    }
    if (check && stale.length) {
        console.error(`Out of date (run npm run site): ${stale.join(", ")}`);
        process.exitCode = 1;
    } else console.log(stale.length ? `wrote ${stale.join(", ")}` : "site is up to date");
}

module.exports = { pages, LANGUAGES };
