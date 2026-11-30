// Output formatters (Markdown, CSV, and ERP-ready QBO / Xero / NetSuite Journal CSV)
// with exact parity to FixedAssetSheet (https://depreciation.hanzilla.co).

import { csvCell } from './csv.mjs';
import {
  buildErpJournalCsv,
  formatCurrency,
  formatCurrencyWhole,
  MACRS_CLASS_META,
  normalizeErpFormat,
} from './engine.mjs';

function pct(n) {
  return `${Number(n || 0).toFixed(2)}%`;
}

export function formatCalculateMarkdown(result) {
  const { settings, combinedTaxRatePct, midQuarterTest, computedAssets, form4562, totals, journalBundle } = result;
  const lines = [];

  lines.push(`# IRS Form 4562 & MACRS Fixed Asset Depreciation Report (${settings.taxYear})`);
  lines.push('');
  lines.push(
    `- **Entity:** ${settings.entityName} | **Tax Year:** ${settings.taxYear} | **Assets Evaluated:** ${computedAssets.length}`,
  );
  lines.push(
    `- **40% Mid-Quarter Test (Reg. §1.168(d)-1):** **${midQuarterTest.isTriggered ? 'TRIGGERED' : 'PASSED'}** (Q4 Ratio: **${pct(midQuarterTest.q4Percentage)}**) | **Convention Applied:** \`${midQuarterTest.conventionApplied}\``,
  );
  lines.push(
    `- **Bonus Regime:** \`${settings.bonusRegime}\` | **Effective Tax Rate (ASC 740):** ${combinedTaxRatePct.toFixed(1)}% (Fed ${settings.federalTaxRatePct}% + State ${settings.stateTaxRatePct}%)`,
  );
  lines.push(
    `- **Form 4562 Line 22 Total Tax Depr:** **${formatCurrency(form4562.part4Line22TotalDepreciation)}**${form4562.part6Line42Amortization > 0 ? ` (+ ${formatCurrency(form4562.part6Line42Amortization)} Part VI §197 Amort)` : ''} | **GAAP Book Depr:** **${formatCurrency(totals.totalCurrentYearBookDepr)}**`,
  );
  lines.push(
    `- **Schedule M-1 Depr Diff (Tax − Book):** **${formatCurrency(totals.totalScheduleM1Diff)}** | **Ending ASC 740 DTL:** **${formatCurrency(totals.totalEndingDtl)}** (FY DTE: ${formatCurrency(totals.totalDeferredTaxExpense)})`,
  );
  lines.push(
    `- **ERP Journal Entries:** ${journalBundle.lines.length} lines | DR ${formatCurrency(journalBundle.totalDebits)} = CR ${formatCurrency(journalBundle.totalCredits)} (**${journalBundle.isBalanced ? 'BALANCED · $0.00 variance' : `UNBALANCED · ${formatCurrency(journalBundle.variance)}`}**)`,
  );
  lines.push('');

  // Form 4562 Parts I-V (+ VI)
  lines.push('## IRS Form 4562 Summary (Parts I–V)');
  lines.push('');
  lines.push('| Form 4562 Section / Line | Description | Amount |');
  lines.push('| --- | --- | ---: |');
  lines.push(`| Part I · Line 1 | Maximum Section 179 dollar limitation (${settings.taxYear}) | ${formatCurrency(form4562.part1Line1MaxLimit)} |`);
  lines.push(`| Part I · Line 2 | Total cost of Section 179 property placed in service | ${formatCurrency(form4562.part1Line2TotalSec179PropertyCost)} |`);
  lines.push(`| Part I · Line 3 | Threshold cost of Section 179 property before reduction | ${formatCurrency(form4562.part1Line3ThresholdCost)} |`);
  lines.push(`| Part I · Line 4 | Reduction in limitation (Line 2 − Line 3, min $0) | ${formatCurrency(form4562.part1Line4ReductionInLimitation)} |`);
  lines.push(`| Part I · Line 5 | Dollar limitation for tax year (Line 1 − Line 4) | ${formatCurrency(form4562.part1Line5DollarLimitation)} |`);
  lines.push(`| Part I · Line 8 | Total elected cost of Section 179 property | ${formatCurrency(form4562.part1Line8TotalElectedCost)} |`);
  lines.push(`| Part I · Line 9 | Tentative deduction (lesser of Line 5 or Line 8) | ${formatCurrency(form4562.part1Line9TentativeDeduction)} |`);
  lines.push(`| Part I · Line 11 | Business income limitation | ${formatCurrency(form4562.part1Line11BusinessIncomeLimit)} |`);
  lines.push(`| **Part I · Line 12** | **Section 179 expense deduction** | **${formatCurrency(form4562.part1Line12Sec179Deduction)}** |`);
  lines.push(`| Part I · Line 13 | Carryover of disallowed deduction to ${settings.taxYear + 1} | ${formatCurrency(form4562.part1Line13CarryforwardToNextYear)} |`);
  lines.push(`| **Part II · Line 14** | **Special depreciation allowance (Bonus — non-listed)** | **${formatCurrency(form4562.part2Line14BonusAllowance)}** |`);
  lines.push(`| Part III · Line 17 | MACRS deductions for assets placed in service in prior years | ${formatCurrency(form4562.part3Line17PriorYearMacrs)} |`);

  for (const bucket of form4562.part3CurrentYearByClass) {
    lines.push(
      `| Part III · Line 19 (${bucket.macrsClass}) | ${bucket.label} [${bucket.convention} · ${bucket.method} · Basis ${formatCurrency(bucket.basisForDepreciation)}] | ${formatCurrency(bucket.depreciationDeduction)} |`,
    );
  }

  lines.push(
    `| Part IV · Line 21 | Listed property total (Part V, ${form4562.part5ListedAssetsCount} asset${form4562.part5ListedAssetsCount === 1 ? '' : 's'}) | ${formatCurrency(form4562.part4Line21ListedPropertyTotal)} |`,
  );
  lines.push(
    `| **Part IV · Line 22** | **Total Form 4562 Depreciation Deduction** | **${formatCurrency(form4562.part4Line22TotalDepreciation)}** |`,
  );
  if (form4562.part6Line42Amortization > 0) {
    lines.push(
      `| **Part VI · Line 42** | **Amortization of IRC §197 Intangibles (180-Mo SL)** | **${formatCurrency(form4562.part6Line42Amortization)}** |`,
    );
  }
  lines.push('');

  // Part V Listed Property detail if any
  const listedAssets = computedAssets.filter((a) => a.isListedProperty);
  if (listedAssets.length > 0) {
    lines.push(`## Form 4562 Part V — Listed Property & Vehicles (${listedAssets.length})`);
    lines.push('');
    lines.push('| Asset Tag | Description | Vehicle Type | Bus. Use | §179 | Bonus | Regular MACRS | Total Tax Depr | §280F Cap / Note |');
    lines.push('| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |');
    for (const a of listedAssets) {
      const capNote = a.listedPropertyUnder50Pct
        ? '≤50% ADS SL'
        : a.luxuryAutoCapApplied
          ? `Capped at ${formatCurrency(a.luxuryAutoCapAmount)}`
          : a.input.vehicleType === 'HEAVY_SUV'
            ? `SUV §179 Cap ${formatCurrencyWhole(settings.heavySuvSec179Cap)}`
            : 'Exempt (>6k GVWR)';
      lines.push(
        `| \`${a.input.assetTag}\` | ${a.input.description} | \`${a.input.vehicleType}\` | ${a.input.businessUsePct}% | ${formatCurrency(a.sec179AllowedInYear)} | ${formatCurrency(a.bonusDepreciation)} | ${formatCurrency(a.regularMacrsOrAmort)} | **${formatCurrency(a.currentYearTaxDepr)}** | ${capNote} |`,
      );
    }
    lines.push('');
  }

  // Asset-by-Asset Schedule
  lines.push('## Asset Register — Tax MACRS, GAAP Book & ASC 740 DTL');
  lines.push('');
  lines.push(
    '| Tag | Class | PIS Date | Cost | Conv | §179 | Bonus | Reg MACRS | Total Tax Depr | Book Depr | End Tax NBV | End Book NBV | End DTL |',
  );
  lines.push('| --- | --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const a of computedAssets) {
    lines.push(
      `| \`${a.input.assetTag}\` | \`${a.input.macrsClass}\` | ${a.input.placedInServiceDate} | ${formatCurrency(a.input.cost)} | ${a.conventionUsed} | ${formatCurrency(a.sec179AllowedInYear)} | ${formatCurrency(a.bonusDepreciation)} | ${formatCurrency(a.regularMacrsOrAmort)} | **${formatCurrency(a.currentYearTaxDepr)}** | ${formatCurrency(a.currentYearBookDepr)} | ${formatCurrency(a.endingTaxNbv)} | ${formatCurrency(a.endingBookNbv)} | ${formatCurrency(a.endingDtl)} |`,
    );
  }
  lines.push(
    `| **TOTAL** | — | — | **${formatCurrency(totals.totalHistoricalCost)}** | — | **${formatCurrency(totals.totalSec179Allowed)}** | **${formatCurrency(totals.totalBonusDepreciation)}** | **${formatCurrency(totals.totalRegularMacrsAndAmort)}** | **${formatCurrency(totals.totalCurrentYearTaxDepr)}** | **${formatCurrency(totals.totalCurrentYearBookDepr)}** | **${formatCurrency(totals.totalEndingTaxNbv)}** | **${formatCurrency(totals.totalEndingBookNbv)}** | **${formatCurrency(totals.totalEndingDtl)}** |`,
  );
  lines.push('');

  // Disposals & Recapture
  const disposed = computedAssets.filter((a) => a.isDisposedInTaxYear);
  if (disposed.length > 0) {
    lines.push(`## Disposals & IRC §1245 / §1250 / §1231 Recapture (Form 4797 · ${disposed.length})`);
    lines.push('');
    lines.push(
      '| Tag | Disposal Date | Proceeds | Tax Adj Basis | Total Tax Gain/(Loss) | §1245 Ordinary | §1250 (25%) | §1231 Capital/Loss | GAAP Book Gain/(Loss) |',
    );
    lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
    for (const a of disposed) {
      lines.push(
        `| \`${a.input.assetTag}\` | ${a.input.disposalDate} | ${formatCurrency(a.disposalProceeds)} | ${formatCurrency(a.taxAdjustedBasisAtDisposal)} | ${formatCurrency(a.totalTaxGainLoss)} | **${formatCurrency(a.sec1245OrdinaryRecapture)}** | ${formatCurrency(a.sec1250Unrecaptured25Gain)} | ${formatCurrency(a.sec1231CapitalGainLoss)} | ${formatCurrency(a.bookGainLossOnDisposal)} |`,
      );
    }
    lines.push('');
  }

  // Mid-Quarter Tip & Asset Alerts
  lines.push('## Mid-Quarter Convention & Compliance Notes');
  lines.push('');
  lines.push(`- **40% Mid-Quarter Test:** ${midQuarterTest.planningTip}`);
  const allAlerts = computedAssets.flatMap((a) =>
    a.alerts.map((msg) => `- \`${a.input.assetTag}\`: ${msg}`),
  );
  if (allAlerts.length > 0) {
    lines.push(...allAlerts);
  }

  return lines.join('\n');
}

