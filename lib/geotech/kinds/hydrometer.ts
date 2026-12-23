import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, sizeAtPassing, sub, sum, type Num } from "../math";
import { passingAt } from "./sieve";

/**
 * AT-055 — particle size by sedimentation (hydrometer), BS 1377-2 / ASTM D7928.
 * Report SL-RA-GJ-7.8/1.5 (two pages: sieve + hydrometer tables, then the
 * combined grading diagram).
 *
 * Page 1 has two parts, as the lab's sheet:
 *  - Sieve analysis: mass retained on each sieve (individual, not cumulative),
 *    retained % and passing %; what passes 0.075 mm is initial − Σ retained.
 *  - Hydrometer analysis on the dried fines (mass Ws), with the corrections and
 *    the hydrometer's own calibration.
 *
 * Hydrometer equations (ASTM D7928-17, soil hydrometer 151H, the reading
 * written as 1000·(ρ − 1), i.e. "5.00" for 1.005):
 *   R'   = R + Cm                            reading corrected for meniscus
 *   L    = a + b·R'                          effective depth (cm), the hydrometer's
 *                                            calibration line ("intercept", "slope")
 *   Ct   = c + d·T                           temperature correction
 *                                            ("temperature intercept", "temperature slope")
 *   Rc   = R + Cm + Cd + Ct                  reading for the % finer
 *   P    = Gs/(Gs − 1) · Rc / Ws · 100       partial % finer (of the hydrometer specimen)
 *   D    = √(18·η·L / ((Gs − 1)·ρw·g·t))     Stokes, η and ρw of water at T
 *   Ptot = P · (passing 0.075 mm) / 100      % finer of the whole sample
 * Checked against the sheet's own example: R = 5.0, T = 20 °C, t = 0.5 min,
 * Cd = −3, Cm = 0.5, Gs = 2.708, Ws = 49.70 g → P = 7.98 %, D ≈ 0.0728 mm.
 */
export interface HydrometerSieveRow {
  /** The sieve designation as printed, e.g. "3/4''" or "#200". */
  label?: string;
  sizeMm?: number;
  retainedG?: number;
}

export interface HydrometerReading {
  /** Date / hour the reading was taken, as written on the sheet. */
  clock?: string;
  /** Elapsed time since the start of sedimentation, min. */
  timeMin?: number;
  temperatureC?: number;
  /** Hydrometer reading R, as 1000·(ρ − 1). */
  reading?: number;
}

export interface HydrometerData {
  /** Initial dry mass for the sieve part, g. */
  sieveInitialMassG?: number;
  sieves: HydrometerSieveRow[];

  /** Cd — dispersing agent correction. */
  dispersantCorrection?: number;
  /** Cm — meniscus correction. */
  meniscusCorrection?: number;
  /** Ct = intercept + slope · T. */
  temperatureIntercept?: number;
  temperatureSlope?: number;
  /** Ws — dried mass of the hydrometer specimen, g. */
  driedMassG?: number;
  /** Gs — specific gravity of the soil particles. */
  specificGravity?: number;
  /** Hydrometer calibration: effective depth L (cm) = intercept + slope · R'. */
  calibrationIntercept?: number;
  calibrationSlope?: number;
  /** Date the sedimentation started. */
  startDate?: string;

  readings: HydrometerReading[];
}

export interface HydrometerResults {
  sieves: Array<{ sizeMm: Num; retainedPercent: Num; passingPercent: Num }>;
  sumRetainedG: Num;
  /** Mass passing the finest sieve (< 0.075 mm), g. */
  finesG: Num;
  /** Passing the finest sieve, % — scales the hydrometer to the whole sample. */
  finesPassingPercent: Num;
  readings: Array<{
    correctedReading: Num;
    temperatureCorrection: Num;
    effectiveDepthCm: Num;
    diameterMm: Num;
    partialPercent: Num;
    totalPercent: Num;
  }>;
  /** < 0.002 mm. */
  clayPercent: Num;
  /** 0.002 – 0.075 mm. */
  siltPercent: Num;
  /** < 0.075 mm (silt + clay). */
  finesPercent: Num;
  /** 0.075 – 4.75 mm. */
  sandPercent: Num;
  /** 4.75 – 75 mm. */
  gravelPercent: Num;
  /** > 75 mm. */
  bouldersPercent: Num;
  d10: Num;
  d30: Num;
  d60: Num;
}

