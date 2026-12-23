import { FIELD_LOCATION, type GeotechKindDef } from "../kind";
import { fmt, isNum, mean, type Num } from "../math";

/**
 * AT-061 — dynamic cone penetration, ASTM D6951. Report SL-RA-GJ-7.8/1.9.
 *
 * Each test point is one certificate. From a zero reading on the rod, the
 * technician drives the cone and records the rod reading after each set of
 * blows; the sheet works out the cumulative blows and penetration, the
 * penetration per blow and the penetration index (per blow × hammer factor).
 */
export interface DcpReading {
  /** A — Nr. i goditjeve midis leximeve. */
  blows?: number;
  /** Leximet aktuale — direct rod reading, mm. */
  readingMm?: number;
  /** Vlera e CBR typed by the technician; overrides the ASTM D6951 estimate when set. */
  cbrOverride?: number;
  /** Vlera e lagështisë, %. Optional. */
  moisturePercent?: number;
}

export interface DcpPoint {
  label?: string;
  layer?: string;
  location?: string;
  /** E — 1 for the 8 kg hammer, 2 for the 4.6 kg hammer (ASTM D6951). */
  hammerFactor?: number;
  /** The reading at zero blows, mm. */
  initialReadingMm?: number;
  readings: DcpReading[];
}

export interface DcpData {
  /** Lartësia e rënies së çekiçit, as printed (e.g. "575 mm"). */
  dropHeight?: string;
  /** Pesha e çekiçit, as printed (e.g. "8 kg"). */
  hammerMass?: string;
  /** Kept as the sheet words it: "sipas TRRL / acc. TRRL (cone 60°)". */
  coneNote?: string;
  points: DcpPoint[];
}

export interface DcpRowResult {
  cumulativeBlows: Num;
  cumulativePenetrationMm: Num;
  penetrationBetweenMm: Num;
  penetrationPerBlowMm: Num;
  penetrationIndex: Num;
  /** ASTM D6951: CBR = 292 / DCP^1.12, DCP in mm/blow. */
  estimatedCbr: Num;
  /** What the certificate prints: the override when typed, else the estimate. */
  cbr: Num;
}

export interface DcpPointResult {
  rows: DcpRowResult[];
  totalBlows: Num;
  totalPenetrationMm: Num;
  averageCbr: Num;
}

export interface DcpResults {
  points: DcpPointResult[];
}

export function astmDcpCbr(penetrationIndexMmPerBlow: Num): Num {
  if (!isNum(penetrationIndexMmPerBlow) || penetrationIndexMmPerBlow <= 0) return undefined;
  return 292 / penetrationIndexMmPerBlow ** 1.12;
}

function derivePoint(point: DcpPoint): DcpPointResult {
  let blows = 0;
  let previousCumulative: number | undefined = 0;
  let previousReading = point.initialReadingMm;
  const factor = isNum(point.hammerFactor) ? point.hammerFactor : 1;
  const rows = point.readings.map((row) => {
    const cumulativeBlows = isNum(row.blows) ? (blows += row.blows) : undefined;
    // The sheet's D = (reading − previous reading) + previous cumulative.
    const cumulativePenetrationMm =
      isNum(row.readingMm) && isNum(previousReading) && isNum(previousCumulative)
        ? row.readingMm - previousReading + previousCumulative
        : undefined;
    const penetrationBetweenMm =
      isNum(cumulativePenetrationMm) && isNum(previousCumulative) ? cumulativePenetrationMm - previousCumulative : undefined;
    const penetrationPerBlowMm = isNum(penetrationBetweenMm) && isNum(row.blows) && row.blows > 0 ? penetrationBetweenMm / row.blows : undefined;
    const penetrationIndex = isNum(penetrationPerBlowMm) ? penetrationPerBlowMm * factor : undefined;
    const estimatedCbr = astmDcpCbr(penetrationIndex);
    previousReading = row.readingMm;
    previousCumulative = cumulativePenetrationMm;
    return {
      cumulativeBlows,
      cumulativePenetrationMm,
      penetrationBetweenMm,
      penetrationPerBlowMm,
      penetrationIndex,
      estimatedCbr,
      cbr: isNum(row.cbrOverride) ? row.cbrOverride : estimatedCbr
    };
  });
  const last = [...rows].reverse().find((row) => isNum(row.cumulativePenetrationMm));
  return {
    rows,
    totalBlows: [...rows].reverse().find((row) => isNum(row.cumulativeBlows))?.cumulativeBlows,
    totalPenetrationMm: last?.cumulativePenetrationMm,
    averageCbr: mean(rows.map((row) => row.cbr))
  };
}

export const dcp: GeotechKindDef<DcpData, DcpResults> = {
  kind: "dcp",
  accreditedTestId: "AT-061",
  testName: "Dynamic Con Penetration (DCP)",
  shortName: "DCP",
  reportTitleSq: "PENETRIMI DINAMIK I KONIT*",
  reportTitleEn: "DYNAMIC CONE PENETRATION*",
  reportCode: "SL-RA-GJ-7.8/1.9",
  reportVersion: "7",
  reportEffectiveDate: "20.09.2022",
  defaultStandard: "ASTM D6951 / D6951M - 18",
  field: true,
  defaultTestingLocation: FIELD_LOCATION,

  emptyData: () => ({
    dropHeight: "575 mm",
    hammerMass: "8 kg",
    coneNote: "sipas TRRL / acc. TRRL (cone 60°)",
    points: [{ label: "Pika 1", hammerFactor: 1, readings: Array.from({ length: 8 }, () => ({})) }]
  }),

  derive: (data) => ({ points: data.points.map(derivePoint) }),

  isReady: (_data, results) => results.points.some((point) => point.rows.some((row) => isNum(row.penetrationIndex))),

  summary(data, results) {
    const values = results.points.map((p) => p.averageCbr).filter(isNum);
    const parts = [`${data.points.length} pikë`];
    if (values.length) {
      const min = Math.min(...values);
      const max = Math.max(...values);
      parts.push(min === max ? `CBR mes.: ${fmt(min, 0)} %` : `CBR mes.: ${fmt(min, 0)}–${fmt(max, 0)} %`);
    }
    return parts.join("; ");
  },

  reportGroups: (data) => data.points.map((point, index) => [point.label?.trim() || `Pika ${index + 1}`])
};
