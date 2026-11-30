#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_2026_SETTINGS,
  computeFixedAssetPortfolio,
  formatCalculateCsv,
  formatCalculateMarkdown,
  formatJournalEntriesCsv,
  formatJournalEntriesMarkdown,
  formatMidQuarterCsv,
  formatMidQuarterMarkdown,
  normalizeBonusRegime,
  normalizeConvention,
  normalizeErpFormat,
  normalizeMacrsClass,
  parseAssetsCsv,
  round2,
} from '../src/index.mjs';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`form4562-macrs v${VERSION}
Zero-dependency, 100% offline Node.js CLI for 2026 IRS Form 4562 (Parts I–VI),
IRS Pub. 946 MACRS Tables A-1 through A-7a, automatic 40% Mid-Quarter Convention test,
Section 179 ($2.56M / $4.09M) & 100% Bonus Depreciation, §280F luxury auto caps,
Book-vs-Tax ASC 740 DTL, §1245/§1250 disposal recapture, and balanced ERP JEs.

USAGE:
  form4562-macrs <command> <assets.csv> [options]

COMMANDS:
  calculate <assets.csv>       Full 2026 Form 4562 (Parts I–V + VI), automatic 40% Mid-Quarter
                               test, Section 179 + 100% Bonus + MACRS, Book-vs-Tax ASC 740 DTL,
                               and §1245/§1250 disposal recapture
  mid-quarter <assets.csv>     Dedicated Reg. §1.168(d)-1 40% Q4 Mid-Quarter Convention test with
                               quarterly basis breakdown and exact minimum Q4 Section 179 action
                               required to stay ≤40.00% and restore Half-Year convention
  je <assets.csv>              Balanced year-end GAAP Depreciation, Disposal Gain/Loss & ASC 740
                               Deferred Tax Liability ERP journal entries (DR === CR to $0.00)
                               in QBO, Xero, or NetSuite CSV format (plus markdown and json)

CALCULATE OPTIONS:
  --format <markdown|json|csv> Output format (default: "markdown")
  --tax-rate <rate>            Combined federal+state effective tax rate for ASC 740 DTL;
                               accepts decimal (0.27) or percentage (27) (default: 0.27)
  --fail-on-mid-quarter        Exit with code 2 if the 40% Mid-Quarter Convention test triggers

MID-QUARTER OPTIONS:
  --format <markdown|json|csv> Output format (default: "markdown")
  --fail-on-mid-quarter        Exit with code 2 if the 40% Mid-Quarter Convention test triggers

JE OPTIONS:
  --erp <qbo|xero|netsuite>    Target ERP CSV import schema (default: "qbo")
  --format <csv|markdown|json> Output format (default: "csv")
  --tax-rate <rate>            Combined effective tax rate for ASC 740 DTL (default: 0.27)

SHARED TAX OPTIONS:
  --tax-year <YYYY>            Tax year to compute (default: 2026)
  --bonus-regime <regime>      PL_119_21_100 (100%), TCJA_60, TCJA_40, TCJA_20, ELECT_OUT_0
                               (default: "PL_119_21_100")
  --taxable-income <dollars>   Business taxable income for Form 4562 Part I Line 11
                               (default: 1500000)
  --elect-out-bonus <classes>  Comma-separated MACRS classes electing out of Bonus (§168(k)(7)),
                               e.g. "5_YR,7_YR"
  --convention <auto|hy|mq>    Override convention detection (default: "auto")
  --entity <name>              Legal entity / subsidiary name
                               (default: "Apex Industrial Manufacturing LLC")
  -o, --output <path>          Write output to file instead of stdout
  -h, --help                   Show help
  -v, --version                Show version

EXAMPLES:
  form4562-macrs calculate samples/assets-2026.csv
  form4562-macrs calculate samples/assets-2026.csv --tax-rate 0.27 --format json
  form4562-macrs calculate samples/assets-2026.csv --fail-on-mid-quarter
  form4562-macrs mid-quarter samples/assets-2026.csv
  form4562-macrs mid-quarter samples/assets-2026.csv --format json --fail-on-mid-quarter
  form4562-macrs je samples/assets-2026.csv --erp qbo -o out/qbo_fixed_asset_je.csv
  form4562-macrs je samples/assets-2026.csv --erp xero
  form4562-macrs je samples/assets-2026.csv --erp netsuite --format markdown`);
}

