import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { fmt, isNum, mean, type Num } from "../math";

/**
 * AT-063 — undrained shear strength of natural cohesive soil with the portable
 * shear vane (Shizometer), cross-checked with the pocket penetrometer, and the
 * soil's consistency class. Report SL-RA-GJ-7.8/1.19, BS EN ISO 17892-8 in the
 * scope (the form's header still names 17892-7).
 *
 * Several readings of each instrument are averaged. The vane reads shear
 * strength directly, on a N/cm² or kg/cm² scale depending on the head used;
 * the pocket penetrometer reads unconfined compressive strength qu in kg/cm²,
 * so its undrained shear strength is qu / 2.
 *
 * Units: 1 N/cm² = 10 kPa; 1 kg/cm² = 98.0665 kPa.
 *
 * Consistency from undrained shear strength cu, BS EN ISO 14688-2:2018
 * Table 5:
 *   cu < 10 kPa      very soft / shumë e butë
 *   10 – 20 kPa      soft / e butë
 *   20 – 40 kPa      firm / mesatarisht e fortë
 *   40 – 75 kPa      stiff / e fortë
 *   75 – 150 kPa     very stiff / shumë e fortë
 *   > 150 kPa        hard / e ngurtë
 * The vane governs; the penetrometer's qu/2 is used only when no vane reading
 * was taken.
 */
export type VaneUnit = "N/cm2" | "kg/cm2";

export interface VaneData {
  vaneUnit: VaneUnit;
  /** Vane readings, in vaneUnit. */
  vaneReadings: Num[];
  /** Pocket penetrometer readings qu, kg/cm². */
  penetrometerReadings: Num[];
}

export interface VaneResults {
  vaneMean: Num;
  /** cu from the vane, kPa. */
  vaneCuKpa: Num;
  /** Mean penetrometer qu, kg/cm². */
  penetrometerMean: Num;
  penetrometerQuKpa: Num;
  /** qu / 2, kPa. */
  penetrometerCuKpa: Num;
  /** The cu the classification uses, kPa. */
  cuKpa: Num;
  consistencySq?: string;
  consistencyEn?: string;
}

export const KPA_PER_N_CM2 = 10;
export const KPA_PER_KG_CM2 = 98.0665;

export function consistencyFromCu(cuKpa: Num): { sq: string; en: string } | undefined {
  if (!isNum(cuKpa)) return undefined;
  if (cuKpa < 10) return { sq: "Shumë e butë", en: "Very soft" };
  if (cuKpa < 20) return { sq: "E butë", en: "Soft" };
  if (cuKpa < 40) return { sq: "Mesatarisht e fortë", en: "Firm" };
  if (cuKpa < 75) return { sq: "E fortë", en: "Stiff" };
  if (cuKpa <= 150) return { sq: "Shumë e fortë", en: "Very stiff" };
  return { sq: "E ngurtë", en: "Hard" };
}

export const vane: GeotechKindDef<VaneData, VaneResults> = {
  kind: "vane",
  accreditedTestId: "AT-063",
  testName: "Përcaktimi i rezistencës në prerje të dherave koheziv natyral (Shizometer-Vane portabël)",
  shortName: "Vane portabël",
  reportTitleSq: "PËRCAKTIMI I REZISTENCËS NË PRERJE TË DHERAVE KOHEZIVE NATYRALE DHE KLASIFIKIMI I TYRE*",
  reportTitleEn: "SHEAR STRENGTH TESTS (TOTAL STRESS). CLASSIFICATION*",
  reportCode: "SL-RA-GJ-7.8/1.19",
  reportVersion: "3",
  reportEffectiveDate: "23.06.2021",
  defaultStandard: "BS EN ISO 17892-8:2018",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({ vaneUnit: "N/cm2", vaneReadings: [undefined, undefined, undefined], penetrometerReadings: [undefined, undefined, undefined] }),

  derive(data) {
    const vaneMean = mean(data.vaneReadings);
    const factor = data.vaneUnit === "kg/cm2" ? KPA_PER_KG_CM2 : KPA_PER_N_CM2;
    const vaneCuKpa = isNum(vaneMean) ? vaneMean * factor : undefined;
    const penetrometerMean = mean(data.penetrometerReadings);
    const penetrometerQuKpa = isNum(penetrometerMean) ? penetrometerMean * KPA_PER_KG_CM2 : undefined;
    const penetrometerCuKpa = isNum(penetrometerQuKpa) ? penetrometerQuKpa / 2 : undefined;
    const cuKpa = isNum(vaneCuKpa) ? vaneCuKpa : penetrometerCuKpa;
    const consistency = consistencyFromCu(cuKpa);
    return {
      vaneMean,
      vaneCuKpa,
      penetrometerMean,
      penetrometerQuKpa,
      penetrometerCuKpa,
      cuKpa,
      consistencySq: consistency?.sq,
      consistencyEn: consistency?.en
    };
  },

  isReady: (_data, results) => isNum(results.cuKpa),

  summary: (_data, results) =>
    isNum(results.cuKpa) ? `cu = ${fmt(results.cuKpa, 1)} kPa; ${results.consistencySq}` : "Vane: pa rezultat"
};
