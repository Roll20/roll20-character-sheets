// Build the html, css, and translation.json for Roll20
import fs from "node:fs";
import { build } from "astro";
import * as cheerio from "cheerio";
import { buildSync } from "esbuild";

const sheet = JSON.parse(fs.readFileSync("sheet.json", "utf8"));

/**
 * Bundle the sheetworker into one script
 * @returns {string} sheetworker for <script type="text/worker">
 */
const buildWorker = () => {
  const result = buildSync({
    entryPoints: ["src/worker/index.ts"],
    bundle: true,
    write: false,
    format: "iife",
    target: "es2020",
    tsconfigRaw: { compilerOptions: { alwaysStrict: true } },
  });

  return result.outputFiles[0].text;
};

/**
 * Render src/pages/index.astro into .build/dist
 * css goes in its own file (not minified) so Roll20 gets it separately
 */
const buildPage = async () => {
  await build({
    root: ".",
    outDir: ".build/dist",
    compressHTML: false,
    logLevel: "warn",
    build: { inlineStylesheets: "never" },
    vite: {
      build: { cssMinify: false },
      css: { preprocessorOptions: { scss: { charset: false } } },
    },
  });
};

/**
 * Split Astro's page into the html and css Roll20 wants
 * Roll20 doesn't want the <!DOCTYPE> or the <link> to the stylesheet
 * @returns {{html: string, css: string}} sheet html and css
 */
const splitPage = () => {
  const html = fs
    .readFileSync(".build/dist/index.html", "utf8")
    .replace(/^<!DOCTYPE html>\n/, "")
    .replace(/<link rel="stylesheet" href="[^"]*">/g, "");

  const css = fs
    .readdirSync(".build/dist/_astro")
    .filter((file) => file.endsWith(".css"))
    .map((file) => fs.readFileSync(`.build/dist/_astro/${file}`, "utf8"))
    .join("\n");

  return { html, css };
};

/**
 * Create translations from every data-i18n key in the html
 * data-i18n uses the element's text, the others use their attribute
 * a line break + indent from formatting becomes one space (a bare &#10; stays)
 * a key with no text uses itself
 * @param {string} html sheet html
 * @returns {object} key value pairs, sorted by key
 */
const createTranslation = (html) => {
  const page = cheerio.load(html);
  const translation = {};
  const keys = [
    ["data-i18n"],
    ["data-i18n-title", "title"],
    ["data-i18n-placeholder", "placeholder"],
    ["data-i18n-alt", "alt"],
    ["data-i18n-label", "label"],
    ["data-i18n-aria-label", "aria-label"],
  ];

  for (const [keyAttribute, textAttribute] of keys) {
    page(`[${keyAttribute}]`).each((_, element) => {
      const key = page(element).attr(keyAttribute);
      const text = textAttribute
        ? page(element).attr(textAttribute)
        : page(element)
            .text()
            .replace(/[ \t]*\n[ \t]+/g, " ")
            .trim();

      if (text) translation[key] = text;
      else translation[key] ??= key;
    });
  }

  const sorted = Object.entries(translation).sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(sorted);
};

// Build it all: the worker first (pages/index.astro reads it), then the page,
// then split the page into the files Roll20 wants
fs.mkdirSync(".build", { recursive: true });
fs.writeFileSync(".build/worker.js", buildWorker());
await buildPage();

const { html, css } = splitPage();
const translation = createTranslation(html);
fs.writeFileSync(sheet.html, html);
fs.writeFileSync(sheet.css, css);
fs.writeFileSync("translation.json", JSON.stringify(translation, null, 2));

console.log(`built ${sheet.html}, ${sheet.css}, and translation.json`);
