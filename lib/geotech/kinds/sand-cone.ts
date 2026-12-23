import { FIELD_LOCATION, type GeotechKindDef } from "../kind";
import { div, fmt, isNum, sub, type Num } from "../math";

/**
 * AT-050 — field density by the sand replacement (sand cone) method,
 * AASHTO T 191 / ASTM D1556. Report SL-RA-GJ-7.8/1.1.
 *
 * The lab's sheet keeps one column per hole ("gropa"): the sand jar is weighed
 * before and after, the sand left in the cone is a calibrated constant, and
 * what remains filled the hole. The certificate prints three holes side by
 * side, so a visit with more points issues one certificate per three.
 */
export interface SandConePoint {
  /** Piketa dhe Km / point and chainage, e.g. "PIKA 1". */
  label?: string;
  /** Densiteti i rërës — calibrated bulk density of the sand, g/cm³. */
  sandDensity?: number;
  /** Pesha e rërës në kon — calibrated mass of sand filling the cone, g. */
  sandInConeG?: number;
  /** Pesha fillestare / bidoni para provës, g. */
  jarBeforeG?: number;
  /** Pesha finale / bidoni pas provës, g. */
  jarAfterG?: number;
  /** Pesha e materialit të hequr — wet mass of soil dug from the hole, g. */
  removedMaterialG?: number;
  /** Lagështia e materialit të hequr, %. */
  moisturePercent?: number;
  /** Densiteti maksimal i thatë (Proktor), g/cm³. */
  maxDryDensity?: number;
  /** Lagështia optimale (Proktor), %. */
  optimumMoisture?: number;
  /** Indeksi i kërkuar i kompaktimit, %. Empty prints "-". */
  requiredCompaction?: number;
}

export interface SandConeData {
  points: SandConePoint[];
}

export interface SandConePointResult {
  /** Volume of the cone = sand in cone ÷ sand density, cm³ (the sheet's "Volumi i konit"). */
  coneVolumeCm3: Num;
  /** Sand filling the hole = jar before − sand in cone − jar after, g. */
  sandInHoleG: Num;
  /** Hole volume = sand in hole ÷ sand density, cm³. */
  holeVolumeCm3: Num;
  /** Wet density of the removed material, g/cm³. */
  wetDensity: Num;
  /** Dry density = wet ÷ (1 + w/100), g/cm³. */
  dryDensity: Num;
  /** Compaction = dry density ÷ MDD × 100, %. */
  compaction: Num;
  /** Against the required index, when one was given. */
  passes?: boolean;
}

export interface SandConeResults {
  points: SandConePointResult[];
}

const POINTS_PER_REPORT = 3;

function pointLabel(point: SandConePoint | undefined, index: number) {
  return point?.label?.trim() || `Pika ${index + 1}`;
}

/** The points a certificate covers, by its 0-based index. */
export function sandConeReportPoints(data: SandConeData, groupIndex: number) {
  const start = groupIndex * POINTS_PER_REPORT;
  return data.points.slice(start, start + POINTS_PER_REPORT).map((point, offset) => ({ point, index: start + offset }));
}

export const sandCone: GeotechKindDef<SandConeData, SandConeResults> = {
  kind: "sandCone",
  accreditedTestId: "AT-050",
  testName: "Përcaktimi i densitetit dhe peshës së njehsuar të shtresës së ngjeshur (Koni i rërës)",
  shortName: "Koni i rërës",
  reportTitleSq: "PËRCAKTIMI I DENSITETIT DHE PESHËS SË NJEHSUAR TË SHTRESËS SË NGJESHUR (KONI I RËRËS)*",
  reportTitleEn: "FIELD DENSITY CHECK (SAND REPLACEMENT METHOD)*",
  reportCode: "SL-RA-GJ-7.8/1.1",
  reportVersion: "5",
  reportEffectiveDate: "23.06.2021",
  defaultStandard: "ASTM D1556 / D1556M - 24e1; AASHTO T 191-14 (2022)",
  field: true,
  defaultTestingLocation: FIELD_LOCATION,

  // The lab's calibration constants pre-filled: 1.25 g/cm³ sand, 1275 g in the cone.
  emptyData: () => ({
    points: [1, 2, 3].map((n) => ({ label: `PIKA ${n}`, sandDensity: 1.25, sandInConeG: 1275 }))
  }),

  derive(data) {
    return {
      points: data.points.map((p) => {
        const coneVolumeCm3 = div(p.sandInConeG, p.sandDensity);
        const sandInHoleG = sub(sub(p.jarBeforeG, p.sandInConeG), p.jarAfterG);
        const holeVolumeCm3 = div(sandInHoleG, p.sandDensity);
        const wetDensity = div(p.removedMaterialG, holeVolumeCm3);
        // The sheet's G33: wet / (100 + w) × 100.
        const dryDensity = isNum(wetDensity) && isNum(p.moisturePercent) ? (wetDensity / (100 + p.moisturePercent)) * 100 : undefined;
        const ratio = div(dryDensity, p.maxDryDensity);
        const compaction = isNum(ratio) ? ratio * 100 : undefined;
        const passes = isNum(compaction) && isNum(p.requiredCompaction) ? compaction >= p.requiredCompaction : undefined;
        return { coneVolumeCm3, sandInHoleG, holeVolumeCm3, wetDensity, dryDensity, compaction, passes };
      })
    };
  },

  isReady: (_data, results) => results.points.length > 0 && results.points.some((p) => isNum(p.dryDensity)),

  summary(data, results) {
    const values = results.points.map((p) => p.compaction).filter(isNum);
    const parts = [`${data.points.length} pikë`];
    if (values.length) {
      const min = Math.min(...values);
      const max = Math.max(...values);
      parts.push(min === max ? `Kompaktimi: ${fmt(min, 1)} %` : `Kompaktimi: ${fmt(min, 1)}–${fmt(max, 1)} %`);
    }
    return parts.join("; ");
  },

  reportGroups(data) {
    const labels = data.points.map((point, index) => pointLabel(point, index));
    const groups: string[][] = [];
    for (let i = 0; i < labels.length; i += POINTS_PER_REPORT) groups.push(labels.slice(i, i + POINTS_PER_REPORT));
    return groups;
  }
};
