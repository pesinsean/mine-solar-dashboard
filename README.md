# Coal mine to solar model

[![Test](https://github.com/pesinsean/mine-solar-dashboard/actions/workflows/test.yml/badge.svg)](https://github.com/pesinsean/mine-solar-dashboard/actions/workflows/test.yml)

An interactive dashboard for one question: does it pay to put solar, or solar with crops underneath, on closed coal mine land in India?

It compares three options over 25 years: ground-mount solar (S1), agrivoltaics (S2), and agrivoltaics with enhanced rock weathering (S3). It is part of a Duke Master of Environmental Management master's project and is a work in progress.

**[Open the interactive page](https://pesinsean.github.io/mine-solar-dashboard/)**

[![The coal mine to solar dashboard: NPV of ground-mount solar, agrivoltaics, and agrivoltaics with rock weathering](docs/screenshot.png)](https://pesinsean.github.io/mine-solar-dashboard/)

## Use it

Use the link above, or open `index.html` in a browser. There is nothing to install or build. Drag the sliders and the results update.

## Files

| File | What it does |
|---|---|
| `model.js` | The financial model, with every default input at the top |
| `index.html` | The dashboard: inputs, charts and results |
| `tests/parity.test.js` | Checks `model.js` against the Excel model |
| `tests/cases.json` | Expected results, recalculated from the workbook for 12 cases |

## Test it

```bash
node tests/parity.test.js
```

The tests need Node.js (CI uses version 22) and no packages.

The test makes 1,044 comparisons (NPV, IRR, LCOE, payback, debt cover, tax and more). When the Excel model changes, update the defaults in `model.js` and regenerate `tests/cases.json`.

## Assumptions and limits

- **Placeholders:** the land area (250 ha, also used as the mine area still to close) and the grading cost (₹200,000 per ha) are round, illustrative numbers, not figures from any mine. They are marked `PLACEHOLDER` in `model.js` and labeled on the dashboard. Replace them with a site's own values.
- Money is in rupees crore (10 million rupees) at 2026 prices. NPV is after tax.
- Grid charges and duties are for Jharkhand. Other states need their own.
- Crop prices are as published in each study and are not adjusted for inflation.
- Carbon credits are off by default because eligibility is not established.
- Sources for the main inputs are listed at the bottom of the dashboard.

The web version was built with Claude from the project team's Excel model.
