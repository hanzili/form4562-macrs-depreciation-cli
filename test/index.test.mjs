import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_2026_SETTINGS,
  IRS_TABLE_A1_HY,
  IRS_TABLE_A2_MQ_Q1,
  IRS_TABLE_A3_MQ_Q2,
  IRS_TABLE_A4_MQ_Q3,
  IRS_TABLE_A5_MQ_Q4,
  buildErpJournalCsv,
  computeFixedAssetPortfolio,
  getMacrsTablePercentages,
  parseAssetsCsv,
} from '../src/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CLI_PATH = path.join(ROOT_DIR, 'bin', 'cli.mjs');
const SAMPLE_CSV = path.join(ROOT_DIR, 'samples', 'assets-2026.csv');

function makeAsset(overrides = {}) {
  return {
    id: 'a1',
    assetTag: 'FA-001',
    description: 'Test Asset',
    category: 'Equipment',
    macrsClass: '7_YR',
    placedInServiceDate: '2026-03-15',
    cost: 100000,
    businessUsePct: 100,
    vehicleType: 'NONE',
    electedSec179: 0,
    electOutBonus: true,
    bookUsefulLifeYears: 7,
    bookSalvageValue: 0,
    ...overrides,
  };
}

function assertClose(actual, expected, tolerance = 0.01, msg) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    msg || `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

describe('IRS Publication 946 MACRS Tables & Form 4562 Engine', () => {
  it('1. Every IRS Pub. 946 GDS Table (A-1 through A-5) sums to 100.00%', () => {
    const allTables = [
      IRS_TABLE_A1_HY,
      IRS_TABLE_A2_MQ_Q1,
      IRS_TABLE_A3_MQ_Q2,
      IRS_TABLE_A4_MQ_Q3,
      IRS_TABLE_A5_MQ_Q4,
    ];
    for (const table of allTables) {
      for (const [cls, rates] of Object.entries(table)) {
        const sum = Math.round(rates.reduce((a, b) => a + b, 0) * 1000) / 1000;
        assertClose(sum, 100, 0.01, `${cls} table should sum to 100% (got ${sum})`);
      }
    }
  });

  it('2. 27.5-Yr (Table A-6) and 39-Yr (Table A-7a) Mid-Month schedules sum to 100.000% for every month 1-12', () => {
    for (let month = 1; month <= 12; month += 1) {
      const q = Math.floor((month - 1) / 3) + 1;
      const res275 = getMacrsTablePercentages('27_5_YR', 'MM', month, q);
      const sum275 = res275.rates.reduce((a, b) => a + b, 0);
      assertClose(sum275, 100, 0.01, `27.5-Yr month ${month} sum=${sum275}`);

      const res39 = getMacrsTablePercentages('39_YR', 'MM', month, q);
      const sum39 = res39.rates.reduce((a, b) => a + b, 0);
      assertClose(sum39, 100, 0.01, `39-Yr month ${month} sum=${sum39}`);
    }
  });

  it('3. 5-Year GDS Half-Year (Table A-1) computes exact 20.00% Year-1 depreciation when Bonus is elected out', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({ macrsClass: '5_YR', cost: 50000, electOutBonus: true }),
    ]);
    assert.equal(res.midQuarterTest.isTriggered, false);
    assert.equal(res.computedAssets[0].conventionUsed, 'HY');
    assert.equal(res.computedAssets[0].currentYearTaxDepr, 10000);
    assert.equal(res.computedAssets[0].endingTaxNbv, 40000);
  });

  it('4. 40% Mid-Quarter Test exact boundary: 40.00% stays Half-Year; 40.01% triggers Mid-Quarter', () => {
    const exact40 = computeFixedAssetPortfolio([
      makeAsset({ id: 'q1', placedInServiceDate: '2026-02-01', cost: 60000 }),
      makeAsset({ id: 'q4', placedInServiceDate: '2026-11-01', cost: 40000 }),
    ]);
    assert.equal(exact40.midQuarterTest.q4Percentage, 40);
    assert.equal(exact40.midQuarterTest.isTriggered, false);
    assert.equal(exact40.midQuarterTest.conventionApplied, 'HY');
    assert.equal(exact40.midQuarterTest.neededQ4Sec179, 0);

    const over40 = computeFixedAssetPortfolio([
      makeAsset({ id: 'q1', placedInServiceDate: '2026-02-01', cost: 59990 }),
      makeAsset({ id: 'q4', placedInServiceDate: '2026-11-01', cost: 40010 }),
    ]);
    assert.ok(over40.midQuarterTest.q4Percentage > 40);
    assert.equal(over40.midQuarterTest.isTriggered, true);
    assert.equal(over40.midQuarterTest.conventionApplied, 'MQ');
    assert.equal(over40.computedAssets[0].macrsTableRatePct, 25); // Table A-2 Q1 7-Yr
    assert.equal(over40.computedAssets[1].macrsTableRatePct, 3.57); // Table A-5 Q4 7-Yr
    assert.equal(over40.midQuarterTest.neededQ4Sec179, 17);
  });

  it('5. 40% Mid-Quarter Test excludes 39-Yr real property, §197 intangibles, and same-year disposals', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({ id: 'q1-eq', macrsClass: '5_YR', placedInServiceDate: '2026-02-10', cost: 50000 }),
      makeAsset({ id: 'q4-bldg', macrsClass: '39_YR', placedInServiceDate: '2026-11-15', cost: 2000000 }),
      makeAsset({ id: 'q4-gw', macrsClass: 'SEC_197_15', placedInServiceDate: '2026-11-20', cost: 500000 }),
      makeAsset({
        id: 'q4-same',
        macrsClass: '7_YR',
        placedInServiceDate: '2026-10-05',
        disposalDate: '2026-12-20',
        disposalProceeds: 80000,
        cost: 100000,
      }),
    ]);
    assert.equal(res.midQuarterTest.excludedRealPropertyBasis, 2000000);
    assert.equal(res.midQuarterTest.excludedSec197Basis, 500000);
    assert.equal(res.midQuarterTest.excludedSameYearDisposalBasis, 100000);
    assert.equal(res.midQuarterTest.q4Basis, 0);
    assert.equal(res.midQuarterTest.isTriggered, false);
    assert.equal(res.computedAssets[3].currentYearTaxDepr, 0);
  });

  it('6. Electing exact minimum Q4 Section 179 drops Q4 ratio to <=40.00% and restores Half-Year convention', () => {
    const sample = parseAssetsCsv(fs.readFileSync(SAMPLE_CSV, 'utf8')).assets;
    const triggered = computeFixedAssetPortfolio(sample, DEFAULT_2026_SETTINGS);
    assert.equal(triggered.midQuarterTest.isTriggered, true);
    assert.equal(triggered.midQuarterTest.q4Percentage, 50.1355);
    assert.equal(triggered.midQuarterTest.neededQ4Sec179, 62334);

    // Apply exact neededQ4Sec179 ($62,334) to the Q4 CNC machine
    const planned = sample.map((a) =>
      a.assetTag === 'FA-2026-002'
        ? { ...a, electedSec179: triggered.midQuarterTest.neededQ4Sec179 }
        : a,
    );
    const fixed = computeFixedAssetPortfolio(planned, DEFAULT_2026_SETTINGS);
    assert.equal(fixed.midQuarterTest.isTriggered, false);
    assert.equal(fixed.midQuarterTest.conventionApplied, 'HY');
    assert.ok(fixed.midQuarterTest.q4Percentage <= 40.0);

    // One dollar less ($62,333) must still trigger Mid-Quarter
    const oneDollarShort = sample.map((a) =>
      a.assetTag === 'FA-2026-002'
        ? { ...a, electedSec179: triggered.midQuarterTest.neededQ4Sec179 - 1 }
        : a,
    );
    const stillTriggered = computeFixedAssetPortfolio(oneDollarShort, DEFAULT_2026_SETTINGS);
    assert.equal(stillTriggered.midQuarterTest.isTriggered, true);
  });

  it('7. 2026 Section 179 phase-out above $4,090,000 reduces $2,560,000 max dollar-for-dollar', () => {
    const res = computeFixedAssetPortfolio(
      [
        makeAsset({
          id: 'big-machine',
          macrsClass: '7_YR',
          placedInServiceDate: '2026-03-01',
          cost: 4590000, // $500,000 over $4,090,000 threshold -> max becomes $2,060,000
          electedSec179: 2560000,
          electOutBonus: true,
        }),
      ],
      { businessTaxableIncome: 5000000 },
    );
    assert.equal(res.form4562.part1Line1MaxLimit, 2560000);
    assert.equal(res.form4562.part1Line3ThresholdCost, 4090000);
    assert.equal(res.form4562.part1Line4ReductionInLimitation, 500000);
    assert.equal(res.form4562.part1Line5DollarLimitation, 2060000);
    assert.equal(res.form4562.part1Line12Sec179Deduction, 2060000);
    assertClose(res.computedAssets[0].regularMacrsOrAmort, 2530000 * 0.1429, 0.01);
  });

  it('8. Section 179 Business Taxable Income limit creates exact Form 4562 Line 13 Carryforward', () => {
    const res = computeFixedAssetPortfolio(
      [
        makeAsset({
          id: 'm1',
          macrsClass: '7_YR',
          cost: 300000,
          electedSec179: 250000,
          electOutBonus: true,
        }),
      ],
      { businessTaxableIncome: 100000 },
    );
    assert.equal(res.form4562.part1Line9TentativeDeduction, 250000);
    assert.equal(res.form4562.part1Line12Sec179Deduction, 100000);
    assert.equal(res.form4562.part1Line13CarryforwardToNextYear, 150000);
    assert.equal(res.computedAssets[0].depreciableMacrsBasis, 50000);
    assert.equal(res.computedAssets[0].regularMacrsOrAmort, 7145);
  });

  it('9. Heavy SUV (>6,000 lbs) enforces 2026 $32,000 Section 179 cap while allowing 100% Bonus on remaining basis', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({
        id: 'suv',
        macrsClass: '5_YR',
        vehicleType: 'HEAVY_SUV',
        cost: 90000,
        electedSec179: 90000,
        electOutBonus: false,
      }),
    ]);
    const suv = res.computedAssets[0];
    assert.equal(suv.sec179AllowedInYear, 32000);
    assert.equal(suv.bonusDepreciation, 58000);
    assert.equal(suv.currentYearTaxDepr, 90000);
  });

  it('10. IRC §280F Luxury Auto (<=6,000 lbs) enforces $20,400 Year-1 cap with Bonus and $12,400 without Bonus', () => {
    const withBonus = computeFixedAssetPortfolio([
      makeAsset({
        id: 'sedan1',
        macrsClass: '5_YR',
        vehicleType: 'LUXURY_AUTO',
        cost: 65000,
        electedSec179: 0,
        electOutBonus: false,
      }),
    ]);
    assert.equal(withBonus.computedAssets[0].luxuryAutoCapApplied, true);
    assert.equal(withBonus.computedAssets[0].currentYearTaxDepr, 20400);

    const noBonus = computeFixedAssetPortfolio([
      makeAsset({
        id: 'sedan2',
        macrsClass: '5_YR',
        vehicleType: 'LUXURY_AUTO',
        cost: 65000,
        electedSec179: 0,
        electOutBonus: true,
      }),
    ]);
    assert.equal(noBonus.computedAssets[0].luxuryAutoCapApplied, true);
    assert.equal(noBonus.computedAssets[0].currentYearTaxDepr, 12400);
  });

  it('11. Listed Property with <=50% business use loses §179 & Bonus and forces 5-Yr ADS Straight-Line', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({
        id: 'listed50',
        macrsClass: '5_YR',
        vehicleType: 'HEAVY_SUV',
        cost: 80000,
        businessUsePct: 50,
        electedSec179: 32000,
        electOutBonus: false,
      }),
    ]);
    const asset = res.computedAssets[0];
    assert.equal(asset.listedPropertyUnder50Pct, true);
    assert.equal(asset.sec179AllowedInYear, 0);
    assert.equal(asset.bonusDepreciation, 0);
    assert.equal(asset.currentYearTaxDepr, 4000); // $40k * 10% ADS 5-Yr SL HY Yr1
  });

  it('12. P.L. 119-21 100% Bonus Depreciation & per-class election-out (§168(k)(7)) work independently', () => {
    const res = computeFixedAssetPortfolio(
      [
        makeAsset({ id: 'it5', macrsClass: '5_YR', cost: 40000, electOutBonus: false }),
        makeAsset({ id: 'eq7', macrsClass: '7_YR', cost: 100000, electOutBonus: false }),
      ],
      { bonusRegime: 'PL_119_21_100', electOutBonusClasses: ['7_YR'] },
    );
    assert.equal(res.computedAssets[0].bonusDepreciation, 40000);
    assert.equal(res.computedAssets[1].bonusDepreciation, 0);
    assert.equal(res.computedAssets[1].regularMacrsOrAmort, 14290);
  });

  it('13. 39-Year Commercial Building placed in April uses exact IRS Table A-7a rate (1.819%)', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({
        id: 'wh',
        macrsClass: '39_YR',
        placedInServiceDate: '2026-04-15',
        cost: 1000000,
        electOutBonus: false, // Must ignore Bonus for 39-Yr real property
      }),
    ]);
    assert.equal(res.computedAssets[0].bonusDepreciation, 0);
    assert.equal(res.computedAssets[0].conventionUsed, 'MM');
    assert.equal(res.computedAssets[0].macrsTableRatePct, 1.819);
    assert.equal(res.computedAssets[0].currentYearTaxDepr, 18190);
  });

  it('14. 15-Year QIP Straight-Line supports both 100% Bonus and Table A-8 SL (3.33% Yr1) on election-out', () => {
    const withBonus = computeFixedAssetPortfolio([
      makeAsset({ id: 'qip1', macrsClass: 'QIP_15', cost: 100000, electOutBonus: false }),
    ]);
    assert.equal(withBonus.computedAssets[0].bonusDepreciation, 100000);

    const noBonus = computeFixedAssetPortfolio([
      makeAsset({ id: 'qip2', macrsClass: 'QIP_15', cost: 100000, electOutBonus: true }),
    ]);
    assert.equal(noBonus.computedAssets[0].macrsTableRatePct, 3.33);
    assert.equal(noBonus.computedAssets[0].currentYearTaxDepr, 3330);
  });

  it('15. Section 197 15-Year Goodwill amortizes strictly 180-month full-month SL (Form 4562 Part VI)', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({
        id: 'gw',
        macrsClass: 'SEC_197_15',
        placedInServiceDate: '2026-07-01', // Jul-Dec = 6 months => 6/180 * 180,000 = $6,000
        cost: 180000,
        electedSec179: 50000,
        electOutBonus: false,
        bookUsefulLifeYears: 15,
      }),
    ]);
    assert.equal(res.computedAssets[0].sec179AllowedInYear, 0);
    assert.equal(res.computedAssets[0].bonusDepreciation, 0);
    assert.equal(res.computedAssets[0].currentYearTaxDepr, 6000);
    assert.equal(res.form4562.part6Line42Amortization, 6000);
  });

  it('16. Disposal of prior-year equipment computes HY 50% disposal depr & exact §1245 Recapture vs §1231 Capital Gain', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({
        id: 'disp1',
        macrsClass: '7_YR',
        placedInServiceDate: '2024-05-10',
        cost: 100000,
        priorTaxBonusPct: 60,
        priorTaxConvention: 'HY',
        electOutBonus: false,
        disposalDate: '2026-08-15',
        disposalProceeds: 110000,
      }),
    ]);
    const a = res.computedAssets[0];
    assert.equal(a.priorTaxAccumDepr, 75512);
    assert.equal(a.currentYearTaxDepr, 3498);
    assert.equal(a.endingTaxAccumDepr, 79010);
    assert.equal(a.taxAdjustedBasisAtDisposal, 20990);
    assert.equal(a.totalTaxGainLoss, 89010);
    assert.equal(a.sec1245OrdinaryRecapture, 79010);
    assert.equal(a.sec1231CapitalGainLoss, 10000);
    assert.equal(a.endingTaxNbv, 0);
    assert.equal(a.endingDtl, 0);
  });

  it('17. Disposal of 39-Yr Real Property computes Mid-Month disposal depr & Unrecaptured §1250 25% Gain', () => {
    const res = computeFixedAssetPortfolio([
      makeAsset({
        id: 'bldg-disp',
        macrsClass: '39_YR',
        placedInServiceDate: '2025-01-15', // Yr1 Table A-7a Jan = 2.461% => $24,610
        cost: 1000000,
        electOutBonus: true,
        bookUsefulLifeYears: 39,
        disposalDate: '2026-07-10', // Yr2 = 2.564% * (7 - 0.5)/12 = $13,888.33
        disposalProceeds: 1150000,
      }),
    ]);
    const a = res.computedAssets[0];
    assert.equal(a.priorTaxAccumDepr, 24610);
    assert.equal(a.currentYearTaxDepr, 13888.33);
    assert.equal(a.endingTaxAccumDepr, 38498.33);
    assert.equal(a.sec1245OrdinaryRecapture, 0);
    assert.equal(a.sec1250Unrecaptured25Gain, 38498.33);
    assert.equal(a.sec1231CapitalGainLoss, 150000);
  });

  it('18. Sample 6-asset corporate register matches FixedAssetSheet exact Form 4562, DTL, §1245 & balanced ERP JEs', () => {
    const parsed = parseAssetsCsv(fs.readFileSync(SAMPLE_CSV, 'utf8'));
    assert.equal(parsed.assets.length, 6);
    const res = computeFixedAssetPortfolio(parsed.assets, DEFAULT_2026_SETTINGS);

    assert.equal(res.midQuarterTest.isTriggered, true);
    assert.equal(res.midQuarterTest.q4Percentage, 50.1355);
    assert.equal(res.form4562.part2Line14BonusAllowance, 120000);
    assert.equal(res.form4562.part4Line21ListedPropertyTotal, 64000);
    assert.equal(res.form4562.part4Line22TotalDepreciation, 209564.04);
    assert.equal(res.totals.totalCurrentYearBookDepr, 49766.17);
    assert.equal(res.totals.totalEndingDtl, 43776.9);
    assert.equal(res.totals.totalSec1245Recapture, 23924.8);
    assert.equal(res.journalBundle.isBalanced, true);
    assert.equal(res.journalBundle.variance, 0);
    assert.equal(res.journalBundle.totalDebits, res.journalBundle.totalCredits);

    // Verify all 3 ERP CSV exports render with required headers
    const qboCsv = buildErpJournalCsv(res.journalBundle, 'QBO', 'Apex Corp');
    const xeroCsv = buildErpJournalCsv(res.journalBundle, 'XERO', 'Apex Corp');
    const nsCsv = buildErpJournalCsv(res.journalBundle, 'NETSUITE', 'Apex Corp');
    assert.ok(qboCsv.startsWith('JournalNo,JournalDate,AccountName,Debits,Credits,Description,Name'));
    assert.ok(xeroCsv.startsWith('*Narration,*Date,Description,*AccountCode,*TaxRate,*Amount'));
    assert.ok(nsCsv.startsWith('External ID,TranDate,Subsidiary,Account,Debit,Credit,Memo'));
  });
});

describe('CLI Subprocess Integration (calculate, mid-quarter, je)', () => {
  it('19. CLI `calculate` supports --format json, --format csv, and --tax-rate decimal override', () => {
    const jsonOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'calculate', SAMPLE_CSV, '--format', 'json', '--tax-rate', '0.25'],
      { encoding: 'utf8' },
    );
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed.combinedTaxRatePct, 25);
    assert.equal(parsed.form4562.part4Line22TotalDepreciation, 209564.04);
    assert.equal(parsed.totals.totalEndingDtl, 40534.18);

    const csvOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'calculate', SAMPLE_CSV, '--format', 'csv'],
      { encoding: 'utf8' },
    );
    const csvLines = csvOut.trim().split('\n');
    assert.equal(csvLines.length, 7); // Header + 6 assets
    assert.ok(csvLines[0].includes('Sec1245OrdinaryRecapture'));
  });

  it('20. CLI `calculate --fail-on-mid-quarter` exits with code 2 when Q4 > 40% and code 0 when <= 40%', () => {
    let exitCode = 0;
    try {
      execFileSync(
        process.execPath,
        [CLI_PATH, 'calculate', SAMPLE_CSV, '--fail-on-mid-quarter', '--format', 'json'],
        { encoding: 'utf8' },
      );
    } catch (err) {
      exitCode = err.status;
    }
    assert.equal(exitCode, 2);

    // Create a temp CSV with Q4 <= 40% and verify exit code 0
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'f4562-test-'));
    const safeCsv = path.join(tmpDir, 'safe.csv');
    fs.writeFileSync(
      safeCsv,
      [
        'AssetTag,Description,Category,MacrsClass,PlacedInServiceDate,Cost,BusinessUsePct,VehicleType,ElectedSec179,ElectOutBonus,BookUsefulLifeYears,BookSalvageValue',
        'FA-1,Q1 Machine,Machinery,7_YR,2026-02-01,70000,100,NONE,0,true,7,0',
        'FA-2,Q4 Machine,Machinery,7_YR,2026-11-01,30000,100,NONE,0,true,7,0',
      ].join('\n'),
      'utf8',
    );
    const out = execFileSync(
      process.execPath,
      [CLI_PATH, 'calculate', safeCsv, '--fail-on-mid-quarter', '--format', 'json'],
      { encoding: 'utf8' },
    );
    const data = JSON.parse(out);
    assert.equal(data.midQuarterTest.isTriggered, false);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('21. CLI `mid-quarter` outputs quarterly basis breakdown and exact minimum Q4 §179 planning action', () => {
    const mdOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'mid-quarter', SAMPLE_CSV],
      { encoding: 'utf8' },
    );
    assert.ok(mdOut.includes('TRIGGERED (>40.00% in Q4)'));
    assert.ok(mdOut.includes('50.14%'));
    assert.ok(mdOut.includes('$62,334'));

    const jsonOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'mid-quarter', SAMPLE_CSV, '--format', 'json'],
      { encoding: 'utf8' },
    );
    const mq = JSON.parse(jsonOut);
    assert.equal(mq.q1Basis, 106000);
    assert.equal(mq.q2Basis, 78000);
    assert.equal(mq.q3Basis, 0);
    assert.equal(mq.q4Basis, 185000);
    assert.equal(mq.neededQ4Sec179, 62334);
    assert.equal(mq.excludedRealPropertyBasis, 950000);
  });

  it('22. CLI `je` generates balanced QBO, Xero, and NetSuite CSVs + markdown & json with DR === CR to $0.00', () => {
    const qboOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'je', SAMPLE_CSV, '--erp', 'qbo'],
      { encoding: 'utf8' },
    );
    assert.ok(qboOut.includes('FA-2026-DEPR'));
    assert.ok(qboOut.includes('FA-2026-DTL'));
    assert.ok(qboOut.includes('FA-2026-DISP-01'));

    const xeroOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'je', SAMPLE_CSV, '--erp', 'xero'],
      { encoding: 'utf8' },
    );
    assert.ok(xeroOut.includes('Tax Exempt (0%)'));

    const nsJsonOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'je', SAMPLE_CSV, '--erp', 'netsuite', '--format', 'json'],
      { encoding: 'utf8' },
    );
    const nsData = JSON.parse(nsJsonOut);
    assert.equal(nsData.erp, 'NETSUITE');
    assert.equal(nsData.isBalanced, true);
    assert.equal(nsData.variance, 0);
    assert.equal(nsData.totalDebits, nsData.totalCredits);

    const mdOut = execFileSync(
      process.execPath,
      [CLI_PATH, 'je', SAMPLE_CSV, '--erp', 'netsuite', '--format', 'markdown'],
      { encoding: 'utf8' },
    );
    assert.ok(mdOut.includes('BALANCED'));
  });
});
