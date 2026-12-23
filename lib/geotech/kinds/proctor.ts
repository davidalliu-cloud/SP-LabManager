import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, mul, polyfit, polyval, sub, waterContent, type Num } from "../math";

/**
 * AT-053 — moisture–density relation (Proctor), AASHTO T 99 / T 180,
 * ASTM D698 / D1557, BS EN 13286-2. Report SL-RA-GJ-7.8/1.3.
 *
 * Replicates the lab's "Flete llogaritje" sheet: one mould (empty mass and
 * volume) used for every point; per point the mould + compacted wet soil and a
 * moisture tin. Wet density = (mould + soil − mould) / volume, dry density =
 * wet / (1 + w). OMC and MDD come from the least-squares parabola through the
 * points (the lab's "SQUARE PARABOLA" block) — its vertex. The certificate
 * prints the values the lab reads off the graph, so a rounded reported value
 * may be entered and overrides the fitted one.
 */

export type ProctorMethod =
  | "AASHTO T 99"
  | "AASHTO T 180"
  | "ASTM D698"
  | "ASTM D1557"
  | "BS EN 13286-2 (Standard)"
  | "BS EN 13286-2 (Modified)";

export const PROCTOR_METHODS: Array<{ value: ProctorMethod; label: string; energy: "Standard" | "Modified" }> = [
  { value: "AASHTO T 99", label: "AASHTO T 99 — Proktor standard", energy: "Standard" },
  { value: "AASHTO T 180", label: "AASHTO T 180 — Proktor i modifikuar", energy: "Modified" },
  { value: "ASTM D698", label: "ASTM D698 — Standard effort", energy: "Standard" },
  { value: "ASTM D1557", label: "ASTM D1557 — Modified effort", energy: "Modified" },
  { value: "BS EN 13286-2 (Standard)", label: "BS EN 13286-2 — Proctor standard", energy: "Standard" },
  { value: "BS EN 13286-2 (Modified)", label: "BS EN 13286-2 — Proctor modified", energy: "Modified" }
];

export interface ProctorPoint {
  /** Pesha e fuseles + materiali i lagur, g. */
  mouldWithWetSoilG?: number;
  /** Moisture tin: empty, + wet soil, + dry soil, g. */
  containerG?: number;
  wetWithContainerG?: number;
  dryWithContainerG?: number;
}

export interface ProctorData {
  method: ProctorMethod;
  /** Pesha e fuseles bosh, g. */
  mouldMassG?: number;
  /** Vëllimi i fuseles, cm³. */
  mouldVolumeCm3?: number;
  /** Gs — optional, draws the zero-air-voids line. */
  specificGravity?: number;
  points: ProctorPoint[];
  /** Values as reported (read off the graph); when set they override the fit. */
  reportedOmc?: number;
  /** kg/m³, as the certificate prints it. */
  reportedMddKgM3?: number;
  omcUncertainty?: string;
  mddUncertainty?: string;
}

export interface ProctorPointResult {
  wetSoilG: Num;
  drySoilG: Num;
  waterG: Num;
  waterContent: Num;
  /** g/cm³ */
  wetDensity: Num;
  /** g/cm³ */
  dryDensity: Num;
}

export interface ProctorResults {
  points: ProctorPointResult[];
  /** y = a·w² + b·w + c (dry density g/cm³ vs w %), highest power first. */
  curve?: number[];
  fittedOmc: Num;
  /** g/cm³ */
  fittedMdd: Num;
  /** The values the certificate prints: reported if entered, else fitted. */
  omc: Num;
  /** kg/m³ */
  mddKgM3: Num;
}

export function proctorEnergy(method: ProctorMethod) {
  return PROCTOR_METHODS.find((item) => item.value === method)?.energy ?? "Standard";
}

/** Dry density on the zero-air-voids line at w %, g/cm³ (ρw = 1). */
export function zeroAirVoidsDensity(specificGravity: number, w: number) {
  return specificGravity / (1 + (w / 100) * specificGravity);
}

export const proctor: GeotechKindDef<ProctorData, ProctorResults> = {
  kind: "proctor",
  accreditedTestId: "AT-053",
  testName: "Përcaktimi i densitetit maksimal në varësi të lagështisë optimale (Proktor)",
  shortName: "Proktor",
  reportTitleSq: "PËRCAKTIMI I RAPORTIT DENSITET-LAGËSHTI (PROVA PROCTOR)*",
  reportTitleEn: "DETERMINATION OF MOISTURE-DENSITY RELATION (PROCTOR)*",
  reportCode: "SL-RA-GJ-7.8/1.3",
  reportVersion: "6",
  reportEffectiveDate: "03.04.2023",
  defaultStandard: "AASHTO T 99-22; AASHTO T 180-22",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({
    method: "AASHTO T 180",
    points: [{}, {}, {}, {}, {}],
    omcUncertainty: "0.32",
    mddUncertainty: "10"
  }),

  derive(data) {
    const points = data.points.map((p) => {
      const wetSoilG = sub(p.wetWithContainerG, p.containerG);
      const drySoilG = sub(p.dryWithContainerG, p.containerG);
      const w = waterContent(p.containerG, p.wetWithContainerG, p.dryWithContainerG);
      const wetDensity = div(sub(p.mouldWithWetSoilG, data.mouldMassG), data.mouldVolumeCm3);
      // The sheet's =F16/(100+F15)*100.
      const dryDensity = isNum(wetDensity) && isNum(w) ? (wetDensity / (100 + w)) * 100 : undefined;
      return { wetSoilG, drySoilG, waterG: sub(wetSoilG, drySoilG), waterContent: w, wetDensity, dryDensity };
    });

    const fitPoints = points
      .filter((p) => isNum(p.waterContent) && isNum(p.dryDensity))
      .map((p) => ({ x: p.waterContent as number, y: p.dryDensity as number }));
    const curve = fitPoints.length >= 3 ? polyfit(fitPoints, 2) : undefined;
    let fittedOmc: Num;
    let fittedMdd: Num;
    // A real compaction curve opens downward; anything else is a failed fit
    // (points all on one side of the optimum) and gives no optimum.
    if (curve && curve[0] < 0) {
      fittedOmc = -curve[1] / (2 * curve[0]);
      fittedMdd = polyval(curve, fittedOmc);
    }

    const omc = isNum(data.reportedOmc) ? data.reportedOmc : fittedOmc;
    const mddKgM3 = isNum(data.reportedMddKgM3) ? data.reportedMddKgM3 : mul(fittedMdd, 1000);
    return { points, curve, fittedOmc, fittedMdd, omc, mddKgM3 };
  },

  isReady: (_data, results) => isNum(results.omc) && isNum(results.mddKgM3),

  summary: (_data, results) =>
    isNum(results.omc) && isNum(results.mddKgM3)
      ? `MDD = ${fmt(results.mddKgM3, 0)} kg/m³; OMC = ${fmt(results.omc, 1)} %`
      : "Proktor: pa rezultat"
};
