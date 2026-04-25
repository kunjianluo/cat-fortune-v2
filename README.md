# cat-fortune-v2

cat-fortune-v2 reorganizes V1 into a structured layout with separate content and logic layers, keeping the original playable base files while preparing the project for clearer docs, schemas, scripts, and assets.

## Validation

These scripts require Node.js and use only built-in Node modules.

```sh
node scripts/validate-content.js
node scripts/build-content-report.js
node scripts/check-prd-markdown.js
node scripts/audit-content-review.js
```

`check-prd-markdown.js` checks the converted Markdown PRD source for appendix and Q01-Q40 coverage.
`audit-content-review.js` summarizes content fields that still need manual review, including inferred titles, generated riddle text, and inferred taxonomy.