function parseFlags(argv) {
  const flags = {};
  const positionals = [];
  const booleanKeys = new Set(['help', 'version', 'fail-on-mid-quarter']);

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '-h' || token === '--help') {
      flags.help = true;
    } else if (token === '-v' || token === '--version') {
      flags.version = true;
    } else if (token === '-o' || token === '--output') {
      flags.output = argv[++i];
    } else if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx !== -1) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (booleanKeys.has(key)) {
          if (
            next !== undefined &&
            ['true', 'false', '1', '0', 'yes', 'no'].includes(next.toLowerCase())
          ) {
            flags[key] = ['true', '1', 'yes'].includes(next.toLowerCase());
            i += 1;
          } else {
            flags[key] = true;
          }
        } else if (next === undefined || next.startsWith('-')) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i += 1;
        }
      }
    } else {
      positionals.push(token);
    }
  }
  return { flags, positionals };
}

function parseNumberOption(raw, flagName, defaultVal, min = 0) {
  if (raw === undefined) return defaultVal;
  const cleaned = String(raw).replace(/[$,\s%]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < min) {
    throw new RangeError(`Invalid --${flagName} "${raw}". Expected a number >= ${min}.`);
  }
  return n;
}

function parseTaxRateFlags(rawTaxRate) {
  if (rawTaxRate === undefined) {
    return {
      federalTaxRatePct: DEFAULT_2026_SETTINGS.federalTaxRatePct,
      stateTaxRatePct: DEFAULT_2026_SETTINGS.stateTaxRatePct,
    };
  }
  const str = String(rawTaxRate).trim();
  const hasPctSign = str.endsWith('%');
  const cleaned = str.replace(/[%\s]/g, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    throw new RangeError(
      `Invalid --tax-rate "${rawTaxRate}". Expected a decimal (e.g. 0.27) or percentage (e.g. 27).`,
    );
  }
  // Decimal (e.g. 0.27) => 27.0%; percentage (e.g. 27 or 27%) => 27.0%
  const combinedPct = !hasPctSign && n > 0 && n <= 1 ? round2(n * 100) : round2(n);
  return {
    federalTaxRatePct: combinedPct,
    stateTaxRatePct: 0,
  };
}

function readFileUtf8(filePath, label) {
  if (!filePath || typeof filePath !== 'string') {
    throw new Error(`Missing required ${label} file path.`);
  }
  const resolved = path.resolve(filePath);
  return fs.readFileSync(resolved, 'utf8');
}

function writeOut(content, outputPath) {
  if (outputPath) {
    const resolved = path.resolve(outputPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, content, 'utf8');
  } else {
    process.stdout.write(content);
  }
}

function loadPortfolio(csvPath, flags) {
  const parsed = parseAssetsCsv(readFileUtf8(csvPath, 'fixed assets CSV'));
  if (parsed.assets.length === 0) {
    throw new Error(`No valid fixed asset rows found in "${csvPath}".`);
  }

  const taxYear = Math.round(
    parseNumberOption(flags['tax-year'], 'tax-year', DEFAULT_2026_SETTINGS.taxYear, 1987),
  );
  const businessTaxableIncome = parseNumberOption(
    flags['taxable-income'],
    'taxable-income',
    DEFAULT_2026_SETTINGS.businessTaxableIncome,
    0,
  );
  const bonusRegime = normalizeBonusRegime(
    flags['bonus-regime'] || DEFAULT_2026_SETTINGS.bonusRegime,
  );
  const forceConvention = normalizeConvention(
    flags.convention || DEFAULT_2026_SETTINGS.forceConvention,
  );
  const electOutBonusClasses = flags['elect-out-bonus']
    ? String(flags['elect-out-bonus'])
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .map(normalizeMacrsClass)
    : [];

  const { federalTaxRatePct, stateTaxRatePct } = parseTaxRateFlags(flags['tax-rate']);

  return computeFixedAssetPortfolio(parsed.assets, {
    entityName: String(flags.entity || DEFAULT_2026_SETTINGS.entityName),
    taxYear,
    businessTaxableIncome,
    bonusRegime,
    electOutBonusClasses,
    forceConvention,
    federalTaxRatePct,
    stateTaxRatePct,
  });
}

