import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, sub, waterContent, type Num } from "../math";

/**
 * AT-062 — one-dimensional consolidation (oedometer), ASTM D2435 /
 * BS EN ISO 17892-5. Report SL-RA-GJ-7.8/1.18: initial and final state of the
 * specimen, the e – log σ' curve, and a time – settlement curve per load step.
 *
 * The specimen is a disc in a ring of diameter D and initial height H0. Each
 * load step records the cumulative settlement ΔH from the start of the test
 * once the step has finished consolidating (and, optionally, settlement against
 * elapsed time during the step). With the dry mass Ms and the particle density
 * Gs the height of solids is fixed:
 *
 *   A  = π·D²/4                 Hs = Ms / (Gs·ρw·A)
 *   e  = (H − Hs) / Hs,  H = H0 − ΔH
 *   S  = w·Gs / e
 *   mv = (e1 − e2) / (1 + e1) / (σ2 − σ1)          [1/kPa → reported m²/MN]
 *   Cc = −Δe / Δlog σ' over the last two loading steps (the virgin line);
 *   Cs = −Δe / Δlog σ' between the first and last unloading steps.
 *
 * Ms is the oven-dry mass of the whole specimen after the test (ring + dry
 * soil − ring). When that weighing is missing it falls back to the initial wet
 * mass / (1 + w0).
 */
export interface OedometerTimeReading {
  timeMin?: number;
  /** Cumulative settlement from the start of the test, mm. */
  settlementMm?: number;
}

export interface OedometerStep {
  /** σ' applied, kPa. */
  pressureKpa?: number;
  /** ΔH at the end of the step, cumulative from the start of the test, mm. */
  settlementMm?: number;
  readings: OedometerTimeReading[];
}

export interface OedometerData {
  ringDiameterMm?: number;
  initialHeightMm?: number;
  /** Gs. */
  specificGravity?: number;
  ringMassG?: number;
  ringWetInitialG?: number;
  ringWetFinalG?: number;
  ringDryFinalG?: number;
  /** Trimmings for the initial water content. */
  w0ContainerG?: number;
  w0WetG?: number;
  w0DryG?: number;
  steps: OedometerStep[];
}

export interface OedometerStepResult {
  pressureKpa: Num;
  heightMm: Num;
  voidRatio: Num;
  /** Coefficient of volume compressibility from the previous step, m²/MN. */
  mvM2PerMn: Num;
  unloading: boolean;
}

export interface OedometerResults {
  areaMm2: Num;
  initialVolumeCm3: Num;
  dryMassG: Num;
  solidsHeightMm: Num;
  initialWaterContent: Num;
  finalWaterContent: Num;
  initialUnitWeight: Num;
  finalUnitWeight: Num;
  initialDryDensity: Num;
  initialVoidRatio: Num;
  finalVoidRatio: Num;
  initialSaturation: Num;
  finalSaturation: Num;
  steps: OedometerStepResult[];
  compressionIndex: Num;
  swellingIndex: Num;
}

export const OEDOMETER_DEFAULT_PRESSURES = [12.5, 25, 50, 100, 200, 400, 800, 200, 50];