/** The sieve stack on SL-RA-GJ-7.8/1.5. */
export const HYDROMETER_SIEVES: Array<{ label: string; sizeMm: number }> = [
  { label: "3''", sizeMm: 75 },
  { label: "2''", sizeMm: 50 },
  { label: "1 1/4''", sizeMm: 31.5 },
  { label: "1''", sizeMm: 25 },
  { label: "3/4''", sizeMm: 19 },
  { label: "1/2''", sizeMm: 12.5 },
  { label: "3/8''", sizeMm: 9.5 },
  { label: "#4", sizeMm: 4.75 },
  { label: "#8", sizeMm: 2.36 },
  { label: "#16", sizeMm: 1.18 },
  { label: "#30", sizeMm: 0.6 },
  { label: "#50", sizeMm: 0.3 },
  { label: "#100", sizeMm: 0.15 },
  { label: "#200", sizeMm: 0.075 }
];

/** The elapsed times on the sheet, min. */
export const HYDROMETER_TIMES = [0.5, 1, 2, 3, 4, 8, 15, 30, 60, 120, 240, 400, 600, 1000, 1400];

/** Dynamic viscosity of water, Pa·s (Vogel equation; 1.002 mPa·s at 20 °C). */
export function waterViscosity(temperatureC: number) {
  return 2.414e-5 * 10 ** (247.8 / (temperatureC + 273.15 - 140));
}

/** Density of water, g/cm³ (Kell / Tanaka fit, 0.99821 at 20 °C). */
export function waterDensity(temperatureC: number) {
  const t = temperatureC;
  return (
    0.999974 *
    (1 - ((t - 3.983035) ** 2 * (t + 301.797)) / (522528.9 * (t + 69.34881)))
  );
}