export function runCli(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv[0] === '-h' || argv[0] === '--help' || argv[0] === 'help') {
    printHelp();
    return 0;
  }
  if (argv[0] === '-v' || argv[0] === '--version') {
    console.log(VERSION);
    return 0;
  }

  const command = argv[0].toLowerCase();
  const { flags, positionals } = parseFlags(argv.slice(1));
  if (flags.help) {
    printHelp();
    return 0;
  }

  try {
    if (command === 'calculate' || command === 'calc') {
      const csvPath = positionals[0] || flags.assets || flags.input;
      if (!csvPath) {
        throw new Error(
          'Provide a fixed assets CSV path. Usage: form4562-macrs calculate <assets.csv>',
        );
      }

      const format = String(flags.format || 'markdown').toLowerCase();
      if (!['markdown', 'json', 'csv'].includes(format)) {
        throw new RangeError(
          `Invalid --format "${format}". Expected "markdown", "json", or "csv".`,
        );
      }

      const result = loadPortfolio(csvPath, flags);

      let output;
      if (format === 'json') {
        output = `${JSON.stringify(result, null, 2)}\n`;
      } else if (format === 'csv') {
        output = formatCalculateCsv(result);
      } else {
        output = `${formatCalculateMarkdown(result)}\n`;
      }

      writeOut(output, flags.output);

      if (flags['fail-on-mid-quarter'] && result.midQuarterTest.isTriggered) {
        return 2;
      }
      return 0;
    }

    if (command === 'mid-quarter' || command === 'mq') {
      const csvPath = positionals[0] || flags.assets || flags.input;
      if (!csvPath) {
        throw new Error(
          'Provide a fixed assets CSV path. Usage: form4562-macrs mid-quarter <assets.csv>',
        );
      }

      const format = String(flags.format || 'markdown').toLowerCase();
      if (!['markdown', 'json', 'csv'].includes(format)) {
        throw new RangeError(
          `Invalid --format "${format}". Expected "markdown", "json", or "csv".`,
        );
      }

      const result = loadPortfolio(csvPath, flags);

      let output;
      if (format === 'json') {
        output = `${JSON.stringify(
          {
            entityName: result.settings.entityName,
            ...result.midQuarterTest,
          },
          null,
          2,
        )}\n`;
      } else if (format === 'csv') {
        output = formatMidQuarterCsv(result);
      } else {
        output = `${formatMidQuarterMarkdown(result)}\n`;
      }

      writeOut(output, flags.output);

      if (flags['fail-on-mid-quarter'] && result.midQuarterTest.isTriggered) {
        return 2;
      }
      return 0;
    }

    if (command === 'je') {
      const csvPath = positionals[0] || flags.assets || flags.input;
      if (!csvPath) {
        throw new Error(
          'Provide a fixed assets CSV path. Usage: form4562-macrs je <assets.csv> --erp qbo|xero|netsuite',
        );
      }

      const erp = normalizeErpFormat(flags.erp || 'qbo');
      const format = String(flags.format || 'csv').toLowerCase();
      if (!['csv', 'markdown', 'json'].includes(format)) {
        throw new RangeError(
          `Invalid --format "${format}". Expected "csv", "markdown", or "json".`,
        );
      }

      const result = loadPortfolio(csvPath, flags);

      let output;
      if (format === 'json') {
        output = `${JSON.stringify(
          {
            erp,
            entityName: result.settings.entityName,
            taxYear: result.settings.taxYear,
            combinedTaxRatePct: result.combinedTaxRatePct,
            ...result.journalBundle,
          },
          null,
          2,
        )}\n`;
      } else if (format === 'markdown') {
        output = `${formatJournalEntriesMarkdown(result, erp)}\n`;
      } else {
        output = formatJournalEntriesCsv(result, erp);
      }

      writeOut(output, flags.output);
      return 0;
    }

    throw new Error(
      `Unknown command "${command}". Run "form4562-macrs --help" for usage.`,
    );
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirectRun) {
  process.exitCode = runCli();
}
