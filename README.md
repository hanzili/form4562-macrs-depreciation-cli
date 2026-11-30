# form4562-macrs-depreciation-cli

A zero-dependency, 100% offline Node.js CLI & ESM library (`form4562-macrs`) for controllers, tax preparers, and corporate accounting teams automating **2026 IRS Form 4562 (Parts I–VI)**, **IRS Publication 946 MACRS Tables A-1 through A-7a**, **Automatic 40% Mid-Quarter Convention Testing (Reg. §1.168(d)-1)**, **2026 Section 179 (`$2,560,000` / `$4,090,000` phase-out) & 100% Bonus Depreciation**, **IRC §280F Luxury Auto & Heavy SUV Caps**, **Book-vs-Tax ASC 740 Deferred Tax Liabilities (DTL)**, **IRC §1245 / §1250 / §1231 Disposal Recapture**, and **Balanced ERP Journal Entries** — with **zero fixed-asset schedules, purchase prices, or tax positions uploaded to any server**:

1. **Full 2026 Form 4562 & Book-vs-Tax Engine (`calculate`):** Computes line-by-line **IRS Form 4562 Parts I–V** (plus Part VI §197 180-month amortization), exact **IRS Pub. 946 Tables A-1 through A-7a & Table A-8 (15-Yr QIP)**, **2026 Section 179 (`$2,560,000` max / `$4,090,000` phase-out / `$32,000` Heavy SUV cap)** with business taxable income carryover (Line 13), **100% Bonus Depreciation (P.L. 119-21)** + per-class §168(k)(7) election-out, **IRC §280F luxury auto caps (`$20,400` with bonus / `$12,400` without bonus; `≤50%` business-use ADS 5-Yr SL)**, **GAAP Straight-Line Book-vs-Tax temporary differences & ASC 740 DTL rollforward** (`--tax-rate 0.27`), and **Form 4797 IRC §1245 / §1250 / §1231 disposal recapture** (`--format markdown|json|csv`, plus `--fail-on-mid-quarter` CI exit code `2`).
2. **Dedicated Reg. §1.168(d)-1 40% Mid-Quarter Convention Test (`mid-quarter`):** Evaluates Q1–Q4 eligible personal property basis (automatically excluding 27.5/39-Yr real property, §179 expensed basis, same-year disposals, and §197 intangibles) and calculates the **exact minimum Q4 Section 179 election dollar amount** required to drop the Q4 ratio to `≤40.00%` and restore Half-Year convention (`Table A-1`).
3. **Balanced Year-End ERP Journal Entry Generator (`je`):** Emits ready-to-import GAAP Depreciation (`FA-2026-DEPR`), ASC 740 Deferred Tax Liability (`FA-2026-DTL`), and Fixed Asset Disposal Gain/Loss (`FA-2026-DISP-01`) journal entries (**`DR === CR` to `$0.00` variance**) in **QuickBooks Online (`--erp qbo`)**, **Xero (`--erp xero`)**, or **NetSuite (`--erp netsuite`)** CSV formats (plus `markdown` and `json`).

