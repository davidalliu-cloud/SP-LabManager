import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { fmt, isNum, linearFit, type Num } from "../math";

/**
 * AT-058 — shear strength of soil in the direct shear box,
 * BS EN ISO 17892-8 / 17892-9. Report SL-RA-GJ-7.8/1.8 ("Direct Shear").
 *
 * The lab's sheet holds three specimens, each consolidated under its own normal
 * stress σv and sheared at a constant rate. For each it records the specimen
 * (cross-section A, height before and after, bulk density, velocity) and the
 * shear curve (displacement Sh against shear stress τ). Derived here:
 *   τf   — the peak of the curve (or the value entered when no curve is kept)
 *   Sh   — the displacement at that peak
 *   c′, φ′ — the Mohr-Coulomb envelope τf = c′ + σv·tan φ′, a least-squares
 *            line through the (σv, τf) points. The sheet's example
 *            (56/31.4, 150/70.3, 250/103.5 kPa) gives c′ = 12.0 kPa and
 *            φ′ = 20.4°; the sheet prints 12 kPa and 21° (read off its chart),
 *            hence the override fields.
 */
export interface DirectShearReading {
  displacementMm?: number;
  shearStressKPa?: number;
}

export interface DirectShearSpecimen {
  /** σv — normal stress, kPa. */
  normalStressKPa?: number;
  /** A — cross section, cm² (36 for the 60 × 60 mm box). */
  areaCm2?: number;
  /** Ho — height before test, mm. */
  heightBeforeMm?: number;
  /** γn — bulk density, g/cm³. */
  bulkDensity?: number;
  /** H — height after test, mm. */
  heightAfterMm?: number;
  /** V — shear rate as the sheet records it ("mic"). */
  velocity?: number;
  /** τf entered directly; used only when the curve below is empty. */
  peakShearStressKPa?: number;
  /** Sh at τf, entered directly; used only when the curve below is empty. */
  peakDisplacementMm?: number;
  readings: DirectShearReading[];
}

export interface DirectShearData {
  specimens: DirectShearSpecimen[];
  /**
   * c′ and φ′ as the lab chooses to report them. When empty, the fitted
   * values below print instead.
   */
  cohesionOverrideKPa?: number;
  frictionAngleOverrideDeg?: number;
}

export interface DirectShearResults {
  specimens: Array<{ peakShearStressKPa: Num; peakDisplacementMm: Num }>;
  /** Fitted c′, kPa. */
  cohesionKPa: Num;
  /** Fitted φ′, degrees. */
  frictionAngleDeg: Num;
  r2: Num;
  /** What the certificate prints: the override where given, else the fit. */
  reportedCohesionKPa: Num;
  reportedFrictionAngleDeg: Num;
}

const emptySpecimen = (normalStressKPa?: number): DirectShearSpecimen => ({
  normalStressKPa,
  areaCm2: 36,
  readings: Array.from({ length: 10 }, () => ({}))
});

export const directShear: GeotechKindDef<DirectShearData, DirectShearResults> = {
  kind: "directShear",
  accreditedTestId: "AT-058",
  testName: "Përcaktimi i rezistencës në prerje e dherave (Direct shear)",
  shortName: "Prerja direkte",
  reportTitleSq: "PËRCAKTIMI I REZISTENCËS NË PRERJE TË DHERAVE*",
  reportTitleEn: "DIRECT SHEAR TEST*",
  reportCode: "SL-RA-GJ-7.8/1.8",
  reportVersion: "4",
  reportEffectiveDate: "23.06.2021",
  defaultStandard: "BS EN ISO 17892-8:2018; BS EN ISO 17892-9:2018",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({ specimens: [emptySpecimen(), emptySpecimen(), emptySpecimen()] }),

  derive(data) {
    const specimens = data.specimens.map((s) => {
      const curve = s.readings.filter(
        (r): r is { displacementMm: number; shearStressKPa: number } => isNum(r.displacementMm) && isNum(r.shearStressKPa)
      );
      if (!curve.length) return { peakShearStressKPa: s.peakShearStressKPa, peakDisplacementMm: s.peakDisplacementMm };
      // The first point reaching the maximum: on a plateau the peak is where it was first reached.
      const peak = curve.reduce((best, r) => (r.shearStressKPa > best.shearStressKPa ? r : best), curve[0]);
      return { peakShearStressKPa: peak.shearStressKPa, peakDisplacementMm: peak.displacementMm };
    });
    const points = data.specimens
      .map((s, i) => ({ x: s.normalStressKPa, y: specimens[i].peakShearStressKPa }))
      .filter((p): p is { x: number; y: number } => isNum(p.x) && isNum(p.y));
    const fit = points.length >= 2 ? linearFit(points) : undefined;
    const cohesionKPa = fit?.intercept;
    const frictionAngleDeg = fit ? (Math.atan(fit.slope) * 180) / Math.PI : undefined;
    return {
      specimens,
      cohesionKPa,
      frictionAngleDeg,
      r2: fit?.r2,
      reportedCohesionKPa: isNum(data.cohesionOverrideKPa) ? data.cohesionOverrideKPa : cohesionKPa,
      reportedFrictionAngleDeg: isNum(data.frictionAngleOverrideDeg) ? data.frictionAngleOverrideDeg : frictionAngleDeg
    };
  },

  isReady: (_data, r) => isNum(r.reportedCohesionKPa) && isNum(r.reportedFrictionAngleDeg),

  summary: (_data, r) =>
    isNum(r.reportedFrictionAngleDeg)
      ? `c′ = ${fmt(r.reportedCohesionKPa, 1)} kPa; φ′ = ${fmt(r.reportedFrictionAngleDeg, 1)}°`
      : "Prerja direkte: pa rezultat"
};
