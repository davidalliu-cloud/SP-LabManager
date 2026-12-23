"use client";

import { sandConeReportPoints, type SandConeData, type SandConeResults } from "@/lib/geotech/kinds/sand-cone";
import { fmt, type Num } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/**
 * SL-RA-GJ-7.8/1.1 — fifteen numbered rows, one "Test result" column per hole,
 * three holes per certificate. A certificate with fewer than three holes keeps
 * the empty columns, as the paper form does.
 */
export function SandConeReport({ ctx }: { ctx: GeotechReportContext<SandConeData, SandConeResults> }) {
  const { data, results, groupIndex } = ctx;
  const chosen = sandConeReportPoints(data, groupIndex);
  const columns = [0, 1, 2].map((slot) => {
    const entry = chosen[slot];
    return entry ? { point: entry.point, result: results.points[entry.index] } : undefined;
  });

  const numRow = (no: number, sq: string, en: string, unit: string, pick: (c: NonNullable<(typeof columns)[number]>) => Num, digits: number, bold = false) => (
    <tr className={bold ? "font-bold" : ""}>
      <td className={`${cell} text-center`}>{no}</td>
      <td className={cell}>{sq} / <span className="italic">{en}</span></td>
      <td className={`${cell} text-center`}>{unit}</td>
      {columns.map((column, index) => (
        <td key={index} className={`${cell} text-center`}>{column ? fmt(pick(column), digits) : ""}</td>
      ))}
    </tr>
  );

  return (
    <GeotechReportPage ctx={ctx}>
      <table className="official-table mt-3 w-full border-collapse text-[7.5pt]">
        <thead>
          <tr>
            <th className={`${headCell} w-8 text-center`}>Nr.<br /><span className="font-normal italic">No.</span></th>
            <th className={headCell}>Përshkrimi / <span className="font-normal italic">Description</span></th>
            <th className={`${headCell} text-center`}>Njësia<br /><span className="font-normal italic">Unit</span></th>
            {[1, 2, 3].map((n) => (
              <th key={n} className={`${headCell} text-center`}>Rezultati i testimit<br /><span className="font-normal italic">Test result</span> {n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`${cell} text-center`}>1</td>
            <td className={cell}>Piketa dhe Km / <span className="italic">Points and Km</span></td>
            <td className={`${cell} text-center`}>-</td>
            {columns.map((column, index) => <td key={index} className={`${cell} text-center font-semibold`}>{column?.point.label ?? ""}</td>)}
          </tr>
          {numRow(2, "Densiteti i rërës", "Bulk density of sand", "g/cm³", (c) => c.point.sandDensity, 2)}
          {numRow(3, "Volumi i konit", "Volume of cone", "cm³", (c) => c.result?.coneVolumeCm3, 0)}
          {numRow(4, "Pesha fillestare", "Initial weight of jar", "g", (c) => c.point.jarBeforeG, 1)}
          {numRow(5, "Pesha finale", "Final weight of jar", "g", (c) => c.point.jarAfterG, 1)}
          {numRow(6, "Pesha e rërës në gropë", "Weight of sand filling the hole", "g", (c) => c.result?.sandInHoleG, 1)}
          {numRow(7, "Volumi i gropës", "Volume of test hole", "cm³", (c) => c.result?.holeVolumeCm3, 1)}
          {numRow(8, "Pesha e materialit të hequr", "Weight of replaced material", "g", (c) => c.point.removedMaterialG, 1)}
          {numRow(9, "Densiteti i materialit të hequr", "Wet density of replaced material", "g/cm³", (c) => c.result?.wetDensity, 3)}
          {numRow(10, "Lagështia e materialit të hequr", "Moisture content of replaced material", "%", (c) => c.point.moisturePercent, 2)}
          {numRow(11, "Densiteti i thatë i materialit të hequr", "Dry density of replaced material", "g/cm³", (c) => c.result?.dryDensity, 3)}
          {numRow(12, "Densiteti maksimal i thatë", "Maximum dry density", "g/cm³", (c) => c.point.maxDryDensity, 3)}
          {numRow(13, "Lagështia optimale", "Optimum moisture content", "%", (c) => c.point.optimumMoisture, 1)}
          {numRow(14, "Indeksi i kërkuar i kompaktimit", "Required compaction index", "%", (c) => c.point.requiredCompaction, 0)}
          {numRow(15, "Indeksi i kompaktimit", "Compaction index", "%", (c) => c.result?.compaction, 1, true)}
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
