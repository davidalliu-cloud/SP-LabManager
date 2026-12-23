import { LAB_LOCATION_01A, type GeotechKindDef } from "../kind";
import { fmt, isNum, mean, sub, waterContent, type Num } from "../math";

/**
 * AT-052 — natural water content of soil, BS EN ISO 17892-1.
 * Report SL-RA-GJ-7.8/1.2 (the lab's "Water content" sheet): three specimens,
 * each weighed in its tray before and after oven-drying.
 */
export interface MoistureSpecimen {
  containerG?: number;
  wetWithContainerG?: number;
  dryWithContainerG?: number;
}

export interface MoistureData {
  specimens: MoistureSpecimen[];
  /** Pasiguria në matje — printed as entered, e.g. "0.35". */
  uncertainty?: string;
}

export interface MoistureResults {
  specimens: Array<{ wetSoilG: Num; drySoilG: Num; waterContent: Num }>;
  averageWaterContent: Num;
}

export const moisture: GeotechKindDef<MoistureData, MoistureResults> = {
  kind: "moisture",
  accreditedTestId: "AT-052",
  testName: "Përcaktimi i lagështisë natyrale e dheut",
  shortName: "Lagështia natyrale",
  reportTitleSq: "PËRCAKTIMI I PËRMBAJTJES SË LAGËSHTISË NË DHERA*",
  reportTitleEn: "DETERMINATION OF WATER CONTENT*",
  reportCode: "SL-RA-GJ-7.8/1.2",
  reportVersion: "5",
  reportEffectiveDate: "06.02.2023",
  defaultStandard: "BS EN ISO 17892-1:2014+A1:2022",
  field: false,
  defaultTestingLocation: LAB_LOCATION_01A,

  emptyData: () => ({ specimens: [{}, {}, {}], uncertainty: "0.35" }),

  derive(data) {
    const specimens = data.specimens.map((s) => ({
      // The sheet's "Diferenca (P.para − p.tav)" and "(P.pas − p.tav)".
      wetSoilG: sub(s.wetWithContainerG, s.containerG),
      drySoilG: sub(s.dryWithContainerG, s.containerG),
      waterContent: waterContent(s.containerG, s.wetWithContainerG, s.dryWithContainerG)
    }));
    return { specimens, averageWaterContent: mean(specimens.map((s) => s.waterContent)) };
  },

  isReady: (_data, results) => isNum(results.averageWaterContent),

  summary: (_data, results) =>
    isNum(results.averageWaterContent) ? `w = ${fmt(results.averageWaterContent, 2)} %` : "Lagështia: pa rezultat"
};
