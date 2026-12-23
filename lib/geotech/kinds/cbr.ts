import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, mul, polyfit, polyval, sub, waterContent, type Num } from "../math";

/**
 * AT-054 — California Bearing Ratio, AASHTO T 193 / ASTM D1883 /
 * BS EN 13286-47. Report SL-RA-GJ-7.8/1.4 ("C.B.R. me 3 pika").
 *
 * Replicates the lab's sheet: three moulds compacted at different blow counts
 * (e.g. 10 / 25 / 56). Per mould: the mould mass and volume, mould + wet soil,
 * a moisture tin, the swell dial before and after the 4-day soak, and the
 * load-ring readings at each penetration depth. Load (kN) = ring reading ×
 * ring factor; CBR at 2.5 mm and 5.0 mm is the load as a percentage of the
 * standard load at that depth, and the mould's CBR is the larger of the two.
 * The three (dry density, CBR) pairs give the CBR at 100 % and 95 % of the
 * Proctor maximum dry density by interpolation — the parabola through the
 * three points, as the sheet's "ESTIMATIONS FOR CBR" block fits it.
 */

/** The sheet's penetration depths, mm. */
export const CBR_PENETRATIONS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 7, 9];

export interface CbrMould {
  blows?: number;
  /** Pesha e fustelës, g. */
  mouldMassG?: number;
  /** Fustela + materiali i lagur, g. */
  mouldWithWetSoilG?: number;
  /** Vëllimi i fustelës, cm³. */
  mouldVolumeCm3?: number;
  containerG?: number;
  wetWithContainerG?: number;
  dryWithContainerG?: number;
  /** Swell dial reading before and after soaking, mm. */
  swellInitialMm?: number;
  swellFinalMm?: number;
  /** Load-ring readings (divisions), one per CBR_PENETRATIONS entry. */
  readings: Array<number | undefined>;
}

export interface CbrData {
  /** kN per load-ring division. */
  ringFactorKnPerDiv?: number;
  /** Standard loads at 2.5 and 5.0 mm, kN. */
  standardLoad25Kn?: number;
  standardLoad50Kn?: number;
  /** Specimen height for the swell percentage, mm. */
  specimenHeightMm?: number;
  /** From the Proctor test on the same soil. */
  maxDryDensity?: number;
  optimumMoisture?: number;
  proctorMethod?: string;
  /** Days soaked. */
  soakDays?: number;
  moulds: CbrMould[];
}

export interface CbrMouldResult {
  /** g/cm³ */
  wetDensity: Num;
  waterContent: Num;
  /** g/cm³ */
  dryDensity: Num;
  /** % of MDD */
  compaction: Num;
  loadsKn: Num[];
  cbr25: Num;
  cbr50: Num;
  cbr: Num;
  swellPercent: Num;
}

export interface CbrResults {
  moulds: CbrMouldResult[];
  /** CBR as a function of dry density, highest power first. */
  curve?: number[];
  cbrAt100: Num;
  cbrAt95: Num;
  maxSwell: Num;
}

export const cbr: GeotechKindDef<CbrData, CbrResults> = {
  kind: "cbr",
  accreditedTestId: "AT-054",
  testName: "Përcaktimi i aftësisë mbajtëse kaliforniane (CBR)",
  shortName: "CBR",
  reportTitleSq: "PËRCAKTIMI I AFTËSISË MBAJTËSE KALIFORNIANE (C.B.R.)*",
  reportTitleEn: "CALIFORNIA BEARING RATIO (C.B.R.)*",
  reportCode: "SL-RA-GJ-7.8/1.4",
  reportVersion: "6",
  reportEffectiveDate: "23.06.2021",
  defaultStandard: "AASHTO T 193-22",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({
    ringFactorKnPerDiv: 0.0218,
    standardLoad25Kn: 13.24,
    standardLoad50Kn: 19.96,
    specimenHeightMm: 116.4,
    soakDays: 4,
    moulds: [10, 25, 56].map((blows) => ({ blows, readings: CBR_PENETRATIONS.map(() => undefined) }))
  }),

  derive(data) {
    const at = (depth: number) => CBR_PENETRATIONS.indexOf(depth);
    const moulds = data.moulds.map((m) => {
      const wetDensity = div(sub(m.mouldWithWetSoilG, m.mouldMassG), m.mouldVolumeCm3);
      const w = waterContent(m.containerG, m.wetWithContainerG, m.dryWithContainerG);
      const dryDensity = isNum(wetDensity) && isNum(w) ? (wetDensity / (100 + w)) * 100 : undefined;
      const compaction = isNum(dryDensity) && isNum(data.maxDryDensity) && data.maxDryDensity > 0 ? (dryDensity / data.maxDryDensity) * 100 : undefined;
      const loadsKn = CBR_PENETRATIONS.map((_, i) => mul(m.readings?.[i], data.ringFactorKnPerDiv));
      const pct = (load: Num, standard: Num) => (isNum(load) && isNum(standard) && standard > 0 ? (load / standard) * 100 : undefined);
      const cbr25 = pct(loadsKn[at(2.5)], data.standardLoad25Kn);
      const cbr50 = pct(loadsKn[at(5)], data.standardLoad50Kn);
      const cbrValue = isNum(cbr25) && isNum(cbr50) ? Math.max(cbr25, cbr50) : isNum(cbr25) ? cbr25 : cbr50;
      const swell = sub(m.swellFinalMm, m.swellInitialMm);
      const swellPercent = isNum(swell) && isNum(data.specimenHeightMm) && data.specimenHeightMm > 0 ? (swell / data.specimenHeightMm) * 100 : undefined;
      return { wetDensity, waterContent: w, dryDensity, compaction, loadsKn, cbr25, cbr50, cbr: cbrValue, swellPercent };
    });

    const points = moulds
      .filter((m) => isNum(m.dryDensity) && isNum(m.cbr))
      .map((m) => ({ x: m.dryDensity as number, y: m.cbr as number }))
      .sort((a, b) => a.x - b.x);
    // Exact parabola through three moulds, straight line through two.
    const curve = points.length >= 3 ? polyfit(points, 2) : points.length === 2 ? polyfit(points, 1) : undefined;
    const cbrAtDensity = (density: Num): Num => (curve && isNum(density) ? polyval(curve, density) : undefined);
    const cbrAt100 = cbrAtDensity(data.maxDryDensity);
    const cbrAt95 = cbrAtDensity(isNum(data.maxDryDensity) ? data.maxDryDensity * 0.95 : undefined);
    const swells = moulds.map((m) => m.swellPercent).filter(isNum);
    return { moulds, curve, cbrAt100, cbrAt95, maxSwell: swells.length ? Math.max(...swells) : undefined };
  },

  isReady: (_data, r) => r.moulds.some((m) => isNum(m.cbr) && isNum(m.dryDensity)),

  summary: (_data, r) => {
    if (isNum(r.cbrAt95) || isNum(r.cbrAt100)) {
      const parts = [];
      if (isNum(r.cbrAt100)) parts.push(`CBR (100% MDD) = ${fmt(r.cbrAt100, 1)} %`);
      if (isNum(r.cbrAt95)) parts.push(`CBR (95% MDD) = ${fmt(r.cbrAt95, 1)} %`);
      if (isNum(r.maxSwell)) parts.push(`fryrja ${fmt(r.maxSwell, 2)} %`);
      return parts.join("; ");
    }
    const values = r.moulds.map((m) => m.cbr).filter(isNum);
    return values.length ? `CBR: ${values.map((v) => fmt(v, 1)).join(" / ")} %` : "CBR: pa rezultat";
  }
};
