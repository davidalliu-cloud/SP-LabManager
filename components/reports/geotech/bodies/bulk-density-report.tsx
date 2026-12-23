"use client";

import type { BulkDensityData, BulkDensityResults } from "@/lib/geotech/kinds/bulk-density";
import { fmt, type Num } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/** SL-RA-GJ-7.8/1.2.1 — the results row, then the mould and the three weighings. */
export function BulkDensityReport({ ctx }: { ctx: GeotechReportContext<BulkDensityData, BulkDensityResults> }) {
  const { data, results } = ctx;
  const specimens = [0, 1, 2].map((i) => ({ input: data.specimens[i] ?? {}, result: results.specimens[i] }));
  const cylinder = data.mould === "cylinder";
  const shared = (label: string, unit: string, value: Num, digits: number) => (
    <tr>
      <td className={cell}>{label}</td>
      <td className={`${cell} text-center`}>{unit}</td>
      {[0, 1, 2].map((i) => <td key={i} className={`${cell} text-center`}>{fmt(value, digits)}</td>)}
    </tr>
  );
  const perSpecimen = (label: string, unit: string, values: Num[], digits: number) => (
    <tr>
      <td className={cell}>{label}</td>
      <td className={`${cell} text-center`}>{unit}</td>
      {values.map((value, i) => <td key={i} className={`${cell} text-center`}>{fmt(value, digits)}</td>)}
    </tr>
  );

  return (
    <GeotechReportPage ctx={ctx}>
      <div className="mt-3 text-center text-[8pt] font-bold">
        PËRCAKTIMI I PESHËS VOLUMORE NË DHERA / <span className="italic font-normal">DETERMINATION OF BULK DENSITY</span> [Mg/m³]
      </div>
      <table className="official-table mt-1 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            {[1, 2, 3].map((n) => (
              <th key={n} className={`${headCell} text-center`}>Rezultati i testimit / <span className="font-normal italic">Test result</span> {n}</th>
            ))}
            <th className={`${headCell} text-center`}>Vlera mes. / <span className="font-normal italic">Avg. value</span></th>
            <th className={`${headCell} text-center`}>Pasiguria në matje / <span className="font-normal italic">Measurement uncertainty</span></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            {specimens.map((s, i) => <td key={i} className={`${cell} text-center`}>{fmt(s.result?.density, 2)}</td>)}
            <td className={`${cell} text-center font-bold`}>{fmt(results.averageDensity, 2)}</td>
            <td className={`${cell} text-center`}>{data.uncertainty ? `± ${data.uncertainty}` : "-"}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-3 text-[7pt] font-bold">{cylinder ? "Forma cilindrike / Cylinder mould" : "Forma drejtkëndore / Rectangular mould"}</div>
      <table className="official-table mt-1 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            <th className={headCell}>Përshkrimi / <span className="font-normal italic">Description</span></th>
            <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Units</span></th>
            {[1, 2, 3].map((n) => <th key={n} className={`${headCell} text-center`}>Mostra {n} / <span className="font-normal italic">Sample {n}</span></th>)}
          </tr>
        </thead>
        <tbody>
          {shared("Pesha e formës bosh / Mass of empty mould", "g", data.mouldMassG, 2)}
          {cylinder ? (
            shared("Diametri i formës / Mould diameter", "cm", data.diameterCm, 2)
          ) : (
            <>
              {shared("Gjatësia e formës / Mould length", "cm", data.lengthCm, 2)}
              {shared("Gjerësia e formës / Mould width", "cm", data.widthCm, 2)}
            </>
          )}
          {shared("Lartësia e formës / Mould height", "cm", data.heightCm, 2)}
          {shared("Volumi i formës / Mould volume", "cm³", results.volumeCm3, 2)}
          {perSpecimen("Pesha mat. + formës / Mould + soil", "g", specimens.map((s) => s.input.mouldWithSoilG), 2)}
          {perSpecimen("Pesha volumore / Bulk density", "Mg/m³", specimens.map((s) => s.result?.density), 3)}
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
