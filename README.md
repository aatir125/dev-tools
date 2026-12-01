# Dev Tools

Free developer tools that run entirely in your browser. No sign-up, no backend, no database, no tracking — everything is static HTML, CSS and JavaScript, and your data never leaves your browser.

Live site (once deployed): https://aatir125.github.io/dev-tools/

## Tools

| Tool | Page | What it does |
| --- | --- | --- |
| JSON Formatter & Validator | `json-formatter.html` | Pretty-print (2-space, 4-space or tab indent), validate with line/column errors, minify, copy and download |
| Base64 Encoder & Decoder | `base64.html` | Encode/decode text and files; Unicode-safe (TextEncoder/TextDecoder, not raw `btoa` on Unicode) |
| Regex Tester | `regex-tester.html` | Live match highlighting, capture groups, replace with `$1` backreferences, presets, flags g/i/m/s/u |
| JWT Decoder | `jwt-decoder.html` | Decode header and payload (Base64URL), show `iat`/`exp` as readable dates and whether the token is expired. Does **not** verify the signature |
| UUID Generator | `uuid-generator.html` | Secure random UUID v4 via `crypto.getRandomValues`; generate 1, 10 or 100; with/without hyphens, upper/lowercase; copy all or download |
| Cron Generator & Explainer | `cron-generator.html` | Build a cron expression from minute/hour/day/month/weekday fields, or explain any pasted 5-field expression in plain English; presets included |
| SQL Formatter & Code Minifier | `sql-formatter.html` | Basic SQL formatter (keyword uppercasing + clause indentation) and an HTML/CSS/JS minifier with before/after sizes |

## Files

- `index.html` — home page with a card for each tool
- `styles.css` — shared styles (system fonts, responsive, mobile-friendly)
- `tools.js` — shared logic as pure functions, UMD export (browser global `DevTools` and Node `require`)
- `test.js` — Node tests for the core logic (not part of the published site)
- `json-formatter.html`, `base64.html`, `regex-tester.html`, `jwt-decoder.html`, `uuid-generator.html`, `cron-generator.html`, `sql-formatter.html`
- `sitemap.xml` — every page under https://aatir125.github.io/dev-tools/

## How to deploy to GitHub Pages

1. Create a **public** GitHub repository named `dev-tools` under the `aatir125` account.
2. Upload the contents of this folder (everything except `test.js`) to the repository, or push with git:
   ```bash
   git init
   git add .
   git commit -m "Dev tools site"
   git branch -M main
   git remote add origin https://github.com/aatir125/dev-tools.git
   git push -u origin main
   ```
3. In the repository, go to **Settings → Pages**, set Source to **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. The site will be live at https://aatir125.github.io/dev-tools/ within a few minutes.

## Tests

```bash
node test.js
```

Runs the Node test suite against `tools.js` (JSON formatting/minifying, Base64 including Unicode round-trips, regex matching/replace/highlighting, JWT decoding, UUID v4 format, cron explaining/building, SQL formatting and code minifying). All tests must pass.

## Privacy

Your data never leaves your browser — everything runs client-side.
