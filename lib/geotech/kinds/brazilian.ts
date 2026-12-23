import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, mean, sub, type Num } from "../math";

/**
 * AT-060 — indirect tensile strength (Brazilian test) of hydraulically bound
 * mixtures, BS EN 13286-42. Report SL-RA-GJ-7.8/1.13: cylindrical specimens
 * loaded along a diameter, three by default.
 *
 *   Rit = 2·F / (π·H·D)   [N / mm² = MPa]   (EN 13286-42 §8)
 *
 * The lab's Excel sheet computes 2·F / (D·H) — without π — so it prints
 * values π times too high (2.041 MPa where the standard gives 0.650 MPa for
 * F = 18 369 N, D = 150 mm, H = 120 mm). The standard's formula is used here.
 */
export interface BrazilianSpecimen {
  label?: string;
  /** D, mm. */
  diameterMm?: number;
  /** H, mm. */
  lengthMm?: number;
  /** M0 — mass at manufacture, g. */
  massManufactureG?: number;
  /** M1 — mass at test, g. */
  massTestG?: number;
  /** F — maximum force, N. */
  maxForceN?: number;
}

export interface BrazilianData {
  specimens: BrazilianSpecimen[];
  /** METODA E MATURIMIT / METHOD OF CURING. */
  curingMethod?: string;
  /** KUSHTET E MOSTRËS NË KOHËN E TESTIMIT / CONDITION OF SPECIMEN AT TIME OF TEST. */
  specimenCondition?: string;
  /** KOHA E MATURIMIT / AGE OF SPECIMEN, as written (e.g. "28 ditë"). */
  age?: string;
}

export interface BrazilianResults {
  specimens: Array<{ ratio: Num; massChangePercent: Num; tensileStrengthMpa: Num }>;
  averageTensileStrengthMpa: Num;
}

export function indirectTensileStrength(forceN: Num, lengthMm: Num, diameterMm: Num): Num {
  if (!isNum(forceN) || !isNum(lengthMm) || !isNum(diameterMm)) return undefined;
  return div(2 * forceN, Math.PI * lengthMm * diameterMm);
}

export const brazilian: GeotechKindDef<BrazilianData, BrazilianResults> = {
  kind: "brazilian",
  accreditedTestId: "AT-060",
  testName: "Përcaktimi i rezistencës në tërheqje indirekte (Prova braziliane)",
  shortName: "Prova braziliane",
  reportTitleSq: "PËRCAKTIMI I REZISTENCËS NË TËRHEQJE INDIREKTE (PROVA BRAZILIANE)*",
  reportTitleEn: "TEST METHOD FOR THE DETERMINATION OF THE INDIRECT TENSILE STRENGTH OF HYDRAULICALLY BOUND MIXTURES*",
  reportCode: "SL-RA-GJ-7.8/1.13",
  reportVersion: "4",
  reportEffectiveDate: "05.10.2023",
  defaultStandard: "BS EN 13286-42:2003",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({ specimens: [{}, {}, {}] }),

  derive(data) {
    const specimens = data.specimens.map((s) => {
      const change = sub(s.massTestG, s.massManufactureG);
      const pct = div(change, s.massManufactureG);
      return {
        ratio: div(s.lengthMm, s.diameterMm),
        massChangePercent: isNum(pct) ? pct * 100 : undefined,
        tensileStrengthMpa: indirectTensileStrength(s.maxForceN, s.lengthMm, s.diameterMm)
      };
    });
    return { specimens, averageTensileStrengthMpa: mean(specimens.map((s) => s.tensileStrengthMpa)) };
  },

  isReady: (_data, results) => isNum(results.averageTensileStrengthMpa),

  summary: (_data, results) =>
    isNum(results.averageTensileStrengthMpa)
      ? `Rit = ${fmt(results.averageTensileStrengthMpa, 3)} MPa`
      : "Prova braziliane: pa rezultat"
};