export function formatCalculateCsv(result) {
  const header = [
    'AssetTag',
    'Description',
    'Category',
    'MacrsClass',
    'PlacedInServiceDate',
    'Cost',
    'TaxBasis',
    'Convention',
    'MacrsTable',
    'RecoveryYear',
    'MacrsRatePct',
    'Sec179Allowed',
    'Sec179Carryforward',
    'BonusDepreciation',
    'RegularMacrsOrAmort',
    'CurrentYearTaxDepr',
    'EndingTaxAccumDepr',
    'EndingTaxNbv',
    'CurrentYearBookDepr',
    'EndingBookAccumDepr',
    'EndingBookNbv',
    'ScheduleM1Diff',
    'EndingTempDiff',
    'BeginningDtl',
    'EndingDtl',
    'DeferredTaxExpense',
    'DisposalDate',
    'DisposalProceeds',
    'TaxAdjustedBasisAtDisposal',
    'TotalTaxGainLoss',
    'Sec1245OrdinaryRecapture',
    'Sec1250Unrecaptured25Gain',
    'Sec1231CapitalGainLoss',
    'BookGainLossOnDisposal',
  ];

  const rows = result.computedAssets.map((a) => [
    a.input.assetTag,
    a.input.description,
    a.input.category,
    a.input.macrsClass,
    a.input.placedInServiceDate,
    a.input.cost.toFixed(2),
    a.taxBasis.toFixed(2),
    a.conventionUsed,
    a.macrsTableLabel,
    a.recoveryYearInTaxYear,
    a.macrsTableRatePct,
    a.sec179AllowedInYear.toFixed(2),
    a.sec179CarryforwardFromAsset.toFixed(2),
    a.bonusDepreciation.toFixed(2),
    a.regularMacrsOrAmort.toFixed(2),
    a.currentYearTaxDepr.toFixed(2),
    a.endingTaxAccumDepr.toFixed(2),
    a.endingTaxNbv.toFixed(2),
    a.currentYearBookDepr.toFixed(2),
    a.endingBookAccumDepr.toFixed(2),
    a.endingBookNbv.toFixed(2),
    a.scheduleM1Diff.toFixed(2),
    a.endingTempDiff.toFixed(2),
    a.beginningDtl.toFixed(2),
    a.endingDtl.toFixed(2),
    a.currentYearDeferredTaxExpense.toFixed(2),
    a.input.disposalDate || '',
    a.disposalProceeds.toFixed(2),
    a.taxAdjustedBasisAtDisposal.toFixed(2),
    a.totalTaxGainLoss.toFixed(2),
    a.sec1245OrdinaryRecapture.toFixed(2),
    a.sec1250Unrecaptured25Gain.toFixed(2),
    a.sec1231CapitalGainLoss.toFixed(2),
    a.bookGainLossOnDisposal.toFixed(2),
  ]);

  return `${[header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')}\n`;
}

