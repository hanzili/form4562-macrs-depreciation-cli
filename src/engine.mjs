// Zero-dependency 2026 IRS Form 4562 / MACRS Depreciation, Mid-Quarter Convention,
// ASC 740 Book-vs-Tax DTL, §1245/§1250 Recapture & Balanced ERP Journal Entry Engine.
// Exact math parity with FixedAssetSheet (https://depreciation.hanzilla.co).

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const formatCurrency = (n) => {
  const abs = Math.abs(n);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < -0.004 ? `($${formatted})` : `$${formatted}`;
};

export const formatCurrencyWhole = (n) => {
  const abs = Math.abs(Math.round(n));
  const formatted = abs.toLocaleString('en-US');
  return n < -0.5 ? `($${formatted})` : `$${formatted}`;
};

export const DEFAULT_2026_SETTINGS = {
  entityName: 'Apex Industrial Manufacturing LLC',
  taxYear: 2026,
  sec179MaxLimit: 2560000, // 2026 IRC §179 max deduction ($2,560,000)
  sec179PhaseoutThreshold: 4090000, // 2026 IRC §179 investment phase-out threshold ($4,090,000)
  heavySuvSec179Cap: 32000, // 2026 Heavy SUV (>6,000 lbs GVWR) §179 cap ($32,000)
  businessTaxableIncome: 1500000, // Form 4562 Part I Line 11 taxable income limit
  bonusRegime: 'PL_119_21_100', // 100% Bonus Depreciation (P.L. 119-21)
  electOutBonusClasses: [], // Per-class election out under IRC §168(k)(7)
  luxuryAutoYr1WithBonus: 20400, // 2026 IRC §280F Year-1 cap with Bonus
  luxuryAutoYr1NoBonus: 12400, // 2026 IRC §280F Year-1 cap without Bonus
  federalTaxRatePct: 21, // Default Federal Corporate rate (21%)
  stateTaxRatePct: 6, // Default Blended State rate (6%) => 27.0% combined (0.27)
  forceConvention: 'AUTO', // 'AUTO' | 'HY' | 'MQ'
};

