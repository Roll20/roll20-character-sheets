# Welcome to Wilderfeast

![Version](https://img.shields.io/badge/version-2.0-blue.svg?cacheSeconds=2592000)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/MIT)


An unofficial Roll20 sheet for [Wilderfeast](https://horribleguild.com/us/product-category/roleplaying-games/wilderfeast) Tabletop RPG!

It's also an example of a Roll20 sheet built with [Astro](https://astro.build) and [TypeScript](https://www.typescriptlang.org). Feel free to copy it for your own sheet!

## Astro + TypeScript

If you've used pug before, mixins are now components in `src/components/` and `each` loops are `.map()` over the files in `src/data/`. Each component has its own `<style>` block, and the markup is plain HTML. Check out the components for examples.

TypeScript is JavaScript with types. The sheetworkers in `src/worker/` use the same `src/data/` files as the markup, and typos in attribute names or Roll20 functions get caught before you upload!

## Install

```sh
# Install all of the npm packages
$ npm install
```

## Usage

> [!WARNING]
> Please do not edit `wilderfeast.html`, `wilderfeast.css`, or `translation.json` directly: they will be **wiped away** when the `npm` scripts are run. Edit `src/` instead.

```sh
# Build the html, css, and translation.json
$ npm run build

# Rebuild every time something in src/ changes
$ npm run watch

# Format the .astro files
$ npm run format

# Lint and fix the TypeScript, SCSS, and .astro files
$ npm run lint

# Run the tests
$ npm test

# Check the types
$ npm run typecheck
```

## Tests

The tests use [Vitest](https://vitest.dev) and sit next to the code they test, like `src/worker/roll-action.test.ts`. Roll20's sheetworker functions (`getAttrs`, `setAttrs`, `startRoll`, etc.) only exist on Roll20, so `src/worker/mock-roll20.ts` stands in for them and keeps the attributes in memory. Check out the tests for examples.

## Folders

```
src/
├── Sheet.astro         # the whole sheet
├── components/         # one .astro file per section
├── data/               # skills, styles, conditions, etc.
├── styles/             # shared SCSS
├── templates/          # roll templates and their tests
├── worker/             # sheetworkers and their tests
├── types/              # types for Roll20
└── pages/index.astro   # the page Astro builds
```

`build.mjs` bundles the sheetworkers, builds the page with Astro, and writes the html, css, and `translation.json`.

<a href='https://ko-fi.com/R5R54NXP1' target='_blank'><img height='20' style='border:0px;height:20px;' src='https://storage.ko-fi.com/cdn/brandasset/v2/kofi_symbol.png' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>
[![GitHub](https://img.shields.io/badge/@morgdalaine-whitesmoke?style=social&logo=github)](https://github.com/morgdalaine)
[![GitHub](https://img.shields.io/badge/@morgdalaine-whitesmoke?style=social&logo=discord)](https://discordapp.com/users/186973853011017729)