export function formatMidQuarterMarkdown(result) {
  const { settings, midQuarterTest: mq } = result;
  const total = mq.totalEligiblePersonalPropertyBasis;
  const share = (basis) => (total > 0 ? pct((basis / total) * 100) : '0.00%');
  const lines = [];

  lines.push(`# Reg. §1.168(d)-1 — 40% Mid-Quarter Convention Test (${settings.taxYear})`);
  lines.push('');
  lines.push(`- **Entity:** ${settings.entityName} | **Tax Year:** ${settings.taxYear}`);
  lines.push(
    `- **Test Result:** **${mq.isTriggered ? 'TRIGGERED (>40.00% in Q4)' : 'PASSED (≤40.00% in Q4)'}** | **Q4 Ratio:** **${pct(mq.q4Percentage)}** | **Convention Applied:** \`${mq.conventionApplied}\``,
  );
  lines.push(
    `- **Minimum Q4 Section 179 Action to Restore Half-Year:** **${formatCurrencyWhole(mq.neededQ4Sec179)}**`,
  );
  lines.push('');

  lines.push('## Quarterly Eligible Personal Property Basis (Net of §179)');
  lines.push('');
  lines.push('| Quarter | Eligible Personal Property Basis | Share of Annual Basis | IRS Pub. 946 Table (if MQ) |');
  lines.push('| --- | ---: | ---: | --- |');
  lines.push(`| Q1 (Jan–Mar) | ${formatCurrency(mq.q1Basis)} | ${share(mq.q1Basis)} | Table A-2 (MQ Q1) |`);
  lines.push(`| Q2 (Apr–Jun) | ${formatCurrency(mq.q2Basis)} | ${share(mq.q2Basis)} | Table A-3 (MQ Q2) |`);
  lines.push(`| Q3 (Jul–Sep) | ${formatCurrency(mq.q3Basis)} | ${share(mq.q3Basis)} | Table A-4 (MQ Q3) |`);
  lines.push(`| **Q4 (Oct–Dec)** | **${formatCurrency(mq.q4Basis)}** | **${pct(mq.q4Percentage)}** | **Table A-5 (MQ Q4)** |`);
  lines.push(`| **Total Eligible Basis** | **${formatCurrency(total)}** | **100.00%** | ${mq.conventionApplied === 'MQ' ? 'Mid-Quarter Active' : 'Table A-1 (HY)'} |`);
  lines.push('');

  lines.push('## Statutory Exclusions from 40% Test (Reg. §1.168(d)-1(b)(4))');
  lines.push('');
  lines.push('| Exclusion Category | Excluded Basis | Authority |');
  lines.push('| --- | ---: | --- |');
  lines.push(`| Real Property (27.5-Yr / 39-Yr Mid-Month) | ${formatCurrency(mq.excludedRealPropertyBasis)} | IRC §168(d)(3)(B)(i) |`);
  lines.push(`| Section 179 Expensed Basis | ${formatCurrency(mq.excludedSec179Basis)} | Reg. §1.168(d)-1(b)(4)(i) |`);
  lines.push(`| Same-Year Placed & Disposed Assets | ${formatCurrency(mq.excludedSameYearDisposalBasis)} | Reg. §1.168(d)-1(b)(3)(ii) |`);
  lines.push(`| Section 197 Intangibles (180-Mo SL) | ${formatCurrency(mq.excludedSec197Basis)} | IRC §197 (Non-MACRS) |`);
  lines.push('');

  if (mq.q4PersonalPropertyAssets.length > 0) {
    lines.push('## Q4 Personal Property Candidates for Section 179 Planning');
    lines.push('');
    lines.push('| Asset Tag | Description | Class | PIS Date | Tax Basis | Elected §179 | Remaining MQ Basis |');
    lines.push('| --- | --- | --- | --- | ---: | ---: | ---: |');
    for (const a of mq.q4PersonalPropertyAssets) {
      lines.push(
        `| \`${a.assetTag}\` | ${a.description} | \`${a.macrsClass}\` (${MACRS_CLASS_META[a.macrsClass].shortLabel}) | ${a.placedInServiceDate} | ${formatCurrency(a.taxBasis)} | ${formatCurrency(a.sec179Elected)} | ${formatCurrency(a.mqEligibleBasis)} |`,
      );
    }
    lines.push('');
  }

  lines.push('## Planning Recommendation');
  lines.push('');
  lines.push(`> ${mq.planningTip}`);
  if (mq.isTriggered) {
    const newQ4 = Math.max(0, mq.q4Basis - mq.neededQ4Sec179);
    const newTotal = Math.max(0, total - mq.neededQ4Sec179);
    const newRatio = newTotal > 0 ? (newQ4 / newTotal) * 100 : 0;
    lines.push('');
    lines.push(
      `- **Formula Verification:** \`(Q4 ${formatCurrencyWhole(mq.q4Basis)} − §179 ${formatCurrencyWhole(mq.neededQ4Sec179)}) / (Total ${formatCurrencyWhole(total)} − §179 ${formatCurrencyWhole(mq.neededQ4Sec179)}) = ${formatCurrencyWhole(newQ4)} / ${formatCurrencyWhole(newTotal)} = ${newRatio.toFixed(2)}% ≤ 40.00%\``,
    );
  }

  return lines.join('\n');
}