export const hydrometer: GeotechKindDef<HydrometerData, HydrometerResults> = {
  kind: "hydrometer",
  accreditedTestId: "AT-055",
  testName: "Përcaktimi i madhësisë së grimcës (metoda hidrometër)",
  shortName: "Hidrometria",
  reportTitleSq: "TESTI I HIDROMETRISË*",
  reportTitleEn: "GRAIN SIZE ANALYSIS - HYDROMETER TEST*",
  reportCode: "SL-RA-GJ-7.8/1.5",
  reportVersion: "4",
  reportEffectiveDate: "23.06.2021",
  defaultStandard: "BS 1377-2:2022; ASTM D7928-21e1",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({
    sieves: HYDROMETER_SIEVES.map((s) => ({ ...s })),
    dispersantCorrection: -3,
    meniscusCorrection: 0.5,
    temperatureIntercept: -5,
    temperatureSlope: 0.25,
    calibrationIntercept: 16.16,
    calibrationSlope: -0.261,
    readings: HYDROMETER_TIMES.map((timeMin) => ({ timeMin }))
  }),

  derive(data) {
    // Sieve part: individual masses, cumulated from the coarsest sieve down.
    const order = data.sieves
      .map((row, index) => ({ row, index }))
      .sort((a, b) => (b.row.sizeMm ?? -1) - (a.row.sizeMm ?? -1));
    const sieves: HydrometerResults["sieves"] = data.sieves.map(() => ({ sizeMm: undefined, retainedPercent: undefined, passingPercent: undefined }));
    let cumulative = 0;
    for (const { row, index } of order) {
      if (isNum(row.retainedG)) cumulative += row.retainedG;
      const retained = div(row.retainedG ?? 0, data.sieveInitialMassG);
      const passing = div(cumulative, data.sieveInitialMassG);
      sieves[index] = {
        sizeMm: row.sizeMm,
        retainedPercent: isNum(retained) ? retained * 100 : undefined,
        passingPercent: isNum(passing) ? 100 - passing * 100 : undefined
      };
    }
    const sumRetainedG = sum(data.sieves.map((row) => row.retainedG));
    const finesG = sub(data.sieveInitialMassG, sumRetainedG ?? 0);
    const finesRatio = div(finesG, data.sieveInitialMassG);
    const finesPassingPercent = isNum(finesRatio) ? finesRatio * 100 : undefined;

    const gs = data.specificGravity;
    const readings = data.readings.map((r) => {
      const correctedReading = isNum(r.reading) ? r.reading + (data.meniscusCorrection ?? 0) : undefined;
      const temperatureCorrection =
        isNum(r.temperatureC) && isNum(data.temperatureIntercept) && isNum(data.temperatureSlope)
          ? data.temperatureIntercept + data.temperatureSlope * r.temperatureC
          : undefined;
      const effectiveDepthCm =
        isNum(correctedReading) && isNum(data.calibrationIntercept) && isNum(data.calibrationSlope)
          ? data.calibrationIntercept + data.calibrationSlope * correctedReading
          : undefined;
      let diameterMm: Num;
      if (isNum(effectiveDepthCm) && isNum(r.timeMin) && r.timeMin > 0 && isNum(r.temperatureC) && isNum(gs) && effectiveDepthCm > 0) {
        const eta = waterViscosity(r.temperatureC) * 10; // Pa·s → poise (g/cm·s)
        const rho = waterDensity(r.temperatureC);
        const seconds = r.timeMin * 60;
        const dCm = Math.sqrt((18 * eta * effectiveDepthCm) / ((gs - 1) * rho * 981 * seconds));
        diameterMm = dCm * 10;
      }
      const forPercent = isNum(r.reading)
        ? r.reading + (data.meniscusCorrection ?? 0) + (data.dispersantCorrection ?? 0) + (temperatureCorrection ?? 0)
        : undefined;
      const partial =
        isNum(forPercent) && isNum(gs) && gs > 1 && isNum(data.driedMassG) && data.driedMassG > 0
          ? (gs / (gs - 1)) * (forPercent / data.driedMassG) * 100
          : undefined;
      const partialPercent = isNum(partial) ? Math.max(0, partial) : undefined;
      const totalPercent = isNum(partialPercent) ? partialPercent * (isNum(finesPassingPercent) ? finesPassingPercent / 100 : 1) : undefined;
      return { correctedReading, temperatureCorrection, effectiveDepthCm, diameterMm, partialPercent, totalPercent };
    });

    // One curve: sieves above, hydrometer below 0.075 mm.
    const curve = [
      ...sieves.map((s) => ({ sizeMm: s.sizeMm, passingPercent: s.passingPercent })),
      ...readings.map((r) => ({ sizeMm: r.diameterMm, passingPercent: r.totalPercent }))
    ].filter((p) => isNum(p.sizeMm) && isNum(p.passingPercent));
    const finesPercent = isNum(finesPassingPercent) ? finesPassingPercent : passingAt(curve, 0.075);
    const clayPercent = passingAt(curve, 0.002);
    const passing475 = passingAt(curve, 4.75);
    const passing75 = passingAt(curve, 75);
    const points = curve.map((p) => ({ size: p.sizeMm as number, passing: p.passingPercent as number }));

    return {
      sieves,
      sumRetainedG,
      finesG,
      finesPassingPercent,
      readings,
      clayPercent,
      siltPercent: sub(finesPercent, clayPercent),
      finesPercent,
      sandPercent: sub(passing475, finesPercent),
      gravelPercent: sub(passing75, passing475),
      bouldersPercent: isNum(passing75) ? 100 - passing75 : undefined,
      d10: sizeAtPassing(points, 10),
      d30: sizeAtPassing(points, 30),
      d60: sizeAtPassing(points, 60)
    };
  },

  isReady: (_data, r) => r.readings.some((row) => isNum(row.totalPercent) && isNum(row.diameterMm)),

  summary: (_data, r) =>
    isNum(r.finesPercent)
      ? `Argjilë ${fmt(r.clayPercent, 1)} %; Lym ${fmt(r.siltPercent, 1)} %; Rërë ${fmt(r.sandPercent, 1)} %; Zhavorr ${fmt(r.gravelPercent, 1)} %`
      : "Hidrometria: pa rezultat"
};