export const oedometer: GeotechKindDef<OedometerData, OedometerResults> = {
  kind: "oedometer",
  accreditedTestId: "AT-062",
  testName: "Përcaktimi i konsolidimit një dimensional (Oedometer)",
  shortName: "Oedometer",
  reportTitleSq: "PËRCAKTIMI I KONSOLIDIMIT NJË DIMENSIONAL (OEDOMETER)*",
  reportTitleEn: "ONE-DIMENSIONAL CONSOLIDATION PROPERTIES OF SOILS (OEDOMETER)*",
  reportCode: "SL-RA-GJ-7.8/1.18",
  reportVersion: "2",
  reportEffectiveDate: "23.06.2021",
  defaultStandard: "ASTM D2435 / D2435M - 11(2020); BS EN ISO 17892-5:2017",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({
    ringDiameterMm: 50,
    initialHeightMm: 20,
    steps: OEDOMETER_DEFAULT_PRESSURES.map((pressureKpa) => ({ pressureKpa, readings: [] }))
  }),

  derive(data) {
    const areaMm2 = isNum(data.ringDiameterMm) ? (Math.PI * data.ringDiameterMm ** 2) / 4 : undefined;
    const initialVolumeMm3 = isNum(areaMm2) && isNum(data.initialHeightMm) ? areaMm2 * data.initialHeightMm : undefined;
    const initialVolumeCm3 = isNum(initialVolumeMm3) ? initialVolumeMm3 / 1000 : undefined;
    const wetInitial = sub(data.ringWetInitialG, data.ringMassG);
    const wetFinal = sub(data.ringWetFinalG, data.ringMassG);
    const initialWaterContent = waterContent(data.w0ContainerG, data.w0WetG, data.w0DryG);
    const dryFromFinal = sub(data.ringDryFinalG, data.ringMassG);
    const dryMassG = isNum(dryFromFinal)
      ? dryFromFinal
      : isNum(wetInitial) && isNum(initialWaterContent)
        ? wetInitial / (1 + initialWaterContent / 100)
        : undefined;
    const gs = data.specificGravity;
    // Ms [g] / Gs → cm³ of solids → mm³, spread over the ring area.
    const solidsHeightMm = isNum(dryMassG) && isNum(gs) && gs > 0 && isNum(areaMm2) ? ((dryMassG / gs) * 1000) / areaMm2 : undefined;
    const voidRatioAt = (heightMm: Num) => (isNum(heightMm) && isNum(solidsHeightMm) && solidsHeightMm > 0 ? (heightMm - solidsHeightMm) / solidsHeightMm : undefined);
    const saturation = (w: Num, e: Num) => (isNum(w) && isNum(gs) && isNum(e) && e > 0 ? ((w / 100) * gs) / e * 100 : undefined);

    const initialVoidRatio = voidRatioAt(data.initialHeightMm);

    let maxPressure = -Infinity;
    let previous: { e: number; p: number } | undefined = isNum(initialVoidRatio) ? { e: initialVoidRatio, p: 0 } : undefined;
    const steps: OedometerStepResult[] = data.steps.map((step) => {
      const unloading = isNum(step.pressureKpa) && step.pressureKpa < maxPressure;
      if (isNum(step.pressureKpa)) maxPressure = Math.max(maxPressure, step.pressureKpa);
      const heightMm = isNum(data.initialHeightMm) && isNum(step.settlementMm) ? data.initialHeightMm - step.settlementMm : undefined;
      const voidRatio = voidRatioAt(heightMm);
      let mvM2PerMn: Num;
      if (!unloading && previous && isNum(voidRatio) && isNum(step.pressureKpa) && step.pressureKpa > previous.p) {
        // 1/kPa × 1000 = 1/MPa = m²/MN.
        mvM2PerMn = ((previous.e - voidRatio) / (1 + previous.e) / (step.pressureKpa - previous.p)) * 1000;
      }
      if (isNum(voidRatio) && isNum(step.pressureKpa)) previous = { e: voidRatio, p: step.pressureKpa };
      return { pressureKpa: step.pressureKpa, heightMm, voidRatio, mvM2PerMn, unloading };
    });

    const valid = steps.filter((s) => isNum(s.voidRatio) && isNum(s.pressureKpa) && (s.pressureKpa as number) > 0);
    const loading = valid.filter((s) => !s.unloading);
    const unloadingSteps = valid.filter((s) => s.unloading);
    const slope = (a?: OedometerStepResult, b?: OedometerStepResult): Num => {
      if (!a || !b) return undefined;
      const dLog = Math.log10(b.pressureKpa as number) - Math.log10(a.pressureKpa as number);
      return dLog === 0 ? undefined : Math.abs(((b.voidRatio as number) - (a.voidRatio as number)) / dLog);
    };
    const compressionIndex = loading.length >= 2 ? slope(loading[loading.length - 2], loading[loading.length - 1]) : undefined;
    // Unloading starts from the last loading point (the peak).
    const unloadBranch = unloadingSteps.length ? [loading[loading.length - 1], ...unloadingSteps] : [];
    const swellingIndex = unloadBranch.length >= 2 ? slope(unloadBranch[0], unloadBranch[unloadBranch.length - 1]) : undefined;

    const lastStep = [...steps].reverse().find((s) => isNum(s.heightMm));
    const finalHeight = lastStep?.heightMm;
    const finalVoidRatio = lastStep?.voidRatio;
    const finalWaterContent = isNum(wetFinal) && isNum(dryMassG) && dryMassG > 0 ? ((wetFinal - dryMassG) / dryMassG) * 100 : undefined;
    const finalVolumeCm3 = isNum(areaMm2) && isNum(finalHeight) ? (areaMm2 * finalHeight) / 1000 : undefined;

    return {
      areaMm2,
      initialVolumeCm3,
      dryMassG,
      solidsHeightMm,
      initialWaterContent,
      finalWaterContent,
      initialUnitWeight: div(wetInitial, initialVolumeCm3),
      finalUnitWeight: div(wetFinal, finalVolumeCm3),
      initialDryDensity: div(dryMassG, initialVolumeCm3),
      initialVoidRatio,
      finalVoidRatio,
      initialSaturation: saturation(initialWaterContent, initialVoidRatio),
      finalSaturation: saturation(finalWaterContent, finalVoidRatio),
      steps,
      compressionIndex,
      swellingIndex
    };
  },

  isReady: (_data, results) => isNum(results.initialVoidRatio) && results.steps.some((s) => isNum(s.voidRatio)),

  summary: (_data, results) => {
    if (!isNum(results.initialVoidRatio)) return "Oedometer: pa rezultat";
    const parts = [`e0 = ${fmt(results.initialVoidRatio, 3)}`];
    if (isNum(results.compressionIndex)) parts.push(`Cc = ${fmt(results.compressionIndex, 3)}`);
    if (isNum(results.swellingIndex)) parts.push(`Cs = ${fmt(results.swellingIndex, 3)}`);
    return parts.join("; ");
  }
};