export function formatMidQuarterCsv(result) {
  const mq = result.midQuarterTest;
  const header = ['Metric', 'AmountOrValue', 'Note'];
  const rows = [
    ['TaxYear', mq.taxYear, 'Calendar / fiscal tax year'],
    ['Q1EligibleBasis', mq.q1Basis.toFixed(2), 'Personal property placed in service Jan-Mar (net of §179)'],
    ['Q2EligibleBasis', mq.q2Basis.toFixed(2), 'Personal property placed in service Apr-Jun (net of §179)'],
    ['Q3EligibleBasis', mq.q3Basis.toFixed(2), 'Personal property placed in service Jul-Sep (net of §179)'],
    ['Q4EligibleBasis', mq.q4Basis.toFixed(2), 'Personal property placed in service Oct-Dec (net of §179)'],
    ['TotalEligiblePersonalPropertyBasis', mq.totalEligiblePersonalPropertyBasis.toFixed(2), 'Denominator for Reg. §1.168(d)-1 40% test'],
    ['Q4Percentage', mq.q4Percentage.toFixed(2), 'Mid-Quarter triggers strictly above 40.00%'],
    ['IsTriggered', mq.isTriggered ? 'true' : 'false', 'True when Q4Percentage > 40.00%'],
    ['ConventionApplied', mq.conventionApplied, 'HY (Half-Year Table A-1) or MQ (Mid-Quarter Tables A-2..A-5)'],
    ['MinimumQ4Sec179ToRestoreHY', mq.neededQ4Sec179.toFixed(2), 'Minimum Q4 §179 election to bring Q4 ratio <= 40.00%'],
    ['ExcludedRealPropertyBasis', mq.excludedRealPropertyBasis.toFixed(2), '27.5-Yr and 39-Yr real property excluded'],
    ['ExcludedSec179Basis', mq.excludedSec179Basis.toFixed(2), 'IRC §179 expensed basis excluded per Reg. §1.168(d)-1(b)(4)'],
    ['ExcludedSameYearDisposalBasis', mq.excludedSameYearDisposalBasis.toFixed(2), 'Assets placed & disposed in same tax year excluded'],
    ['ExcludedSec197Basis', mq.excludedSec197Basis.toFixed(2), '§197 intangibles excluded'],
  ];
  return `${[header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')}\n`;
}

