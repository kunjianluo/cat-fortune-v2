# cat-fortune-v2

cat-fortune-v2 reorganizes V1 into a structured layout with separate content and logic layers, keeping the original playable base files while preparing the project for clearer docs, schemas, scripts, and assets.

## CSV Runtime Flow

Editable content lives in `cat_fortune_csv_exports/`. The browser does not parse CSV files directly; run the compile step to generate the static runtime payload:

```sh
node scripts/compile-csv-to-runtime.js
```

This writes `content/runtime-data.json`, which is loaded by `app.js` at runtime.

For local testing, serve the project as a static site so `fetch()` can load the JSON file:

```sh
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

## Validation

These scripts require Node.js and use only built-in Node modules.

```sh
node scripts/compile-csv-to-runtime.js
node scripts/validate-content.js
node scripts/build-content-report.js
node scripts/check-prd-markdown.js
node scripts/audit-content-review.js
```

`check-prd-markdown.js` checks the converted Markdown PRD source for appendix and Q01-Q40 coverage.
`audit-content-review.js` summarizes content fields that still need manual review, including inferred titles, generated riddle text, and inferred taxonomy.
