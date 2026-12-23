import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { fmt, isNum, linearFit, mean, sub, waterContent, type Num } from "../math";

/**
 * AT-059 — liquid and plastic limits (Atterberg), BS EN ISO 17892-12,
 * ASTM D4318, AASHTO T89/T90. Report SL-RA-GJ-7.8/1.11.
 *
 * Replicates the lab's "Faqe llogaritese": three liquid-limit trials (blows and
 * a moisture tin each) and two plastic-limit threads. The liquid limit is the
 * water content at 25 blows on the flow curve — the straight line of w against
 * log10(blows) through the trials. With the fall cone it is the water content
 * at 20 mm penetration, from w against penetration. PL is the mean of the two
 * threads; PI = LL − PL. The sheet reads LL off its graph, so a reported value
 * may be entered and overrides the fitted one.
 */

export type AtterbergMethod = "casagrande" | "cone";

export interface AtterbergTrial {
  /** Casagrande: number of blows. Cone: penetration, mm. */
  blowsOrPenetration?: number;
  containerG?: number;
  wetWithContainerG?: number;
  dryWithContainerG?: number;
}

export interface AtterbergData {
  method: AtterbergMethod;
  liquidTrials: AtterbergTrial[];
  plasticTrials: AtterbergTrial[];
  /** Jo plastik — the threads could not be rolled; PL and PI print "NP". */
  nonPlastic?: boolean;
  /** LL as reported, read off the graph; overrides the fit when set. */
  reportedLiquidLimit?: number;
  llUncertainty?: string;
  plUncertainty?: string;
}

export interface AtterbergTrialResult {
  wetSoilG: Num;
  drySoilG: Num;
  waterG: Num;
  waterContent: Num;
}

export type PlasticityClass = "CL" | "CH" | "ML" | "MH" | "CL-ML";

export interface AtterbergResults {
  liquid: AtterbergTrialResult[];
  plastic: AtterbergTrialResult[];
  /** Flow curve w = slope·x + intercept, x = log10(blows) (Casagrande) or penetration mm (cone). */
  flowCurve?: { slope: number; intercept: number; r2: number };
  fittedLiquidLimit: Num;
  liquidLimit: Num;
  plasticLimit: Num;
  plasticityIndex: Num;
  nonPlastic: boolean;
  /** PI on the Casagrande A-line at this LL: 0.73·(LL − 20). */
  aLinePi: Num;
  /** Fine-soil group from the plasticity chart (USCS / ASTM D2487). */
  classification?: PlasticityClass;
}

export function aLine(liquidLimit: number) {
  return 0.73 * (liquidLimit - 20);
}

/** Where a fine soil falls on the Casagrande plasticity chart. */
export function plasticityClass(ll: number, pi: number): PlasticityClass {
  const aboveA = pi >= aLine(ll);
  if (ll < 50 && pi >= 4 && pi <= 7 && aboveA) return "CL-ML";
  if (ll < 50) return aboveA && pi > 7 ? "CL" : "ML";
  return aboveA ? "CH" : "MH";
}

export const ATTERBERG_CLASS_LABELS: Record<PlasticityClass, string> = {
  CL: "CL — Argjilë me plasticitet të ulët / Lean clay",
  CH: "CH — Argjilë me plasticitet të lartë / Fat clay",
  ML: "ML — Lym / Silt",
  MH: "MH — Lym elastik / Elastic silt",
  "CL-ML": "CL-ML — Argjilë lymore / Silty clay"
};

function trialResult(t: AtterbergTrial): AtterbergTrialResult {
  const wetSoilG = sub(t.wetWithContainerG, t.containerG);
  const drySoilG = sub(t.dryWithContainerG, t.containerG);
  return { wetSoilG, drySoilG, waterG: sub(wetSoilG, drySoilG), waterContent: waterContent(t.containerG, t.wetWithContainerG, t.dryWithContainerG) };
}

export const atterberg: GeotechKindDef<AtterbergData, AtterbergResults> = {
  kind: "atterberg",
  accreditedTestId: "AT-059",
  testName: "Përcaktimi i limitit të rrjedhshmërisë dhe plasticitetit (kufijtë e Atteberg)",
  shortName: "Kufijtë e Atterberg",
  reportTitleSq: "PËRCAKTIMI I LIMITIT TË RRJEDHSHMËRISË DHE PLASTICITETIT*",
  reportTitleEn: "DETERMINATION OF LIQUID AND PLASTIC LIMITS*",
  reportCode: "SL-RA-GJ-7.8/1.11",
  reportVersion: "5",
  reportEffectiveDate: "07.02.2023",
  defaultStandard: "BS EN ISO 17892-12:2018+A2:2022",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({
    method: "casagrande",
    liquidTrials: [{}, {}, {}],
    plasticTrials: [{}, {}],
    llUncertainty: "0.7",
    plUncertainty: "0.7"
  }),

  derive(data) {
    const liquid = data.liquidTrials.map(trialResult);
    const plastic = data.plasticTrials.map(trialResult);
    const cone = data.method === "cone";

    const points = data.liquidTrials
      .map((t, i) => ({ n: t.blowsOrPenetration, w: liquid[i].waterContent }))
      .filter((p): p is { n: number; w: number } => isNum(p.n) && p.n > 0 && isNum(p.w))
      .map((p) => ({ x: cone ? p.n : Math.log10(p.n), y: p.w }));
    const flowCurve = linearFit(points);
    const target = cone ? 20 : Math.log10(25);
    const fittedLiquidLimit = flowCurve ? flowCurve.slope * target + flowCurve.intercept : undefined;
    const liquidLimit = isNum(data.reportedLiquidLimit) ? data.reportedLiquidLimit : fittedLiquidLimit;

    const nonPlastic = Boolean(data.nonPlastic);
    const plasticLimit = nonPlastic ? undefined : mean(plastic.map((p) => p.waterContent));
    const plasticityIndex = !nonPlastic && isNum(liquidLimit) && isNum(plasticLimit) ? liquidLimit - plasticLimit : undefined;
    const aLinePi = isNum(liquidLimit) ? aLine(liquidLimit) : undefined;
    const classification = isNum(liquidLimit) && isNum(plasticityIndex) ? plasticityClass(liquidLimit, plasticityIndex) : undefined;

    return { liquid, plastic, flowCurve, fittedLiquidLimit, liquidLimit, plasticLimit, plasticityIndex, nonPlastic, aLinePi, classification };
  },

  isReady: (_data, r) => isNum(r.liquidLimit) && (r.nonPlastic || isNum(r.plasticLimit)),

  summary: (_data, r) => {
    if (!isNum(r.liquidLimit)) return "Atterberg: pa rezultat";
    if (r.nonPlastic) return `LL = ${fmt(r.liquidLimit, 1)} %; NP`;
    return `LL = ${fmt(r.liquidLimit, 1)} %; PL = ${fmt(r.plasticLimit, 1)} %; PI = ${fmt(r.plasticityIndex, 1)} %`;
  }
};