> **Prefer an interactive browser-local fixed asset depreciation workbench with drag-and-drop CSV import, live 40% Mid-Quarter simulator, multi-year Book-vs-Tax rollforward charts, CPA Excel (`.xlsx`) workpaper export, and Form 4562 PDF packets (zero asset data leaves your browser)?** Use **[FixedAssetSheet (`https://depreciation.hanzilla.co`)](https://depreciation.hanzilla.co)**.

## Quick Usage

Requires Node.js `>= 18.0.0` (zero runtime dependencies — no `npm install` needed).

```bash
# 1. Full 2026 Form 4562 (Parts I–V), MACRS, Book-vs-Tax ASC 740 DTL & §1245 recapture
node bin/cli.mjs calculate samples/assets-2026.csv
node bin/cli.mjs calculate samples/assets-2026.csv --tax-rate 0.27 --format json
node bin/cli.mjs calculate samples/assets-2026.csv --format csv -o out/fixed-assets-2026.csv
node bin/cli.mjs calculate samples/assets-2026.csv --fail-on-mid-quarter

# 2. Dedicated Reg. §1.168(d)-1 40% Mid-Quarter Test + exact minimum Q4 Section 179 action
node bin/cli.mjs mid-quarter samples/assets-2026.csv
node bin/cli.mjs mid-quarter samples/assets-2026.csv --format json --fail-on-mid-quarter

# 3. Balanced year-end ERP journal entries (DR === CR to $0.00) in QBO, Xero, or NetSuite CSV
node bin/cli.mjs je samples/assets-2026.csv --erp qbo -o out/qbo_fixed_asset_je.csv
node bin/cli.mjs je samples/assets-2026.csv --erp xero
node bin/cli.mjs je samples/assets-2026.csv --erp netsuite --format markdown
```

### Sample Terminal Output (`calculate`, `mid-quarter`, & `je`)

```markdown
# IRS Form 4562 & MACRS Fixed Asset Depreciation Report (2026)

- **Entity:** Apex Industrial Manufacturing LLC | **Tax Year:** 2026 | **Assets Evaluated:** 6
- **40% Mid-Quarter Test (Reg. §1.168(d)-1):** **TRIGGERED** (Q4 Ratio: **50.14%**) | **Convention Applied:** `MQ`
- **Bonus Regime:** `PL_119_21_100` | **Effective Tax Rate (ASC 740):** 27.0% (Fed 21% + State 6%)
- **Form 4562 Line 22 Total Tax Depr:** **$209,564.04** | **GAAP Book Depr:** **$49,766.17**
- **Schedule M-1 Depr Diff (Tax − Book):** **$159,797.87** | **Ending ASC 740 DTL:** **$43,776.90** (FY DTE: $36,811.08)
- **ERP Journal Entries:** 8 lines | DR $135,041.54 = CR $135,041.54 (**BALANCED · $0.00 variance**)

## IRS Form 4562 Summary (Parts I–V)

| Form 4562 Section / Line | Description | Amount |
| --- | --- | ---: |
| Part I · Line 1 | Maximum Section 179 dollar limitation (2026) | $2,560,000.00 |
| Part I · Line 2 | Total cost of Section 179 property placed in service | $369,000.00 |
| Part I · Line 3 | Threshold cost of Section 179 property before reduction | $4,090,000.00 |
| Part I · Line 4 | Reduction in limitation (Line 2 − Line 3, min $0) | $0.00 |
| Part I · Line 5 | Dollar limitation for tax year (Line 1 − Line 4) | $2,560,000.00 |
| **Part I · Line 12** | **Section 179 expense deduction** | **$0.00** |
| **Part II · Line 14** | **Special depreciation allowance (Bonus — non-listed)** | **$120,000.00** |
| Part III · Line 17 | MACRS deductions for assets placed in service in prior years | $1,679.04 |
| Part III · Line 19 (7_YR) | 7-Year GDS (Machinery, Office Furniture, Equipment) [MQ · 200% DB · Basis $185,000.00] | $6,604.50 |
| Part III · Line 19 (39_YR) | 39-Year Nonresidential Real Property (SL Mid-Month) [MM · SL · Basis $950,000.00] | $17,280.50 |
| Part IV · Line 21 | Listed property total (Part V, 1 asset) | $64,000.00 |
| **Part IV · Line 22** | **Total Form 4562 Depreciation Deduction** | **$209,564.04** |

## Disposals & IRC §1245 / §1250 / §1231 Recapture (Form 4797 · 1)

| Tag | Disposal Date | Proceeds | Tax Adj Basis | Total Tax Gain/(Loss) | §1245 Ordinary | §1250 (25%) | §1231 Capital/Loss | GAAP Book Gain/(Loss) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `FA-2024-009` | 2026-08-20 | $34,000.00 | $10,075.20 | $23,924.80 | **$23,924.80** | $0.00 | $0.00 | $464.29 |
```

```markdown
# Reg. §1.168(d)-1 — 40% Mid-Quarter Convention Test (2026)

- **Entity:** Apex Industrial Manufacturing LLC | **Tax Year:** 2026
- **Test Result:** **TRIGGERED (>40.00% in Q4)** | **Q4 Ratio:** **50.14%** | **Convention Applied:** `MQ`
- **Minimum Q4 Section 179 Action to Restore Half-Year:** **$62,334**

| Quarter | Eligible Personal Property Basis | Share of Annual Basis | IRS Pub. 946 Table (if MQ) |
| --- | ---: | ---: | --- |
| Q1 (Jan–Mar) | $106,000.00 | 28.73% | Table A-2 (MQ Q1) |
| Q2 (Apr–Jun) | $78,000.00 | 21.14% | Table A-3 (MQ Q2) |
| Q3 (Jul–Sep) | $0.00 | 0.00% | Table A-4 (MQ Q3) |
| **Q4 (Oct–Dec)** | **$185,000.00** | **50.14%** | **Table A-5 (MQ Q4)** |
| **Total Eligible Basis** | **$369,000.00** | **100.00%** | Mid-Quarter Active |

> 40% Mid-Quarter Triggered (50.14% placed in Q4). Electing at least $62,334 of Section 179 on Q4 personal property drops the Q4 test ratio to ≤40.0% and restores Half-Year convention!
>
> Formula Verification: `(Q4 $185,000 − §179 $62,334) / (Total $369,000 − §179 $62,334) = $122,666 / $306,666 = 40.00% ≤ 40.00%`
```

```csv
JournalNo,JournalDate,AccountName,Debits,Credits,Description,Name
FA-2026-DEPR,2026-12-31,6300 Depreciation & Amortization Expense,49766.17,,FY2026 GAAP straight-line depreciation across 6 fixed assets,Apex Industrial Manufacturing LLC
FA-2026-DEPR,2026-12-31,1590 Accumulated Depreciation — Fixed Assets,,49766.17,FY2026 accumulated depreciation provision,Apex Industrial Manufacturing LLC
FA-2026-DTL,2026-12-31,8150 Deferred Income Tax Expense,36811.08,,ASC 740 FY2026 book-vs-tax depreciation timing difference @ 27.0%,Apex Industrial Manufacturing LLC
FA-2026-DTL,2026-12-31,2650 Deferred Tax Liability (ASC 740),,36811.08,"Ending DTL $43,776.90 (Temp Diff $162,136.69)",Apex Industrial Manufacturing LLC
FA-2026-DISP-01,2026-08-20,1010 Cash — Asset Disposal Proceeds,34000.00,,Sale proceeds for FA-2024-009 (Toyota 8FGCU25 Warehouse Forklift (Disposed Aug 2026)),Apex Industrial Manufacturing LLC
FA-2026-DISP-01,2026-08-20,1590 Accumulated Depreciation — Fixed Assets,14464.29,,Derecognize accum. depr. for FA-2024-009,Apex Industrial Manufacturing LLC
FA-2026-DISP-01,2026-08-20,1500 Fixed Assets — Historical Cost,,48000.00,Remove historical cost for disposed FA-2024-009,Apex Industrial Manufacturing LLC
FA-2026-DISP-01,2026-08-20,7200 Gain / (Loss) on Disposal of Fixed Assets,,464.29,"GAAP book gain on disposal of FA-2024-009 (Tax §1245: $23,924.80)",Apex Industrial Manufacturing LLC
```

## Programmatic Library API

```js
import fs from 'node:fs';
import {
  buildErpJournalCsv,
  computeFixedAssetPortfolio,
  parseAssetsCsv,
} from './src/index.mjs';

const { assets } = parseAssetsCsv(fs.readFileSync('samples/assets-2026.csv', 'utf8'));
const result = computeFixedAssetPortfolio(assets, {
  entityName: 'Apex Industrial Manufacturing LLC',
  taxYear: 2026,
  federalTaxRatePct: 21,
  stateTaxRatePct: 6,
});

console.log({
  form4562Line22: result.form4562.part4Line22TotalDepreciation, // 209564.04
  midQuarterTriggered: result.midQuarterTest.isTriggered,       // true
  neededQ4Sec179: result.midQuarterTest.neededQ4Sec179,         // 62334
  endingAsc740Dtl: result.totals.totalEndingDtl,                // 43776.90
  sec1245Recapture: result.totals.totalSec1245Recapture,        // 23924.80
  jeBalanced: result.journalBundle.isBalanced,                  // true
});

const qboCsv = buildErpJournalCsv(result.journalBundle, 'QBO', result.settings.entityName);
```

## Important Non-CPA & Non-Tax-Advice Disclaimer

`form4562-macrs-depreciation-cli` is an **offline mathematical MACRS depreciation, IRS Form 4562 preparation, ASC 740 DTL estimation, and ERP journal entry utility** — it is **not** a CPA firm, enrolled agent, tax advisor, legal counsel, or GAAP audit opinion.

- Tax depreciation elections — including **IRC §179** asset-by-asset allocations, **IRC §168(k)(7)** per-class bonus depreciation elections-out, **P.L. 119-21** acquisition-date / binding-contract qualification rules, **IRC §280F** listed-property substantiation, state non-conformity add-backs (e.g., CA, NY, NJ, PA decoupling from federal bonus depreciation or §179 limits), **Form 4797** recapture reporting, and **ASC 740** valuation allowances — must be reviewed and approved by a licensed CPA or qualified tax professional.
- Always reconcile generated MACRS schedules, prior-year accumulated depreciation, Form 4562 totals, and GAAP adjusting journal entries against your fixed asset subledger, purchase invoices, prior-year tax returns, and general ledger trial balance before filing or posting.
- All records in `samples/assets-2026.csv` are 100% synthetic fictional test data.

## Running Tests

```bash
npm test
# or
node --test
```

## License

MIT — see [LICENSE](LICENSE).
