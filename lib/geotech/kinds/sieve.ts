import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, sizeAtPassing, sub, type Num } from "../math";

/**
 * AT-064 — particle size distribution of soil by sieving, ASTM D6913/D6913M-17.
 * Report SL-RA-GJ-7.8/1.20 ("Granulometri ASTM").
 *
 * As on the lab's sheet, the technician enters the PROGRESSIVE (cumulative)
 * retained mass on each sieve, coarsest first, and the dry mass of the
 * specimen before testing:
 *   retained %  = cumulative retained mass / initial mass × 100
 *   passing %   = 100 − retained %
 * The pan row of the sheet repeats the whole mass; here the loss is shown
 * instead: initial mass − cumulative mass on the finest sieve − pan.
 */
export interface SieveRow {
  sizeMm?: number;
  /** Masa mbetëse progresive — cumulative mass retained on this sieve, g. */
  cumulativeRetainedG?: number;
}

export interface SieveData {
  /** Masa e mostrës para testimit — dry mass before testing, g. */
  initialMassG?: number;
  rows: SieveRow[];
  /** Mass collected in the pan below the finest sieve, g (optional, for the loss check). */
  panG?: number;
}

export interface SieveResults {
  rows: Array<{ sizeMm: Num; retainedPercent: Num; passingPercent: Num }>;
  /** Initial − (cumulative on the finest sieve + pan), g. Only when the pan is entered. */
  lossG: Num;
  lossPercent: Num;
  /** > 4.75 mm. */
  gravelPercent: Num;
  /** 4.75 – 0.075 mm. */
  sandPercent: Num;
  /** < 0.075 mm (passing the No. 200 sieve). */
  finesPercent: Num;
  d10: Num;
  d30: Num;
  d60: Num;
  /** Cu = D60 / D10. */
  uniformity: Num;
  /** Cc = D30² / (D10 · D60). */
  curvature: Num;
}

/** The ASTM D6913 stack printed on SL-RA-GJ-7.8/1.20, mm. */
export const ASTM_D6913_SIEVES = [75, 50, 37.5, 25, 19, 9.5, 4.75, 2, 0.85, 0.425, 0.25, 0.15, 0.106, 0.075];

/** Passing % at a size, interpolated on the log-size curve; exact on a sieve in the stack. */
export function passingAt(rows: Array<{ sizeMm: Num; passingPercent: Num }>, size: number): Num {
  const points = rows
    .filter((r): r is { sizeMm: number; passingPercent: number } => isNum(r.sizeMm) && isNum(r.passingPercent) && r.sizeMm > 0)
    .sort((a, b) => a.sizeMm - b.sizeMm);
  if (!points.length) return undefined;
  const exact = points.find((p) => Math.abs(p.sizeMm - size) < 1e-9);
  if (exact) return exact.passingPercent;
  if (size > points[points.length - 1].sizeMm) return 100;
  if (size < points[0].sizeMm) return undefined;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (size >= a.sizeMm && size <= b.sizeMm) {
      const t = (Math.log10(size) - Math.log10(a.sizeMm)) / (Math.log10(b.sizeMm) - Math.log10(a.sizeMm));
      return a.passingPercent + t * (b.passingPercent - a.passingPercent);
    }
  }
  return undefined;
}

/** D10/D30/D60, Cu and Cc from a passing curve. */
export function gradingCoefficients(rows: Array<{ sizeMm: Num; passingPercent: Num }>) {
  const points = rows
    .filter((r): r is { sizeMm: number; passingPercent: number } => isNum(r.sizeMm) && isNum(r.passingPercent))
    .map((r) => ({ size: r.sizeMm, passing: r.passingPercent }));
  const d10 = sizeAtPassing(points, 10);
  const d30 = sizeAtPassing(points, 30);
  const d60 = sizeAtPassing(points, 60);
  const uniformity = div(d60, d10);
  const curvature = isNum(d30) && isNum(d10) && isNum(d60) && d10 * d60 !== 0 ? (d30 * d30) / (d10 * d60) : undefined;
  return { d10, d30, d60, uniformity, curvature };
}

export const sieve: GeotechKindDef<SieveData, SieveResults> = {
  kind: "sieve",
  accreditedTestId: "AT-064",
  testName: "Përcaktimi i madhësisë së grimacave (Analiza granulometrike)",
  shortName: "Analiza granulometrike",
  reportTitleSq: "PËRCAKTIMI I SHPËRNDARJES SË MADHËSISË SË GRIMCAVE*",
  reportTitleEn: "DETERMINATION OF PARTICLE SIZE DISTRIBUTION*",
  reportCode: "SL-RA-GJ-7.8/1.20",
  reportVersion: "6",
  reportEffectiveDate: "01.04.2023",
  defaultStandard: "ASTM D6913 / D6913M - 17",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({ rows: ASTM_D6913_SIEVES.map((sizeMm) => ({ sizeMm })) }),

  derive(data) {
    const rows = data.rows.map((row) => {
      const retained = div(row.cumulativeRetainedG, data.initialMassG);
      const retainedPercent = isNum(retained) ? retained * 100 : undefined;
      return { sizeMm: row.sizeMm, retainedPercent, passingPercent: isNum(retainedPercent) ? 100 - retainedPercent : undefined };
    });
    const sized = data.rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => isNum(row.sizeMm))
      .sort((a, b) => (a.row.sizeMm as number) - (b.row.sizeMm as number));
    const finest = sized[0]?.row;
    const lossG = isNum(data.panG) && isNum(finest?.cumulativeRetainedG) ? sub(data.initialMassG, finest.cumulativeRetainedG + data.panG) : undefined;
    const lossRatio = div(lossG, data.initialMassG);

    const passing475 = passingAt(rows, 4.75);
    const passing0075 = passingAt(rows, 0.075);
    return {
      rows,
      lossG,
      lossPercent: isNum(lossRatio) ? lossRatio * 100 : undefined,
      gravelPercent: isNum(passing475) ? 100 - passing475 : undefined,
      sandPercent: sub(passing475, passing0075),
      finesPercent: passing0075,
      ...gradingCoefficients(rows)
    };
  },

  isReady: (data, results) => isNum(data.initialMassG) && results.rows.some((row) => isNum(row.passingPercent)),

  summary: (_data, r) =>
    isNum(r.finesPercent)
      ? `Zhavorr ${fmt(r.gravelPercent, 1)} %; Rërë ${fmt(r.sandPercent, 1)} %; Pjesë të imta ${fmt(r.finesPercent, 1)} %`
      : "Granulometria: pa rezultat"
};

