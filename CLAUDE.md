# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm test                  # run the suite (node --test test/test.js)
npm run test:coverage     # same, under c8
npm run test:cjs          # the suite with require(esm) disabled (CommonJS guard)
npm run lint              # eslint .
npm run lint:fix          # eslint . --fix
npm run format            # prettier --write .
npm run format:check      # prettier --check .
npm run update            # rm -rf node_modules package-lock.json && ncu -u && npm install
```

Run a single test by name with Node's built-in runner:

```bash
node --test --test-name-pattern="From Latin_1 to UTF-8" test/test.js
```

## Architecture

The whole package is `lib/encoding.js`, a thin wrapper around [iconv-lite](https://github.com/ashtuchkin/iconv-lite) that exports one function, `convert(str, to, from = 'UTF-8')`, which always returns a Buffer.

- `checkEncoding()` normalizes charset aliases before they reach iconv-lite (`latin1` -> `ISO-8859-1`, `win1252` -> `WINDOWS-1252`, `utf8` -> `UTF-8`, `ks_c_5601-1987` -> `CP949`, `us-ascii` -> `ASCII`) and upper-cases the result.
- A string input with a non-UTF-8 source charset is read as a `binary` (latin1) Buffer first.
- Same source and target charset is a no-op apart from turning a string into a Buffer.
- A conversion error is logged with `console.error` and the input is returned unchanged (as a Buffer). Callers depend on `convert()` never throwing, so do not change that.

Tests live in `test/test.js` and use `node:test` with `node:assert/strict`.

## Platform constraints

EmailEngine pulls this package in through gettext-parser, a development dependency there (`gettext-extract.js` and some tests), so it is not part of the EmailEngine binary. It still follows the rules our packages share, and its many other consumers load it with `require()`. Two rules follow:

- **Node.js 20 is the supported minimum.** Tests and tooling must work on Node 20, 22, 24 and latest (the CI matrix), and the runtime code must never need more than Node 20. `package.json` states it (`engines.node` is `>=20.0.0`, since 0.1.14), and in practice `lib/` stays far more conservative than Node 20 because older consumers still install it.
- **Everything that reaches runtime must be genuinely CommonJS.** Do not convert to ESM. `require()` of this package and of `iconv-lite` must work with `--no-experimental-require-module`: Node 22+ (and 20.19) load ESM through `require()` by default, which would hide an ESM-only dependency until a consumer without require(esm) fails. A CJS wrapper around a dynamic `import()` does not count. Never upgrade to an ESM-only dependency; if one goes ESM-only, pin its last CommonJS line in `.ncurc.js` (`reject` or `target`) with a comment giving the reason.

Check with `npm run test:cjs`, which runs the suite under `NODE_OPTIONS=--no-experimental-require-module`. CI runs it on Node 22 and later, the versions where require(esm) is on by default.

## Critical constraints

- **Nothing here may change what consumers get without a deliberate decision.** This package has millions of weekly downloads, mostly as a transitive dependency (node-fetch v2 optional peer, gettext-parser, which is how EmailEngine pulls it in, and many more), and a lot of those consumers run very old Node versions. The repo tooling (eslint, prettier, c8, the CI matrix on Node 20/22/24/latest) is development-only.
    - Node 20 is the minimum, as everywhere else (`engines: ">=20.0.0"` since 0.1.14). Older Node versions are not supported or tested.
    - The `files` list publishes only `lib/` (plus README, LICENSE and package.json, which npm always includes). Keep every runtime file under `lib/`.
    - `lib/encoding.js` keeps its original style (`var`, escaped `-` in regexes). `eslint.config.js` turns `no-var` and `no-useless-escape` off for `lib/` so the shipped file is not rewritten for style.
    - Do not add dependencies.
    - `iconv-lite` is pinned exactly, like every dependency of our packages (0.7.3 since 0.1.14, the version EmailEngine carries). Consumers reach this package through `^0.1.x` ranges, `gettext-parser` among them, so a release here lands in their installs without them opting in: keep releases within 0.1.x and make each runtime change a deliberate one.
- **Releases go through release-please**, as in the other Postal Systems packages: `release-please-config.json` (manifest mode, plain `vX.Y.Z` tags) and `.github/workflows/release.yaml`, which publishes to npm through trusted publishing (OIDC, no token secret; the trusted publisher on npmjs.com names this repository and `release.yaml`, so the workflow file must keep that name). A `fix:` or `feat:` commit on master opens or updates the release PR, and merging it tags and publishes. Never bump the version in `package.json` or run `npm publish` by hand. Because every release reaches millions of installs, a runtime change still needs the deliberate decision described above before it is committed.

## Conventions

These mirror the conventions used across Postal Systems projects (see `../emailengine`).

**Git commits**

- Use Conventional Commits, and keep the prefixes honest, since release-please turns `fix:` and `feat:` into a release: those only for runtime changes, `chore:`/`build:`/`ci:`/`docs:`/`style:`/`test:` for everything else.
- Do **not** list Claude or any AI assistant as a co-author or co-contributor in commit messages or PR descriptions (no `Co-Authored-By` trailer).
- Append `[skip ci]` to commits that do not change runtime behavior (docs, comments, formatting) to avoid spending CI minutes. Never add it to a `fix:` or `feat:` commit, and never quote the marker literally in a commit message body, since GitHub matches it anywhere in the message.

**Code and docs style**

- No emojis anywhere in code or documentation, printable ASCII only.
- Use a single hyphen-minus (`-`) as a dash. Never use double hyphens, em dashes, or en dashes.

**Before committing code changes**

1. `npm run format` and `npm run lint`
2. `npm test`
3. For non-trivial changes, consider `/simplify` and `/security-review`.

**After pushing**

- Check the workflow runs for the push (`gh run list --branch <branch>`) and report their status. If a run fails for an infrastructure reason (HTTP 403, "account suspended" on checkout), check <https://www.githubstatus.com/> before assuming the change caused it.
