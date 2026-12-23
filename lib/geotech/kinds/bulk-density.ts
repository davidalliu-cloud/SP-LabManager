import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, mean, mul, sub, type Num } from "../math";

/**
 * AT-051 — bulk density of soil, BS EN ISO 17892-2 (linear measurement
 * method). Report SL-RA-GJ-7.8/1.2.1 ("Peshe volumore").
 *
 * The lab's sheet has two mould blocks — rectangular (DREJTKËNDORE) and
 * cylinder (CILINDËR) — and three specimens trimmed into the same mould. The
 * mould is chosen here; its tare and dimensions are shared by the three
 * specimens, as the sheet copies them across.
 */
export type BulkDensityMould = "cylinder" | "rectangular";

export interface BulkDensityData {
  mould: BulkDensityMould;
  /** Pesha e formës bosh, g. */
  mouldMassG?: number;
  /** Cylinder: diameter (the sheet's "Gjerësia"), cm. */
  diameterCm?: number;
  /** Rectangular: length and width, cm. */
  lengthCm?: number;
  widthCm?: number;
  /** Lartësia e formës, cm. */
  heightCm?: number;
  /** Pesha mat + formës, g — one per specimen. */
  specimens: Array<{ mouldWithSoilG?: number }>;
  uncertainty?: string;
}

export interface BulkDensityResults {
  volumeCm3: Num;
  specimens: Array<{ soilMassG: Num; density: Num }>;
  averageDensity: Num;
}

export const bulkDensity: GeotechKindDef<BulkDensityData, BulkDensityResults> = {
  kind: "bulkDensity",
  accreditedTestId: "AT-051",
  testName: "Përcaktimi peshës volumore të dheut",
  shortName: "Pesha volumore",
  reportTitleSq: "PËRCAKTIMI I PESHËS VOLUMORE NË DHERA*",
  reportTitleEn: "DETERMINATION OF BULK DENSITY*",
  reportCode: "SL-RA-GJ-7.8/1.2.1",
  reportVersion: "1",
  reportEffectiveDate: "06.02.2023",
  defaultStandard: "BS EN ISO 17892-2:2014",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({ mould: "cylinder", specimens: [{}, {}, {}], uncertainty: "0.02" }),

  derive(data) {
    // π, not the sheet's 3.14: the sheet understates a cylinder's volume by 0.05 %.
    const volumeCm3 =
      data.mould === "cylinder"
        ? isNum(data.diameterCm) && isNum(data.heightCm)
          ? Math.PI * (data.diameterCm / 2) ** 2 * data.heightCm
          : undefined
        : mul(mul(data.lengthCm, data.widthCm), data.heightCm);
    const specimens = data.specimens.map((s) => {
      const soilMassG = sub(s.mouldWithSoilG, data.mouldMassG);
      return { soilMassG, density: div(soilMassG, volumeCm3) };
    });
    return { volumeCm3, specimens, averageDensity: mean(specimens.map((s) => s.density)) };
  },

  isReady: (_data, results) => isNum(results.averageDensity),

  summary: (_data, results) =>
    isNum(results.averageDensity) ? `ρ = ${fmt(results.averageDensity, 2)} Mg/m³` : "Pesha volumore: pa rezultat"
};