export function formatJournalEntriesCsv(result, erp = 'qbo') {
  return buildErpJournalCsv(result.journalBundle, normalizeErpFormat(erp), result.settings.entityName);
}

export function formatJournalEntriesMarkdown(result, erp = 'qbo') {
  const erpCode = normalizeErpFormat(erp);
  const { journalBundle, settings } = result;
  const lines = [];

  lines.push(`# Balanced Year-End Fixed Asset & ASC 740 ERP Journal Entries (${erpCode})`);
  lines.push('');
  lines.push(
    `- **Entity:** ${settings.entityName} | **As-Of Date:** \`${journalBundle.asOfDate}\` | **ERP Schema:** \`${erpCode}\``,
  );
  lines.push(
    `- **Total Debits:** **${formatCurrency(journalBundle.totalDebits)}** | **Total Credits:** **${formatCurrency(journalBundle.totalCredits)}** | **Variance:** **${formatCurrency(journalBundle.variance)}** (**${journalBundle.isBalanced ? 'BALANCED' : 'UNBALANCED'}**)`,
  );
  lines.push('');
  lines.push('| JE # | Date | Category | Account | Debit | Credit | Memo |');
  lines.push('| --- | --- | --- | --- | ---: | ---: | --- |');
  for (const l of journalBundle.lines) {
    lines.push(
      `| \`${l.jeNumber}\` | ${l.date} | \`${l.category}\` | ${l.accountNumber} ${l.accountName} | ${l.debit > 0 ? formatCurrency(l.debit) : ''} | ${l.credit > 0 ? formatCurrency(l.credit) : ''} | ${l.memo} |`,
    );
  }
  lines.push(
    `| **TOTAL** | — | — | **${journalBundle.lines.length} Lines** | **${formatCurrency(journalBundle.totalDebits)}** | **${formatCurrency(journalBundle.totalCredits)}** | Variance: ${formatCurrency(journalBundle.variance)} |`,
  );

  return lines.join('\n');
}
