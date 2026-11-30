// Zero-dependency CSV/TSV parser for corporate fixed asset registers.
import {
  MACRS_CLASS_META,
  normalizeMacrsClass,
  normalizeVehicleType,
} from './engine.mjs';

export function parseDelimitedLine(line, delimiter = ',') {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function csvCell(value) {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function parseMoney(raw) {
  if (raw === undefined || raw === null) return 0;
  const cleaned = String(raw).replace(/[$,\s%]/g, '').trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseBool(raw, defaultVal = false) {
  if (raw === undefined || raw === null) return defaultVal;
  const s = String(raw).trim().toLowerCase();
  if (!s) return defaultVal;
  if (['true', '1', 'yes', 'y'].includes(s)) return true;
  if (['false', '0', 'no', 'n'].includes(s)) return false;
  return defaultVal;
}

function normalizeDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (mdy) {
    const yyyy = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
    const mm = mdy[1].padStart(2, '0');
    const dd = mdy[2].padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return s;
}

function detectDelimiter(firstLine) {
  const tabCount = firstLine.split('\t').length;
  const commaCount = firstLine.split(',').length;
  return tabCount > commaCount ? '\t' : ',';
}

function splitNonEmptyLines(text) {
  return String(text || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith('#'));
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function findColumn(headers, exactCandidates, partialCandidates = []) {
  for (const c of exactCandidates) {
    const idx = headers.findIndex((h) => h === c);
    if (idx !== -1) return idx;
  }
  for (const c of [...exactCandidates, ...partialCandidates]) {
    const idx = headers.findIndex((h) => h.includes(c));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parses a CSV or TSV corporate fixed asset register 100% offline.
 * Supports FixedAssetSheet export schema as well as common QuickBooks, Xero,
 * NetSuite, and Excel fixed asset register column headers.
 */
export function parseAssetsCsv(text) {
  const rawLines = splitNonEmptyLines(text);
  if (rawLines.length < 2) {
    return {
      assets: [],
      warnings: ['CSV file must include a header row and at least one fixed asset row.'],
    };
  }

  const delimiter = detectDelimiter(rawLines[0]);
  const headers = parseDelimitedLine(rawLines[0], delimiter).map(normalizeHeader);

  const idCol = findColumn(headers, ['id', 'asset_id']);
  const tagCol = findColumn(headers, ['asset_tag', 'assettag', 'tag', 'asset_no', 'asset_number', 'code']);
  const descCol = findColumn(headers, ['description', 'asset_name', 'name', 'asset', 'title']);
  const catCol = findColumn(headers, ['category', 'asset_category', 'class_name', 'group']);
  const macrsCol = findColumn(headers, ['macrs_class', 'macrsclass', 'macrs', 'recovery_class', 'tax_class', 'property_class']);
  const pisCol = findColumn(headers, ['placed_in_service_date', 'placedinservicedate', 'placed_in_service', 'in_service_date', 'pis_date', 'acquisition_date', 'purchase_date', 'date']);
  const costCol = findColumn(headers, ['cost', 'historical_cost', 'original_cost', 'basis', 'purchase_price', 'amount']);
  const bizUseCol = findColumn(headers, ['business_use_pct', 'businessusepct', 'business_use', 'biz_use_pct', 'business_pct']);
  const vehCol = findColumn(headers, ['vehicle_type', 'vehicletype', 'listed_property_type', 'vehicle']);
  const sec179Col = findColumn(headers, ['elected_sec179', 'electedsec179', 'sec179', 'section_179', 'sec_179']);
  const electOutCol = findColumn(headers, ['elect_out_bonus', 'electoutbonus', 'bonus_opt_out', 'opt_out_bonus']);
  const priorBonusCol = findColumn(headers, ['prior_tax_bonus_pct', 'priortaxbonuspct', 'prior_bonus_pct', 'prior_bonus']);
  const priorConvCol = findColumn(headers, ['prior_tax_convention', 'priortaxconvention', 'prior_convention']);
  const bookLifeCol = findColumn(headers, ['book_useful_life_years', 'bookusefullifeyears', 'book_life', 'useful_life', 'gaap_life']);
  const bookSalvageCol = findColumn(headers, ['book_salvage_value', 'booksalvagevalue', 'salvage_value', 'salvage']);
  const dispDateCol = findColumn(headers, ['disposal_date', 'disposaldate', 'sold_date', 'date_disposed', 'retirement_date']);
  const dispProceedsCol = findColumn(headers, ['disposal_proceeds', 'disposalproceeds', 'sale_proceeds', 'proceeds', 'sale_price']);
  const notesCol = findColumn(headers, ['notes', 'note', 'memo', 'comments']);

  const warnings = [];
  if (costCol === -1 || pisCol === -1) {
    warnings.push(
      'Required columns "Cost" and "PlacedInServiceDate" were not clearly matched — check CSV headers.',
    );
  }

  const assets = [];
  for (let i = 1; i < rawLines.length; i += 1) {
    const cols = parseDelimitedLine(rawLines[i], delimiter);
    const cost = costCol >= 0 ? parseMoney(cols[costCol]) : 0;
    const rawPis = pisCol >= 0 ? normalizeDate(cols[pisCol]) : '';
    const assetTag =
      (tagCol >= 0 && cols[tagCol]) ||
      (idCol >= 0 && cols[idCol]) ||
      `FA-${String(i).padStart(3, '0')}`;
    const description = (descCol >= 0 && cols[descCol]) || assetTag;

    if (!rawPis && cost <= 0) continue;

    const rawMacrs = macrsCol >= 0 && cols[macrsCol] ? cols[macrsCol] : '7_YR';
    const macrsClass = normalizeMacrsClass(rawMacrs);
    const meta = MACRS_CLASS_META[macrsClass];

    const rawVeh = vehCol >= 0 && cols[vehCol] ? cols[vehCol] : 'NONE';
    const vehicleType = normalizeVehicleType(rawVeh);

    const rawBizUse = bizUseCol >= 0 ? String(cols[bizUseCol] || '').trim() : '';
    const businessUsePct = rawBizUse === '' ? 100 : Math.min(100, Math.max(0, parseMoney(rawBizUse)));

    const rawPriorBonus = priorBonusCol >= 0 ? String(cols[priorBonusCol] || '').trim() : '';
    const priorTaxBonusPct = rawPriorBonus === '' ? undefined : parseMoney(rawPriorBonus);

    const rawPriorConv = priorConvCol >= 0 ? String(cols[priorConvCol] || '').trim().toUpperCase() : '';
    const priorTaxConvention = rawPriorConv === 'MQ' ? 'MQ' : rawPriorConv === 'HY' ? 'HY' : undefined;

    const rawBookLife = bookLifeCol >= 0 ? String(cols[bookLifeCol] || '').trim() : '';
    const bookUsefulLifeYears =
      rawBookLife === '' ? Math.max(1, meta.recoveryYears) : Math.max(1, parseMoney(rawBookLife));

    const disposalDate = dispDateCol >= 0 ? normalizeDate(cols[dispDateCol]) : '';
    const disposalProceeds =
      disposalDate && dispProceedsCol >= 0 ? parseMoney(cols[dispProceedsCol]) : undefined;

    assets.push({
      id: (idCol >= 0 && cols[idCol]) || assetTag.toLowerCase(),
      assetTag,
      description,
      category: (catCol >= 0 && cols[catCol]) || 'Fixed Assets',
      macrsClass,
      placedInServiceDate: rawPis || '2026-01-15',
      cost,
      businessUsePct,
      vehicleType,
      electedSec179: sec179Col >= 0 ? parseMoney(cols[sec179Col]) : 0,
      electOutBonus: electOutCol >= 0 ? parseBool(cols[electOutCol], false) : false,
      ...(priorTaxBonusPct !== undefined ? { priorTaxBonusPct } : {}),
      ...(priorTaxConvention !== undefined ? { priorTaxConvention } : {}),
      bookUsefulLifeYears,
      bookSalvageValue: bookSalvageCol >= 0 ? parseMoney(cols[bookSalvageCol]) : 0,
      ...(disposalDate ? { disposalDate, disposalProceeds: disposalProceeds ?? 0 } : {}),
      ...(notesCol >= 0 && cols[notesCol] ? { notes: cols[notesCol] } : {}),
    });
  }

  return { assets, warnings };
}