export const MACRS_CLASS_META = {
  '3_YR': {
    label: '3-Year GDS (Tractors, Specialized Tools)',
    shortLabel: '3-Yr',
    recoveryYears: 3,
    method: '200% DB',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  '5_YR': {
    label: '5-Year GDS (Computers, Vehicles, Heavy Vans)',
    shortLabel: '5-Yr',
    recoveryYears: 5,
    method: '200% DB',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  '7_YR': {
    label: '7-Year GDS (Machinery, Office Furniture, Equipment)',
    shortLabel: '7-Yr',
    recoveryYears: 7,
    method: '200% DB',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  '10_YR': {
    label: '10-Year GDS (Vessels, Water Transport, Single-Purpose Ag)',
    shortLabel: '10-Yr',
    recoveryYears: 10,
    method: '200% DB',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  '15_YR': {
    label: '15-Year GDS (Land Improvements, Fencing, Parking Lots)',
    shortLabel: '15-Yr',
    recoveryYears: 15,
    method: '150% DB',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  '20_YR': {
    label: '20-Year GDS (Farm Buildings, Municipal Sewers)',
    shortLabel: '20-Yr',
    recoveryYears: 20,
    method: '150% DB',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  QIP_15: {
    label: '15-Year QIP (Qualified Improvement Property — SL)',
    shortLabel: '15-Yr QIP',
    recoveryYears: 15,
    method: 'SL',
    isRealProperty: false,
    isSec197: false,
    sec179Eligible: true,
    bonusEligible: true,
    isSec1245: true,
  },
  '27_5_YR': {
    label: '27.5-Year Residential Rental Property (SL Mid-Month)',
    shortLabel: '27.5-Yr Res',
    recoveryYears: 27.5,
    method: 'SL',
    isRealProperty: true,
    isSec197: false,
    sec179Eligible: false,
    bonusEligible: false,
    isSec1245: false,
  },
  '39_YR': {
    label: '39-Year Nonresidential Real Property (SL Mid-Month)',
    shortLabel: '39-Yr Comm',
    recoveryYears: 39,
    method: 'SL',
    isRealProperty: true,
    isSec197: false,
    sec179Eligible: false,
    bonusEligible: false,
    isSec1245: false,
  },
  SEC_197_15: {
    label: 'Section 197 15-Year Intangibles (Goodwill, Lists — 180 Mo)',
    shortLabel: '§197 15-Yr',
    recoveryYears: 15,
    method: '§197 SL',
    isRealProperty: false,
    isSec197: true,
    sec179Eligible: false,
    bonusEligible: false,
    isSec1245: true,
  },
};

// ============================================================================
// IRS Publication 946 Official MACRS Percentage Tables
// ============================================================================

// Table A-1: GDS Half-Year Convention (3, 5, 7, 10, 15, 20-Yr) & Table A-8 (QIP 15-Yr SL)
export const IRS_TABLE_A1_HY = {
  '3_YR': [33.33, 44.45, 14.81, 7.41],
  '5_YR': [20.0, 32.0, 19.2, 11.52, 11.52, 5.76],
  '7_YR': [14.29, 24.49, 17.49, 12.49, 8.93, 8.92, 8.93, 4.46],
  '10_YR': [10.0, 18.0, 14.4, 11.52, 9.22, 7.37, 6.55, 6.55, 6.56, 6.55, 3.28],
  '15_YR': [
    5.0, 9.5, 8.55, 7.7, 6.93, 6.23, 5.9, 5.9, 5.91, 5.9, 5.91, 5.9, 5.91, 5.9,
    5.91, 2.95,
  ],
  '20_YR': [
    3.75, 7.219, 6.677, 6.177, 5.713, 5.285, 4.888, 4.522, 4.462, 4.461, 4.462,
    4.461, 4.462, 4.461, 4.462, 4.461, 4.462, 4.461, 4.462, 4.461, 2.231,
  ],
  // 15-Year Straight-Line HY (QIP per IRC §168(e)(3)(E)(vii) / Table A-8)
  QIP_15: [
    3.33, 6.67, 6.67, 6.67, 6.67, 6.67, 6.67, 6.66, 6.67, 6.66, 6.67, 6.66,
    6.67, 6.66, 6.67, 3.33,
  ],
};

// Table A-2: GDS Mid-Quarter Convention — Q1 Placed in Service
export const IRS_TABLE_A2_MQ_Q1 = {
  '3_YR': [58.33, 27.78, 12.35, 1.54],
  '5_YR': [35.0, 26.0, 15.6, 11.01, 11.01, 1.38],
  '7_YR': [25.0, 21.43, 15.31, 10.93, 8.75, 8.74, 8.75, 1.09],
  '10_YR': [17.5, 16.5, 13.2, 10.56, 8.45, 6.76, 6.55, 6.55, 6.56, 6.55, 0.82],
  '15_YR': [
    8.75, 9.13, 8.21, 7.39, 6.65, 5.99, 5.9, 5.91, 5.9, 5.91, 5.9, 5.91, 5.9,
    5.91, 5.9, 0.74,
  ],
  '20_YR': [
    6.563, 7.008, 6.482, 5.996, 5.546, 5.13, 4.746, 4.459, 4.459, 4.459, 4.459,
    4.46, 4.459, 4.46, 4.459, 4.46, 4.459, 4.46, 4.459, 4.46, 0.557,
  ],
  QIP_15: [
    5.83, 6.67, 6.67, 6.67, 6.67, 6.67, 6.67, 6.66, 6.67, 6.66, 6.67, 6.66,
    6.67, 6.66, 6.67, 0.83,
  ],
};

// Table A-3: GDS Mid-Quarter Convention — Q2 Placed in Service
export const IRS_TABLE_A3_MQ_Q2 = {
  '3_YR': [41.67, 38.89, 14.14, 5.3],
  '5_YR': [25.0, 30.0, 18.0, 11.37, 11.37, 4.26],
  '7_YR': [17.85, 23.47, 16.76, 11.97, 8.87, 8.87, 8.87, 3.34],
  '10_YR': [12.5, 17.5, 14.0, 11.2, 8.96, 7.17, 6.55, 6.55, 6.56, 6.55, 2.46],
  '15_YR': [
    6.25, 9.38, 8.44, 7.59, 6.83, 6.15, 5.91, 5.9, 5.91, 5.9, 5.91, 5.9, 5.91,
    5.9, 5.91, 2.21,
  ],
  '20_YR': [
    4.688, 7.148, 6.612, 6.116, 5.658, 5.233, 4.841, 4.478, 4.463, 4.462, 4.463,
    4.462, 4.463, 4.462, 4.463, 4.462, 4.463, 4.463, 4.463, 4.463, 1.674,
  ],
  QIP_15: [
    4.17, 6.67, 6.67, 6.67, 6.67, 6.67, 6.67, 6.66, 6.67, 6.66, 6.67, 6.66,
    6.67, 6.66, 6.67, 2.49,
  ],
};

// Table A-4: GDS Mid-Quarter Convention — Q3 Placed in Service
export const IRS_TABLE_A4_MQ_Q3 = {
  '3_YR': [25.0, 50.0, 16.67, 8.33],
  '5_YR': [15.0, 34.0, 20.4, 12.24, 11.3, 7.06],
  '7_YR': [10.71, 25.51, 18.22, 13.02, 9.3, 8.85, 8.86, 5.53],
  '10_YR': [7.5, 18.5, 14.8, 11.84, 9.47, 7.58, 6.55, 6.55, 6.56, 6.55, 4.1],
  '15_YR': [
    3.75, 9.63, 8.66, 7.8, 7.02, 6.31, 5.9, 5.9, 5.91, 5.9, 5.91, 5.9, 5.91,
    5.9, 5.91, 3.69,
  ],
  '20_YR': [
    2.813, 7.289, 6.742, 6.237, 5.769, 5.336, 4.936, 4.566, 4.46, 4.46, 4.46,
    4.46, 4.461, 4.46, 4.461, 4.46, 4.461, 4.46, 4.461, 4.46, 2.788,
  ],
  QIP_15: [
    2.5, 6.67, 6.67, 6.67, 6.67, 6.67, 6.67, 6.66, 6.67, 6.66, 6.67, 6.66, 6.67,
    6.66, 6.67, 4.16,
  ],
};

// Table A-5: GDS Mid-Quarter Convention — Q4 Placed in Service
export const IRS_TABLE_A5_MQ_Q4 = {
  '3_YR': [8.33, 61.11, 20.37, 10.19],
  '5_YR': [5.0, 38.0, 22.8, 13.68, 10.94, 9.58],
  '7_YR': [3.57, 27.55, 19.68, 14.06, 10.04, 8.73, 8.73, 7.64],
  '10_YR': [2.5, 19.5, 15.6, 12.48, 9.98, 7.99, 6.55, 6.55, 6.56, 6.55, 5.74],
  '15_YR': [
    1.25, 9.88, 8.89, 8.0, 7.2, 6.48, 5.9, 5.9, 5.9, 5.91, 5.9, 5.91, 5.9, 5.91,
    5.9, 5.17,
  ],
  '20_YR': [
    0.938, 7.43, 6.872, 6.357, 5.88, 5.439, 5.031, 4.654, 4.458, 4.458, 4.458,
    4.458, 4.458, 4.458, 4.458, 4.458, 4.458, 4.458, 4.458, 4.458, 3.903,
  ],
  QIP_15: [
    0.83, 6.67, 6.67, 6.67, 6.67, 6.67, 6.67, 6.66, 6.67, 6.66, 6.67, 6.66,
    6.67, 6.66, 6.67, 5.83,
  ],
};

// ADS 5-Year Straight-Line (Used for Listed Property <= 50% Business Use per §280F(b))
export const ADS_5YR_SL_HY = [10.0, 20.0, 20.0, 20.0, 20.0, 10.0];
export const ADS_5YR_SL_MQ = {
  1: [17.5, 20.0, 20.0, 20.0, 20.0, 2.5],
  2: [12.5, 20.0, 20.0, 20.0, 20.0, 7.5],
  3: [7.5, 20.0, 20.0, 20.0, 20.0, 12.5],
  4: [2.5, 20.0, 20.0, 20.0, 20.0, 17.5],
};

// Table A-6: 27.5-Year Residential Rental Property Year 1 by Month (1-12)
export const IRS_TABLE_A6_27_5_Y1 = [
  3.485, 3.182, 2.879, 2.576, 2.273, 1.97, 1.667, 1.364, 1.061, 0.758, 0.455,
  0.152,
];

// Table A-7a: 39-Year Nonresidential Real Property Year 1 by Month (1-12)
export const IRS_TABLE_A7A_39_Y1 = [
  2.461, 2.247, 2.033, 1.819, 1.605, 1.391, 1.177, 0.963, 0.749, 0.535, 0.321,
  0.107,
];

// ============================================================================
// Normalization & Helper Utilities
// ============================================================================

export function normalizeMacrsClass(raw) {
  const s = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (MACRS_CLASS_META[s]) return s;
  if (s === '3' || s === '3YR' || s === '3_YEAR') return '3_YR';
  if (s === '5' || s === '5YR' || s === '5_YEAR') return '5_YR';
  if (s === '7' || s === '7YR' || s === '7_YEAR') return '7_YR';
  if (s === '10' || s === '10YR' || s === '10_YEAR') return '10_YR';
  if (s === '15' || s === '15YR' || s === '15_YEAR') return '15_YR';
  if (s === '20' || s === '20YR' || s === '20_YEAR') return '20_YR';
  if (s === 'QIP' || s === '15_QIP' || s === 'QIP15') return 'QIP_15';
  if (s === '27.5' || s === '27_5' || s === '27.5_YR' || s === '27_5YR' || s === 'RESIDENTIAL') {
    return '27_5_YR';
  }
  if (s === '39' || s === '39YR' || s === '39_YEAR' || s === 'COMMERCIAL' || s === 'NONRESIDENTIAL') {
    return '39_YR';
  }
  if (s === '197' || s === 'SEC197' || s === 'SEC_197' || s === 'INTANGIBLE' || s === 'GOODWILL') {
    return 'SEC_197_15';
  }
  throw new RangeError(
    `Unknown MACRS class "${raw}". Expected one of: ${Object.keys(MACRS_CLASS_META).join(', ')}.`,
  );
}

export function normalizeVehicleType(raw) {
  const s = String(raw || 'NONE')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (!s || s === 'NONE' || s === 'NO' || s === 'N/A' || s === 'FALSE') return 'NONE';
  if (s === 'LUXURY_AUTO' || s === 'AUTO' || s === 'PASSENGER_AUTO' || s === 'SEDAN' || s === 'LUXURY') {
    return 'LUXURY_AUTO';
  }
  if (s === 'HEAVY_SUV' || s === 'SUV') return 'HEAVY_SUV';
  if (s === 'HEAVY_TRUCK_VAN' || s === 'HEAVY_TRUCK' || s === 'HEAVY_VAN' || s === 'CARGO_VAN' || s === 'TRUCK') {
    return 'HEAVY_TRUCK_VAN';
  }
  throw new RangeError(
    `Unknown vehicleType "${raw}". Expected NONE, LUXURY_AUTO, HEAVY_SUV, or HEAVY_TRUCK_VAN.`,
  );
}

export function normalizeBonusRegime(raw) {
  const s = String(raw || 'PL_119_21_100')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (s === 'PL_119_21_100' || s === '100' || s === '100%' || s === 'PL119_21') return 'PL_119_21_100';
  if (s === 'TCJA_60' || s === '60' || s === '60%') return 'TCJA_60';
  if (s === 'TCJA_40' || s === '40' || s === '40%') return 'TCJA_40';
  if (s === 'TCJA_20' || s === '20' || s === '20%') return 'TCJA_20';
  if (s === 'ELECT_OUT_0' || s === '0' || s === '0%' || s === 'NONE' || s === 'ELECT_OUT') {
    return 'ELECT_OUT_0';
  }
  throw new RangeError(
    `Unknown bonusRegime "${raw}". Expected PL_119_21_100, TCJA_60, TCJA_40, TCJA_20, or ELECT_OUT_0.`,
  );
}

export function normalizeConvention(raw) {
  const s = String(raw || 'AUTO')
    .trim()
    .toUpperCase();
  if (s === 'AUTO') return 'AUTO';
  if (s === 'HY' || s === 'HALF_YEAR' || s === 'HALF-YEAR') return 'HY';
  if (s === 'MQ' || s === 'MID_QUARTER' || s === 'MID-QUARTER') return 'MQ';
  throw new RangeError(`Unknown convention "${raw}". Expected auto, hy, or mq.`);
}

export function normalizeErpFormat(raw) {
  const s = String(raw || 'QBO')
    .trim()
    .toUpperCase();
  if (s === 'QBO' || s === 'QUICKBOOKS' || s === 'QUICKBOOKS_ONLINE') return 'QBO';
  if (s === 'XERO') return 'XERO';
  if (s === 'NETSUITE' || s === 'NS') return 'NETSUITE';
  throw new RangeError(`Unknown ERP format "${raw}". Expected qbo, xero, or netsuite.`);
}

export function parseIsoParts(iso) {
  const m = String(iso || '2026-01-15').match(/^(\d{4})-(\d{2})-(\d{2})/);
  const year = m ? Number(m[1]) : 2026;
  const month = m ? Math.min(12, Math.max(1, Number(m[2]))) : 1;
  const day = m ? Math.min(31, Math.max(1, Number(m[3]))) : 15;
  const quarter = Math.floor((month - 1) / 3) + 1;
  return { year, month, day, quarter };
}

export function getBonusRegimeRate(regime) {
  switch (regime) {
    case 'PL_119_21_100':
      return 100;
    case 'TCJA_60':
      return 60;
    case 'TCJA_40':
      return 40;
    case 'TCJA_20':
      return 20;
    case 'ELECT_OUT_0':
      return 0;
    default:
      return 100;
  }
}

export function getMacrsTablePercentages(
  macrsClass,
  convention,
  placedMonth,
  placedQuarter,
  forceAds5YrSl = false,
) {
  if (forceAds5YrSl) {
    if (convention === 'MQ') {
      return {
        rates: ADS_5YR_SL_MQ[placedQuarter],
        tableLabel: `ADS 5-Yr SL (MQ Q${placedQuarter} · §280F ≤50% Use)`,
      };
    }
    return {
      rates: ADS_5YR_SL_HY,
      tableLabel: 'ADS 5-Yr SL (HY · §280F ≤50% Use)',
    };
  }

  if (macrsClass === '27_5_YR') {
    const y1 = IRS_TABLE_A6_27_5_Y1[placedMonth - 1] ?? 1.97;
    const rates = [y1];
    let sum = y1;
    // Years 2..27: IRS Table A-6 alternates 3.636 and 3.637
    for (let yr = 2; yr <= 27; yr += 1) {
      const r = yr % 2 === 0 ? 3.636 : 3.637;
      rates.push(r);
      sum += r;
    }
    // Year 28 (and Year 29 if placed Jul-Dec)
    const rem = Math.round((100 - sum) * 1000) / 1000;
    if (rem > 3.637) {
      rates.push(3.636);
      const y29 = Math.round((rem - 3.636) * 1000) / 1000;
      if (y29 > 0) rates.push(y29);
    } else if (rem > 0) {
      rates.push(rem);
    }
    return {
      rates,
      tableLabel: `Table A-6 (27.5-Yr SL MM · Mo ${placedMonth})`,
    };
  }

  if (macrsClass === '39_YR') {
    const y1 = IRS_TABLE_A7A_39_Y1[placedMonth - 1] ?? 1.391;
    const rates = [y1];
    let sum = y1;
    for (let yr = 2; yr <= 39; yr += 1) {
      rates.push(2.564);
      sum += 2.564;
    }
    const y40 = Math.round((100 - sum) * 1000) / 1000;
    if (y40 > 0) rates.push(y40);
    return {
      rates,
      tableLabel: `Table A-7a (39-Yr SL MM · Mo ${placedMonth})`,
    };
  }

  if (macrsClass === 'SEC_197_15') {
    // Full-month convention over 180 months per IRC §197(a)
    const firstYearMonths = 13 - placedMonth;
    const lastYearMonths = placedMonth - 1;
    const rates = [(firstYearMonths / 180) * 100];
    for (let yr = 2; yr <= 15; yr += 1) {
      rates.push((12 / 180) * 100);
    }
    if (lastYearMonths > 0) {
      rates.push((lastYearMonths / 180) * 100);
    }
    return {
      rates,
      tableLabel: `IRC §197 (180-Mo SL · Mo ${placedMonth})`,
    };
  }

  if (convention === 'MQ') {
    const mqMap = {
      1: { table: IRS_TABLE_A2_MQ_Q1, code: 'Table A-2 (MQ Q1)' },
      2: { table: IRS_TABLE_A3_MQ_Q2, code: 'Table A-3 (MQ Q2)' },
      3: { table: IRS_TABLE_A4_MQ_Q3, code: 'Table A-4 (MQ Q3)' },
      4: { table: IRS_TABLE_A5_MQ_Q4, code: 'Table A-5 (MQ Q4)' },
    };
    const picked = mqMap[placedQuarter];
    return {
      rates: picked.table[macrsClass] || IRS_TABLE_A1_HY['7_YR'],
      tableLabel: `${picked.code} · ${MACRS_CLASS_META[macrsClass].shortLabel}`,
    };
  }

  return {
    rates: IRS_TABLE_A1_HY[macrsClass] || IRS_TABLE_A1_HY['7_YR'],
    tableLabel:
      macrsClass === 'QIP_15'
        ? 'Table A-8 (15-Yr QIP SL HY)'
        : `Table A-1 (HY · ${MACRS_CLASS_META[macrsClass].shortLabel})`,
  };
}

function getDisposalFactor(convention, disposalMonth, disposalQuarter) {
  if (convention === 'MM') {
    return (disposalMonth - 0.5) / 12;
  }
  if (convention === 'SEC_197') {
    return disposalMonth / 12;
  }
  if (convention === 'MQ') {
    return (disposalQuarter - 0.5) / 4; // Q1=0.125, Q2=0.375, Q3=0.625, Q4=0.875
  }
  return 0.5; // Half-year convention disposal year = 50% of full-year MACRS
}

function getLuxuryAutoCapForRecoveryYear(
  recoveryYear,
  hasBonusInYr1,
  settings,
  businessUsePct,
) {
  const ratio = Math.min(100, Math.max(0, businessUsePct)) / 100;
  if (recoveryYear <= 1) {
    const base = hasBonusInYr1
      ? settings.luxuryAutoYr1WithBonus
      : settings.luxuryAutoYr1NoBonus;
    return round2(base * ratio);
  }
  if (recoveryYear === 2) return round2(19600 * ratio);
  if (recoveryYear === 3) return round2(11800 * ratio);
  return round2(7060 * ratio);
}

// ============================================================================
// Book (GAAP Straight-Line) Depreciation Helper
// ============================================================================

function computeBookDepreciationThroughYear(asset, targetYear) {
  const placed = parseIsoParts(asset.placedInServiceDate);
  const disposal = asset.disposalDate ? parseIsoParts(asset.disposalDate) : null;
  const depreciableBookCost = Math.max(
    0,
    asset.cost - Math.max(0, asset.bookSalvageValue || 0),
  );
  const usefulYears = Math.max(1, asset.bookUsefulLifeYears || 5);
  const annualBookDepr = depreciableBookCost / usefulYears;

  if (placed.year > targetYear || depreciableBookCost <= 0) {
    return { priorBookAccum: 0, currentYearBook: 0, endingBookAccum: 0 };
  }

  let accum = 0;
  let currentYr = 0;

  for (let yr = placed.year; yr <= targetYear; yr += 1) {
    if (disposal && yr > disposal.year) break;

    let monthsActive = 12;
    if (yr === placed.year && disposal && yr === disposal.year) {
      monthsActive = Math.max(0, disposal.month - placed.month);
    } else if (yr === placed.year) {
      // Mid-month GAAP convention for acquisition month
      monthsActive = 12 - placed.month + 0.5;
    } else if (disposal && yr === disposal.year) {
      monthsActive = Math.max(0, disposal.month - 0.5);
    }

    const rawDepr = round2(annualBookDepr * (monthsActive / 12));
    const allowed = round2(Math.min(rawDepr, Math.max(0, depreciableBookCost - accum)));

    if (yr < targetYear) {
      accum = round2(accum + allowed);
    } else if (yr === targetYear) {
      currentYr = allowed;
    }
  }

  return {
    priorBookAccum: accum,
    currentYearBook: currentYr,
    endingBookAccum: round2(accum + currentYr),
  };
}

// ============================================================================
// Main Portfolio Fixed Asset Depreciation Engine
// ============================================================================

export function computeFixedAssetPortfolio(assets, rawSettings = {}) {
  const settings = {
    ...DEFAULT_2026_SETTINGS,
    ...rawSettings,
  };
  const taxYear = settings.taxYear;
  const combinedTaxRatePct = round2(
    Math.max(0, settings.federalTaxRatePct) + Math.max(0, settings.stateTaxRatePct),
  );
  const combinedRate = combinedTaxRatePct / 100;

  // Step 1: Pre-classify every asset & determine Section 179 Phase-Out & Allocation
  const preMeta = assets.map((asset, index) => {
    const macrsClass = normalizeMacrsClass(asset.macrsClass);
    const vehicleType = normalizeVehicleType(asset.vehicleType || 'NONE');
    const normalizedAsset = {
      ...asset,
      id: asset.id || asset.assetTag || `asset-${index + 1}`,
      assetTag: asset.assetTag || asset.id || `FA-${String(index + 1).padStart(3, '0')}`,
      macrsClass,
      vehicleType,
      cost: Math.max(0, Number(asset.cost) || 0),
      businessUsePct: Math.min(100, Math.max(0, Number(asset.businessUsePct ?? 100))),
      electedSec179: Math.max(0, Number(asset.electedSec179) || 0),
      electOutBonus: Boolean(asset.electOutBonus),
      bookUsefulLifeYears: Math.max(1, Number(asset.bookUsefulLifeYears) || MACRS_CLASS_META[macrsClass].recoveryYears),
      bookSalvageValue: Math.max(0, Number(asset.bookSalvageValue) || 0),
    };

    const meta = MACRS_CLASS_META[macrsClass];
    const placed = parseIsoParts(normalizedAsset.placedInServiceDate);
    const disposal = normalizedAsset.disposalDate
      ? parseIsoParts(normalizedAsset.disposalDate)
      : null;

    const isCurrentYearAddition = placed.year === taxYear;
    const isDisposedInTaxYear = Boolean(disposal && disposal.year === taxYear);
    const isPriorDisposal = Boolean(disposal && disposal.year < taxYear);
    const isSameYearDisposal = isCurrentYearAddition && isDisposedInTaxYear;
    const businessUsePct = normalizedAsset.businessUsePct;
    const taxBasis = round2(normalizedAsset.cost * (businessUsePct / 100));

    const isListedProperty = vehicleType !== 'NONE';
    const listedPropertyUnder50Pct = isListedProperty && businessUsePct <= 50;

    const sec179Eligible =
      isCurrentYearAddition &&
      !isSameYearDisposal &&
      meta.sec179Eligible &&
      !listedPropertyUnder50Pct &&
      taxBasis > 0;

    let perAssetSec179Cap = taxBasis;
    if (vehicleType === 'HEAVY_SUV') {
      perAssetSec179Cap = Math.min(
        taxBasis,
        round2(settings.heavySuvSec179Cap * (businessUsePct / 100)),
      );
    }

    const sec179RequestedCapped = sec179Eligible
      ? round2(Math.min(normalizedAsset.electedSec179, perAssetSec179Cap))
      : 0;

    return {
      asset: normalizedAsset,
      meta,
      placed,
      disposal,
      isCurrentYearAddition,
      isDisposedInTaxYear,
      isPriorDisposal,
      isSameYearDisposal,
      businessUsePct,
      taxBasis,
      isListedProperty,
      listedPropertyUnder50Pct,
      sec179Eligible,
      sec179RequestedCapped,
    };
  });

  // Form 4562 Part I Section 179 Phase-Out Calculation
  const totalSec179PropertyCost = round2(
    preMeta
      .filter((p) => p.sec179Eligible)
      .reduce((s, p) => s + p.taxBasis, 0),
  );
  const part1Line4Reduction = round2(
    Math.max(0, totalSec179PropertyCost - settings.sec179PhaseoutThreshold),
  );
  const part1Line5DollarLimitation = round2(
    Math.max(0, settings.sec179MaxLimit - part1Line4Reduction),
  );
  const part1Line8TotalElected = round2(
    preMeta.reduce((s, p) => s + p.sec179RequestedCapped, 0),
  );
  const part1Line9Tentative = round2(
    Math.min(part1Line8TotalElected, part1Line5DollarLimitation),
  );
  const part1Line11IncomeLimit = round2(Math.max(0, settings.businessTaxableIncome));
  const part1Line12Allowed = round2(
    Math.min(part1Line9Tentative, part1Line11IncomeLimit),
  );
  const part1Line13Carryforward = round2(
    Math.max(0, part1Line9Tentative - part1Line12Allowed),
  );

  // Allocate elected (basis-reducing) & allowed §179 proportionally across assets
  const dollarLimitScale =
    part1Line8TotalElected > 0
      ? part1Line9Tentative / part1Line8TotalElected
      : 0;
  const incomeLimitScale =
    part1Line9Tentative > 0 ? part1Line12Allowed / part1Line9Tentative : 0;

  const assetSec179Elected = new Map();
  const assetSec179Allowed = new Map();
  const assetSec179Carryforward = new Map();

  let runningElected = 0;
  let runningAllowed = 0;
  const electedItems = preMeta.filter((p) => p.sec179RequestedCapped > 0);
  electedItems.forEach((p, idx) => {
    const isLast = idx === electedItems.length - 1;
    const electedAfterDollarCap = isLast
      ? round2(Math.max(0, part1Line9Tentative - runningElected))
      : round2(p.sec179RequestedCapped * dollarLimitScale);
    runningElected = round2(runningElected + electedAfterDollarCap);

    const allowedAfterIncome = isLast
      ? round2(Math.max(0, part1Line12Allowed - runningAllowed))
      : round2(electedAfterDollarCap * incomeLimitScale);
    runningAllowed = round2(runningAllowed + allowedAfterIncome);

    assetSec179Elected.set(p.asset.id, electedAfterDollarCap);
    assetSec179Allowed.set(p.asset.id, allowedAfterIncome);
    assetSec179Carryforward.set(
      p.asset.id,
      round2(Math.max(0, electedAfterDollarCap - allowedAfterIncome)),
    );
  });

  // Step 2: Automatic 40% Mid-Quarter Convention Test (Reg. §1.168(d)-1)
  let q1Basis = 0;
  let q2Basis = 0;
  let q3Basis = 0;
  let q4Basis = 0;
  let excludedRealPropertyBasis = 0;
  let excludedSec179Basis = 0;
  let excludedSameYearDisposalBasis = 0;
  let excludedSec197Basis = 0;
  const q4PersonalPropertyAssets = [];

  for (const p of preMeta) {
    if (!p.isCurrentYearAddition) continue;

    if (p.meta.isRealProperty) {
      excludedRealPropertyBasis = round2(excludedRealPropertyBasis + p.taxBasis);
      continue;
    }
    if (p.meta.isSec197) {
      excludedSec197Basis = round2(excludedSec197Basis + p.taxBasis);
      continue;
    }
    if (p.isSameYearDisposal) {
      excludedSameYearDisposalBasis = round2(
        excludedSameYearDisposalBasis + p.taxBasis,
      );
      continue;
    }

    // Per Reg. §1.168(d)-1(b)(4), basis expensed under §179 is excluded from the 40% test
    // (Bonus under §168(k) is NOT excluded from the 40% test per Reg. §1.168(k)-2)
    const sec179Portion = assetSec179Elected.get(p.asset.id) || 0;
    excludedSec179Basis = round2(excludedSec179Basis + sec179Portion);
    const mqEligibleBasis = round2(Math.max(0, p.taxBasis - sec179Portion));

    if (p.placed.quarter === 1) q1Basis = round2(q1Basis + mqEligibleBasis);
    else if (p.placed.quarter === 2) q2Basis = round2(q2Basis + mqEligibleBasis);
    else if (p.placed.quarter === 3) q3Basis = round2(q3Basis + mqEligibleBasis);
    else {
      q4Basis = round2(q4Basis + mqEligibleBasis);
      q4PersonalPropertyAssets.push({
        assetTag: p.asset.assetTag,
        description: p.asset.description,
        macrsClass: p.asset.macrsClass,
        placedInServiceDate: p.asset.placedInServiceDate,
        taxBasis: p.taxBasis,
        sec179Elected: sec179Portion,
        mqEligibleBasis,
      });
    }
  }

  const totalEligiblePersonalPropertyBasis = round2(
    q1Basis + q2Basis + q3Basis + q4Basis,
  );
  const q4Percentage =
    totalEligiblePersonalPropertyBasis > 0
      ? round2((q4Basis / totalEligiblePersonalPropertyBasis) * 10000) / 100
      : 0;
  const isTriggered =
    totalEligiblePersonalPropertyBasis > 0 &&
    q4Basis / totalEligiblePersonalPropertyBasis > 0.4;

  const conventionApplied =
    settings.forceConvention === 'HY'
      ? 'HY'
      : settings.forceConvention === 'MQ'
        ? 'MQ'
        : isTriggered
          ? 'MQ'
          : 'HY';

  // Exact minimum Q4 Section 179 election required to bring Q4 ratio <= 40.00%:
  // (q4 - x) / (total - x) <= 0.4  =>  0.6 * x >= q4 - 0.4 * total
  const neededQ4Sec179 = isTriggered
    ? Math.ceil(Math.max(0, (q4Basis - 0.4 * totalEligiblePersonalPropertyBasis) / 0.6))
    : 0;

  let planningTip =
    'Q4 personal property additions are at or below 40.0%. Standard Half-Year (Table A-1) convention applies.';
  if (isTriggered) {
    planningTip = `40% Mid-Quarter Triggered (${q4Percentage.toFixed(
      2,
    )}% placed in Q4). Electing at least ${formatCurrencyWhole(
      neededQ4Sec179,
    )} of Section 179 on Q4 personal property drops the Q4 test ratio to ≤40.0% and restores Half-Year convention!`;
  }

  const midQuarterTest = {
    taxYear,
    q1Basis,
    q2Basis,
    q3Basis,
    q4Basis,
    totalEligiblePersonalPropertyBasis,
    excludedRealPropertyBasis,
    excludedSec179Basis,
    excludedSameYearDisposalBasis,
    excludedSec197Basis,
    q4Percentage,
    isTriggered,
    conventionApplied,
    neededQ4Sec179,
    q4PersonalPropertyAssets,
    planningTip,
  };

  // Step 3: Compute Tax Depreciation, Prior Accum, Multi-Year Rollforward, Disposals & Book-vs-Tax per Asset
  const baseBonusRatePct = getBonusRegimeRate(settings.bonusRegime);

  const computedAssets = preMeta.map((p) => {
    const {
      asset,
      meta,
      placed,
      disposal,
      isCurrentYearAddition,
      isDisposedInTaxYear,
      isPriorDisposal,
      isSameYearDisposal,
      businessUsePct,
      taxBasis,
      isListedProperty,
      listedPropertyUnder50Pct,
      sec179Eligible,
      sec179RequestedCapped,
    } = p;

    const alerts = [];

    if (listedPropertyUnder50Pct) {
      alerts.push(
        'IRC §280F(b): Business use ≤50% — ineligible for Section 179 & Bonus; forced to 5-Yr ADS Straight-Line.',
      );
    }

    if (
      asset.vehicleType === 'HEAVY_SUV' &&
      asset.electedSec179 > settings.heavySuvSec179Cap * (businessUsePct / 100)
    ) {
      alerts.push(
        `Heavy SUV §179 cap applied (${formatCurrencyWhole(
          settings.heavySuvSec179Cap,
        )} max for ${taxYear}).`,
      );
    }

    const assetConvention = meta.isRealProperty
      ? 'MM'
      : meta.isSec197
        ? 'SEC_197'
        : isCurrentYearAddition
          ? conventionApplied
          : asset.priorTaxConvention || 'HY';

    const { rates, tableLabel } = getMacrsTablePercentages(
      asset.macrsClass,
      assetConvention,
      placed.month,
      placed.quarter,
      listedPropertyUnder50Pct,
    );

    const recoveryYearInTaxYear = taxYear - placed.year + 1;

    // Determine Bonus Eligibility
    const classElectedOut = (settings.electOutBonusClasses || []).includes(
      asset.macrsClass,
    );
    const bonusEligible =
      isCurrentYearAddition &&
      !isSameYearDisposal &&
      meta.bonusEligible &&
      !listedPropertyUnder50Pct &&
      !classElectedOut &&
      !asset.electOutBonus;

    const currentYearBonusRatePct = bonusEligible ? baseBonusRatePct : 0;

    // Simulate year-by-year from placed.year to max(taxYear, placed.year + rates.length - 1)
    const sec179ElectedBasisReduction = isCurrentYearAddition
      ? assetSec179Elected.get(asset.id) || 0
      : Math.min(
          taxBasis,
          !meta.isRealProperty && !meta.isSec197 && !listedPropertyUnder50Pct
            ? Math.max(0, Number(asset.electedSec179) || 0)
            : 0,
        );

    const sec179AllowedInTaxYear = isCurrentYearAddition
      ? assetSec179Allowed.get(asset.id) || 0
      : 0;
    const sec179CarryforwardFromAsset = isCurrentYearAddition
      ? assetSec179Carryforward.get(asset.id) || 0
      : 0;

    const yr1BonusRatePct = isCurrentYearAddition
      ? currentYearBonusRatePct
      : meta.bonusEligible && !listedPropertyUnder50Pct && !asset.electOutBonus
        ? Math.min(100, Math.max(0, Number(asset.priorTaxBonusPct ?? 0)))
        : 0;

    const basisAfterSec179 = round2(
      Math.max(0, taxBasis - sec179ElectedBasisReduction),
    );
    const rawYr1Bonus = isSameYearDisposal
      ? 0
      : round2(basisAfterSec179 * (yr1BonusRatePct / 100));
    const depreciableMacrsBasis = round2(
      Math.max(0, basisAfterSec179 - rawYr1Bonus),
    );

    const maxProjectionYear = Math.max(
      taxYear,
      placed.year + Math.max(rates.length, Math.ceil(asset.bookUsefulLifeYears || 5)) - 1,
    );

    let priorTaxAccumDepr = 0;
    let currentYearTaxDepr = 0;
    let currentYearBonus = 0;
    let currentYearRegularMacrs = 0;
    let currentYearMacrsRatePct = 0;
    let luxuryAutoCapApplied = false;
    let luxuryAutoCapAmount = null;

    let taxAccumRunning = 0;
    const multiYearSchedule = [];

    for (let yr = placed.year; yr <= maxProjectionYear; yr += 1) {
      if (disposal && yr > disposal.year) break;
      const recYr = yr - placed.year + 1;
      const tableRate = rates[recYr - 1] ?? 0;

      let yrSec179Allowed =
        recYr === 1
          ? yr === taxYear
            ? sec179AllowedInTaxYear
            : sec179ElectedBasisReduction
          : 0;
      let yrBonus = recYr === 1 ? rawYr1Bonus : 0;
      let yrRegMacrs = 0;

      const isDisposedThisYr = Boolean(disposal && disposal.year === yr);
      const isPlacedAndDisposedSameYr = isDisposedThisYr && yr === placed.year;

      if (isPlacedAndDisposedSameYr) {
        yrSec179Allowed = 0;
        yrBonus = 0;
        yrRegMacrs = 0;
      } else {
        const fullYrMacrs = round2(depreciableMacrsBasis * (tableRate / 100));
        if (isDisposedThisYr && disposal) {
          const factor = getDisposalFactor(
            assetConvention,
            disposal.month,
            disposal.quarter,
          );
          yrRegMacrs = round2(fullYrMacrs * factor);
        } else {
          yrRegMacrs = fullYrMacrs;
        }
      }

      const remainingTaxBasis = round2(Math.max(0, taxBasis - taxAccumRunning));
      let yrTotalTax = round2(yrSec179Allowed + yrBonus + yrRegMacrs);

      // IRC §280F Luxury Auto Cap enforcement
      let capHitThisYr = false;
      let capValueThisYr = null;
      if (
        asset.vehicleType === 'LUXURY_AUTO' &&
        !isPlacedAndDisposedSameYr &&
        yrTotalTax > 0
      ) {
        capValueThisYr = getLuxuryAutoCapForRecoveryYear(
          recYr,
          yr1BonusRatePct > 0,
          settings,
          businessUsePct,
        );
        if (yrTotalTax > capValueThisYr) {
          capHitThisYr = true;
          yrTotalTax = capValueThisYr;
          const after179 = Math.max(0, yrTotalTax - yrSec179Allowed);
          if (yrSec179Allowed > yrTotalTax) {
            yrSec179Allowed = yrTotalTax;
            yrBonus = 0;
            yrRegMacrs = 0;
          } else if (yrBonus > after179) {
            yrBonus = round2(after179);
            yrRegMacrs = 0;
          } else {
            yrRegMacrs = round2(Math.max(0, after179 - yrBonus));
          }
        }
      }

      // Never exceed remaining tax basis
      if (yrTotalTax > remainingTaxBasis) {
        yrTotalTax = remainingTaxBasis;
        const after179 = Math.max(0, yrTotalTax - yrSec179Allowed);
        if (yrBonus > after179) {
          yrBonus = round2(after179);
          yrRegMacrs = 0;
        } else {
          yrRegMacrs = round2(Math.max(0, after179 - yrBonus));
        }
      }

      // Post-life unrecovered basis for §280F Luxury Autos (IRC §280F(a)(1)(B))
      if (
        asset.vehicleType === 'LUXURY_AUTO' &&
        recYr > rates.length &&
        remainingTaxBasis > 0 &&
        !isDisposedThisYr
      ) {
        const postLifeCap = getLuxuryAutoCapForRecoveryYear(
          recYr,
          false,
          settings,
          businessUsePct,
        );
        yrRegMacrs = round2(Math.min(remainingTaxBasis, postLifeCap));
        yrTotalTax = yrRegMacrs;
      }

      if (yr < taxYear) {
        priorTaxAccumDepr = round2(priorTaxAccumDepr + yrTotalTax);
      } else if (yr === taxYear) {
        currentYearTaxDepr = yrTotalTax;
        currentYearBonus = yrBonus;
        currentYearRegularMacrs = yrRegMacrs;
        currentYearMacrsRatePct = tableRate;
        if (capHitThisYr) {
          luxuryAutoCapApplied = true;
          luxuryAutoCapAmount = capValueThisYr;
          alerts.push(
            `IRC §280F Luxury Auto Cap applied: Year-${recYr} total deduction limited to ${formatCurrency(
              capValueThisYr || 0,
            )}.`,
          );
        }
      }

      taxAccumRunning = round2(taxAccumRunning + yrTotalTax);

      const bookSlice = computeBookDepreciationThroughYear(asset, yr);
      const schedTaxNbv = isDisposedThisYr
        ? 0
        : round2(Math.max(0, taxBasis - taxAccumRunning));
      const schedBookNbv = isDisposedThisYr
        ? 0
        : round2(Math.max(0, asset.cost - bookSlice.endingBookAccum));
      const schedTempDiff = round2(schedBookNbv - schedTaxNbv);
      const schedDtl = round2(schedTempDiff * combinedRate);

      if (multiYearSchedule.length < 40) {
        multiYearSchedule.push({
          year: yr,
          recoveryYear: recYr,
          taxRatePct: round2(tableRate * 10) / 10,
          sec179: yrSec179Allowed,
          bonus: yrBonus,
          regularMacrs: yrRegMacrs,
          totalTaxDepr: yrTotalTax,
          endingTaxNbv: schedTaxNbv,
          bookDepr: bookSlice.currentYearBook,
          endingBookNbv: schedBookNbv,
          cumulativeTempDiff: schedTempDiff,
          endingDtl: schedDtl,
        });
      }

      if (yr > taxYear && schedTaxNbv <= 0.005 && schedBookNbv <= 0.005) {
        break;
      }
    }

    if (isCurrentYearAddition && assetConvention === 'MQ') {
      alerts.push(
        `Mid-Quarter Convention (Q${placed.quarter}) active due to >40% Q4 personal property additions.`,
      );
    }

    const endingTaxAccumDepr = round2(priorTaxAccumDepr + currentYearTaxDepr);
    const taxAdjustedBasisAtDisposal = isDisposedInTaxYear
      ? round2(Math.max(0, taxBasis - endingTaxAccumDepr))
      : 0;
    const endingTaxNbv =
      isDisposedInTaxYear || isPriorDisposal || placed.year > taxYear
        ? 0
        : round2(Math.max(0, taxBasis - endingTaxAccumDepr));

    // Book (GAAP) calculations for taxYear
    const bookNow = computeBookDepreciationThroughYear(asset, taxYear);
    const priorBookAccumDepr = bookNow.priorBookAccum;
    const currentYearBookDepr = isPriorDisposal ? 0 : bookNow.currentYearBook;
    const endingBookAccumDepr = bookNow.endingBookAccum;
    const bookNbvAtDisposal = isDisposedInTaxYear
      ? round2(Math.max(0, asset.cost - endingBookAccumDepr))
      : 0;
    const endingBookNbv =
      isDisposedInTaxYear || isPriorDisposal || placed.year > taxYear
        ? 0
        : round2(Math.max(0, asset.cost - endingBookAccumDepr));

    // Beginning balances (as of Jan 1 of taxYear) for ASC 740 DTL Rollforward
    const begBookNbv =
      isCurrentYearAddition || isPriorDisposal || placed.year > taxYear
        ? 0
        : round2(Math.max(0, asset.cost - priorBookAccumDepr));
    const begTaxNbv =
      isCurrentYearAddition || isPriorDisposal || placed.year > taxYear
        ? 0
        : round2(Math.max(0, taxBasis - priorTaxAccumDepr));

    const beginningTempDiff = round2(begBookNbv - begTaxNbv);
    const endingTempDiff = round2(endingBookNbv - endingTaxNbv);
    const beginningDtl = round2(beginningTempDiff * combinedRate);
    const endingDtl = round2(endingTempDiff * combinedRate);
    const currentYearDeferredTaxExpense = round2(endingDtl - beginningDtl);
    const scheduleM1Diff = round2(currentYearTaxDepr - currentYearBookDepr);

    // Disposal & Section 1245 / 1250 / 1231 Recapture
    let disposalProceeds = 0;
    let totalTaxGainLoss = 0;
    let sec1245OrdinaryRecapture = 0;
    let sec1250Unrecaptured25Gain = 0;
    let sec1231CapitalGainLoss = 0;
    let bookGainLossOnDisposal = 0;

    if (isDisposedInTaxYear) {
      disposalProceeds = round2(Math.max(0, Number(asset.disposalProceeds) || 0));
      totalTaxGainLoss = round2(disposalProceeds - taxAdjustedBasisAtDisposal);
      bookGainLossOnDisposal = round2(disposalProceeds - bookNbvAtDisposal);

      if (totalTaxGainLoss > 0) {
        if (meta.isSec1245) {
          sec1245OrdinaryRecapture = round2(
            Math.min(totalTaxGainLoss, endingTaxAccumDepr),
          );
          sec1231CapitalGainLoss = round2(
            Math.max(0, totalTaxGainLoss - sec1245OrdinaryRecapture),
          );
        } else {
          // Real property (SL) -> Unrecaptured §1250 Gain (25% max)
          sec1250Unrecaptured25Gain = round2(
            Math.min(totalTaxGainLoss, endingTaxAccumDepr),
          );
          sec1231CapitalGainLoss = round2(
            Math.max(0, totalTaxGainLoss - sec1250Unrecaptured25Gain),
          );
        }
      } else {
        // Tax loss on disposal is a Section 1231 ordinary loss
        sec1231CapitalGainLoss = totalTaxGainLoss;
      }

      if (sec1245OrdinaryRecapture > 0) {
        alerts.push(
          `Disposed in ${taxYear}: ${formatCurrency(
            sec1245OrdinaryRecapture,
          )} IRC §1245 Ordinary Recapture (Form 4797 Part III).`,
        );
      }
      if (sec1250Unrecaptured25Gain > 0) {
        alerts.push(
          `Disposed in ${taxYear}: ${formatCurrency(
            sec1250Unrecaptured25Gain,
          )} IRC §1250 Unrecaptured 25% Gain (Form 4797 Part III).`,
        );
      }
    }

    return {
      input: asset,
      placedYear: placed.year,
      placedMonth: placed.month,
      placedQuarter: placed.quarter,
      isCurrentYearAddition,
      isDisposedInTaxYear,
      isPriorDisposal,
      isSameYearDisposal,
      isRealProperty: meta.isRealProperty,
      isSec197Intangible: meta.isSec197,
      isListedProperty,
      listedPropertyUnder50Pct,
      taxBasis,
      conventionUsed: assetConvention,
      macrsTableLabel: tableLabel,
      recoveryYearInTaxYear,
      sec179Eligible,
      sec179RequestedCappedByAsset: sec179RequestedCapped,
      sec179AllowedInYear: sec179AllowedInTaxYear,
      sec179CarryforwardFromAsset,
      bonusEligible,
      bonusRatePct: currentYearBonusRatePct,
      bonusDepreciation: currentYearBonus,
      depreciableMacrsBasis,
      macrsTableRatePct: currentYearMacrsRatePct,
      regularMacrsOrAmort: currentYearRegularMacrs,
      luxuryAutoCapApplied,
      luxuryAutoCapAmount,
      priorTaxAccumDepr,
      currentYearTaxDepr,
      endingTaxAccumDepr,
      endingTaxNbv,
      priorBookAccumDepr,
      currentYearBookDepr,
      endingBookAccumDepr,
      endingBookNbv,
      scheduleM1Diff,
      beginningTempDiff,
      endingTempDiff,
      beginningDtl,
      endingDtl,
      currentYearDeferredTaxExpense,
      disposalProceeds,
      taxAdjustedBasisAtDisposal,
      totalTaxGainLoss,
      sec1245OrdinaryRecapture,
      sec1250Unrecaptured25Gain,
      sec1231CapitalGainLoss,
      bookNbvAtDisposal,
      bookGainLossOnDisposal,
      multiYearSchedule,
      alerts,
    };
  });

  // Step 4: Form 4562 Parts I-VI Rollup
  const part2Line14BonusAllowance = round2(
    computedAssets
      .filter((a) => !a.isListedProperty)
      .reduce((s, a) => s + a.bonusDepreciation, 0),
  );

  const part3Line17PriorYearMacrs = round2(
    computedAssets
      .filter(
        (a) =>
          !a.isCurrentYearAddition &&
          !a.isSec197Intangible &&
          !a.isListedProperty,
      )
      .reduce((s, a) => s + a.regularMacrsOrAmort, 0),
  );

  const classBuckets = new Map();
  for (const a of computedAssets) {
    if (
      !a.isCurrentYearAddition ||
      a.isSec197Intangible ||
      a.isListedProperty
    ) {
      continue;
    }
    const existing = classBuckets.get(a.input.macrsClass);
    if (existing) {
      existing.basisForDepreciation = round2(
        existing.basisForDepreciation + a.depreciableMacrsBasis,
      );
      existing.depreciationDeduction = round2(
        existing.depreciationDeduction + a.regularMacrsOrAmort,
      );
    } else {
      classBuckets.set(a.input.macrsClass, {
        macrsClass: a.input.macrsClass,
        label: MACRS_CLASS_META[a.input.macrsClass].label,
        convention: a.conventionUsed,
        method: MACRS_CLASS_META[a.input.macrsClass].method,
        basisForDepreciation: a.depreciableMacrsBasis,
        depreciationDeduction: a.regularMacrsOrAmort,
      });
    }
  }

  const part3CurrentYearByClass = Array.from(classBuckets.values());
  const part3TotalCurrentYearMacrs = round2(
    part3CurrentYearByClass.reduce((s, c) => s + c.depreciationDeduction, 0),
  );

  const part4Line21ListedPropertyTotal = round2(
    computedAssets
      .filter((a) => a.isListedProperty)
      .reduce((s, a) => s + a.bonusDepreciation + a.regularMacrsOrAmort, 0),
  );
  const part5ListedAssetsCount = computedAssets.filter(
    (a) => a.isListedProperty,
  ).length;

  const part6Line42Amortization = round2(
    computedAssets
      .filter((a) => a.isSec197Intangible)
      .reduce((s, a) => s + a.regularMacrsOrAmort, 0),
  );

  const part4Line22TotalDepreciation = round2(
    part1Line12Allowed +
      part2Line14BonusAllowance +
      part3Line17PriorYearMacrs +
      part3TotalCurrentYearMacrs +
      part4Line21ListedPropertyTotal,
  );

  const form4562 = {
    taxYear,
    part1Line1MaxLimit: settings.sec179MaxLimit,
    part1Line2TotalSec179PropertyCost: totalSec179PropertyCost,
    part1Line3ThresholdCost: settings.sec179PhaseoutThreshold,
    part1Line4ReductionInLimitation: part1Line4Reduction,
    part1Line5DollarLimitation,
    part1Line8TotalElectedCost: part1Line8TotalElected,
    part1Line9TentativeDeduction: part1Line9Tentative,
    part1Line11BusinessIncomeLimit: part1Line11IncomeLimit,
    part1Line12Sec179Deduction: part1Line12Allowed,
    part1Line13CarryforwardToNextYear: part1Line13Carryforward,
    part2Line14BonusAllowance,
    part3Line17PriorYearMacrs,
    part3CurrentYearByClass,
    part3TotalCurrentYearMacrs,
    part4Line21ListedPropertyTotal,
    part4Line22TotalDepreciation,
    part5ListedAssetsCount,
    part6Line42Amortization,
  };

  // Step 5: Portfolio Totals
  const totals = {
    totalHistoricalCost: round2(
      computedAssets.reduce((s, a) => s + a.input.cost, 0),
    ),
    activeHistoricalCost: round2(
      computedAssets
        .filter((a) => !a.isDisposedInTaxYear && !a.isPriorDisposal)
        .reduce((s, a) => s + a.input.cost, 0),
    ),
    totalTaxBasis: round2(computedAssets.reduce((s, a) => s + a.taxBasis, 0)),
    totalSec179Allowed: round2(
      computedAssets.reduce((s, a) => s + a.sec179AllowedInYear, 0),
    ),
    totalSec179Carryforward: round2(
      computedAssets.reduce((s, a) => s + a.sec179CarryforwardFromAsset, 0),
    ),
    totalBonusDepreciation: round2(
      computedAssets.reduce((s, a) => s + a.bonusDepreciation, 0),
    ),
    totalRegularMacrsAndAmort: round2(
      computedAssets.reduce((s, a) => s + a.regularMacrsOrAmort, 0),
    ),
    totalCurrentYearTaxDepr: round2(
      computedAssets.reduce((s, a) => s + a.currentYearTaxDepr, 0),
    ),
    totalCurrentYearBookDepr: round2(
      computedAssets.reduce((s, a) => s + a.currentYearBookDepr, 0),
    ),
    totalScheduleM1Diff: round2(
      computedAssets.reduce((s, a) => s + a.scheduleM1Diff, 0),
    ),
    totalEndingTaxNbv: round2(
      computedAssets.reduce((s, a) => s + a.endingTaxNbv, 0),
    ),
    totalEndingBookNbv: round2(
      computedAssets.reduce((s, a) => s + a.endingBookNbv, 0),
    ),
    totalEndingTempDiff: round2(
      computedAssets.reduce((s, a) => s + a.endingTempDiff, 0),
    ),
    totalBeginningDtl: round2(
      computedAssets.reduce((s, a) => s + a.beginningDtl, 0),
    ),
    totalEndingDtl: round2(computedAssets.reduce((s, a) => s + a.endingDtl, 0)),
    totalDeferredTaxExpense: round2(
      computedAssets.reduce((s, a) => s + a.currentYearDeferredTaxExpense, 0),
    ),
    totalDisposalProceeds: round2(
      computedAssets.reduce((s, a) => s + a.disposalProceeds, 0),
    ),
    totalTaxGainLoss: round2(
      computedAssets.reduce((s, a) => s + a.totalTaxGainLoss, 0),
    ),
    totalSec1245Recapture: round2(
      computedAssets.reduce((s, a) => s + a.sec1245OrdinaryRecapture, 0),
    ),
    totalSec1250Unrecaptured25: round2(
      computedAssets.reduce((s, a) => s + a.sec1250Unrecaptured25Gain, 0),
    ),
    totalSec1231GainLoss: round2(
      computedAssets.reduce((s, a) => s + a.sec1231CapitalGainLoss, 0),
    ),
    totalBookGainLoss: round2(
      computedAssets.reduce((s, a) => s + a.bookGainLossOnDisposal, 0),
    ),
  };

  // Step 6: Balanced Year-End / Period-End ERP Journal Entries (DR === CR to $0.00)
  const asOfDate = `${taxYear}-12-31`;
  const lines = [];

  // JE-1: GAAP Book Depreciation Expense
  if (totals.totalCurrentYearBookDepr > 0) {
    lines.push({
      jeNumber: `FA-${taxYear}-DEPR`,
      date: asOfDate,
      category: 'BOOK_DEPRECIATION',
      accountNumber: '6300',
      accountName: 'Depreciation & Amortization Expense',
      debit: totals.totalCurrentYearBookDepr,
      credit: 0,
      memo: `FY${taxYear} GAAP straight-line depreciation across ${computedAssets.length} fixed assets`,
    });
    lines.push({
      jeNumber: `FA-${taxYear}-DEPR`,
      date: asOfDate,
      category: 'BOOK_DEPRECIATION',
      accountNumber: '1590',
      accountName: 'Accumulated Depreciation — Fixed Assets',
      debit: 0,
      credit: totals.totalCurrentYearBookDepr,
      memo: `FY${taxYear} accumulated depreciation provision`,
    });
  }

  // JE-2: ASC 740 Deferred Tax Expense / Liability (Book vs Tax Timing Difference)
  if (Math.abs(totals.totalDeferredTaxExpense) >= 0.01) {
    const absDte = round2(Math.abs(totals.totalDeferredTaxExpense));
    if (totals.totalDeferredTaxExpense > 0) {
      lines.push({
        jeNumber: `FA-${taxYear}-DTL`,
        date: asOfDate,
        category: 'DEFERRED_TAX_ASC740',
        accountNumber: '8150',
        accountName: 'Deferred Income Tax Expense',
        debit: absDte,
        credit: 0,
        memo: `ASC 740 FY${taxYear} book-vs-tax depreciation timing difference @ ${combinedTaxRatePct.toFixed(1)}%`,
      });
      lines.push({
        jeNumber: `FA-${taxYear}-DTL`,
        date: asOfDate,
        category: 'DEFERRED_TAX_ASC740',
        accountNumber: '2650',
        accountName: 'Deferred Tax Liability (ASC 740)',
        debit: 0,
        credit: absDte,
        memo: `Ending DTL ${formatCurrency(totals.totalEndingDtl)} (Temp Diff ${formatCurrency(totals.totalEndingTempDiff)})`,
      });
    } else {
      lines.push({
        jeNumber: `FA-${taxYear}-DTL`,
        date: asOfDate,
        category: 'DEFERRED_TAX_ASC740',
        accountNumber: '2650',
        accountName: 'Deferred Tax Liability (ASC 740)',
        debit: absDte,
        credit: 0,
        memo: `ASC 740 FY${taxYear} DTL reversal @ ${combinedTaxRatePct.toFixed(1)}%`,
      });
      lines.push({
        jeNumber: `FA-${taxYear}-DTL`,
        date: asOfDate,
        category: 'DEFERRED_TAX_ASC740',
        accountNumber: '8150',
        accountName: 'Deferred Income Tax Expense (Benefit)',
        debit: 0,
        credit: absDte,
        memo: `FY${taxYear} deferred tax benefit from MACRS/disposal reversal`,
      });
    }
  }

  // JE-3: Fixed Asset Disposals (Exact Cost, Accum Depr, Proceeds & Gain/Loss)
  computedAssets
    .filter((a) => a.isDisposedInTaxYear)
    .forEach((a, idx) => {
      const jeNum = `FA-${taxYear}-DISP-${String(idx + 1).padStart(2, '0')}`;
      const dispDate = a.input.disposalDate || asOfDate;

      if (a.disposalProceeds > 0) {
        lines.push({
          jeNumber: jeNum,
          date: dispDate,
          category: 'ASSET_DISPOSAL',
          accountNumber: '1010',
          accountName: 'Cash — Asset Disposal Proceeds',
          debit: a.disposalProceeds,
          credit: 0,
          memo: `Sale proceeds for ${a.input.assetTag} (${a.input.description})`,
        });
      }

      if (a.endingBookAccumDepr > 0) {
        lines.push({
          jeNumber: jeNum,
          date: dispDate,
          category: 'ASSET_DISPOSAL',
          accountNumber: '1590',
          accountName: 'Accumulated Depreciation — Fixed Assets',
          debit: a.endingBookAccumDepr,
          credit: 0,
          memo: `Derecognize accum. depr. for ${a.input.assetTag}`,
        });
      }

      // Compute exact plug for Book Gain/Loss so DR === CR to $0.00
      const drSoFar = round2(a.disposalProceeds + a.endingBookAccumDepr);
      const costToCredit = round2(a.input.cost);
      const exactGainLoss = round2(drSoFar - costToCredit);

      if (exactGainLoss < -0.004) {
        lines.push({
          jeNumber: jeNum,
          date: dispDate,
          category: 'ASSET_DISPOSAL',
          accountNumber: '7200',
          accountName: 'Gain / (Loss) on Disposal of Fixed Assets',
          debit: round2(Math.abs(exactGainLoss)),
          credit: 0,
          memo: `GAAP book loss on disposal of ${a.input.assetTag} (Tax §1245: ${formatCurrency(a.sec1245OrdinaryRecapture)})`,
        });
      }

      lines.push({
        jeNumber: jeNum,
        date: dispDate,
        category: 'ASSET_DISPOSAL',
        accountNumber: '1500',
        accountName: 'Fixed Assets — Historical Cost',
        debit: 0,
        credit: costToCredit,
        memo: `Remove historical cost for disposed ${a.input.assetTag}`,
      });

      if (exactGainLoss > 0.004) {
        lines.push({
          jeNumber: jeNum,
          date: dispDate,
          category: 'ASSET_DISPOSAL',
          accountNumber: '7200',
          accountName: 'Gain / (Loss) on Disposal of Fixed Assets',
          debit: 0,
          credit: exactGainLoss,
          memo: `GAAP book gain on disposal of ${a.input.assetTag} (Tax §1245: ${formatCurrency(a.sec1245OrdinaryRecapture)})`,
        });
      }
    });

  const totalDebits = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredits = round2(lines.reduce((s, l) => s + l.credit, 0));
  const variance = round2(Math.abs(totalDebits - totalCredits));

  const journalBundle = {
    asOfDate,
    lines,
    totalDebits,
    totalCredits,
    variance,
    isBalanced: variance === 0,
  };

  return {
    settings,
    combinedTaxRatePct,
    midQuarterTest,
    computedAssets,
    form4562,
    totals,
    journalBundle,
  };
}

// ============================================================================
// ERP Journal Entry CSV Formatter (QBO, Xero, NetSuite)
// ============================================================================

function csvCellLocal(v) {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildErpJournalCsv(bundle, format = 'QBO', entityName = DEFAULT_2026_SETTINGS.entityName) {
  const erp = normalizeErpFormat(format);

  if (erp === 'QBO') {
    const header = [
      'JournalNo',
      'JournalDate',
      'AccountName',
      'Debits',
      'Credits',
      'Description',
      'Name',
    ];
    const rows = bundle.lines.map((l) => [
      l.jeNumber,
      l.date,
      `${l.accountNumber} ${l.accountName}`,
      l.debit > 0 ? l.debit.toFixed(2) : '',
      l.credit > 0 ? l.credit.toFixed(2) : '',
      l.memo,
      entityName,
    ]);
    return `${[header, ...rows].map((r) => r.map(csvCellLocal).join(',')).join('\n')}\n`;
  }

  if (erp === 'XERO') {
    const header = [
      '*Narration',
      '*Date',
      'Description',
      '*AccountCode',
      '*TaxRate',
      '*Amount',
    ];
    const rows = bundle.lines.map((l) => [
      `${l.jeNumber} — ${entityName}`,
      l.date,
      l.memo,
      l.accountNumber,
      'Tax Exempt (0%)',
      (l.debit > 0 ? l.debit : -l.credit).toFixed(2),
    ]);
    return `${[header, ...rows].map((r) => r.map(csvCellLocal).join(',')).join('\n')}\n`;
  }

  // NETSUITE
  const header = [
    'External ID',
    'TranDate',
    'Subsidiary',
    'Account',
    'Debit',
    'Credit',
    'Memo',
  ];
  const rows = bundle.lines.map((l) => [
    l.jeNumber,
    l.date,
    entityName,
    `${l.accountNumber} ${l.accountName}`,
    l.debit > 0 ? l.debit.toFixed(2) : '',
    l.credit > 0 ? l.credit.toFixed(2) : '',
    l.memo,
  ]);
  return `${[header, ...rows].map((r) => r.map(csvCellLocal).join(',')).join('\n')}\n`;
}
