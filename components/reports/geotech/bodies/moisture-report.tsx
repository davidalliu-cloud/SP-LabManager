"use client";

import type { MoistureData, MoistureResults } from "@/lib/geotech/kinds/moisture";
import { fmt } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/** SL-RA-GJ-7.8/1.2 — results block left, the three weighings right, as the sheet lays them out. */
export function MoistureReport({ ctx }: { ctx: GeotechReportContext<MoistureData, MoistureResults> }) {
  const { data, results } = ctx;
  const specimens = [0, 1, 2].map((i) => ({ input: data.specimens[i] ?? {}, result: results.specimens[i] }));
  const row = (label: string, unit: string, values: Array<number | undefined>) => (
    <tr>
      <td className={cell}>{label}</td>
      <td className={`${cell} text-center`}>{unit}</td>
      {values.map((value, index) => (
        <td key={index} className={`${cell} text-center`}>{fmt(value, 2)}</td>
      ))}
    </tr>
  );

  return (
    <GeotechReportPage ctx={ctx}>
      <div className="mt-3 text-center text-[8pt] font-bold">
        PËRCAKTIMI I PËRMBAJTJES SË LAGËSHTISË NË DHERA / <span className="italic font-normal">DETERMINATION OF WATER CONTENT</span> [%]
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
            {specimens.map((s, index) => (
              <td key={index} className={`${cell} text-center`}>{fmt(s.result?.waterContent, 2)}</td>
            ))}
            <td className={`${cell} text-center font-bold`}>{fmt(results.averageWaterContent, 2)}</td>
            <td className={`${cell} text-center`}>{data.uncertainty ? `± ${data.uncertainty}` : "-"}</td>
          </tr>
        </tbody>
      </table>

      <table className="official-table mt-3 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            <th className={headCell}>Përshkrimi / <span className="font-normal italic">Description</span></th>
            <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Units</span></th>
            {[1, 2, 3].map((n) => (
              <th key={n} className={`${headCell} text-center`}>Mostra {n} / <span className="font-normal italic">Sample {n}</span></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row("Pesha e enës bosh / Mass of container", "g", specimens.map((s) => s.input.containerG))}
          {row("Pesha e enës + mat. i lagur / Container + wet soil", "g", specimens.map((s) => s.input.wetWithContainerG))}
          {row("Pesha e enës + mat. i tharë / Container + dry soil", "g", specimens.map((s) => s.input.dryWithContainerG))}
          {row("Pesha e mat. të lagur / Mass of wet soil", "g", specimens.map((s) => s.result?.wetSoilG))}
          {row("Pesha e mat. të tharë / Mass of dry soil", "g", specimens.map((s) => s.result?.drySoilG))}
          {row("Lagështia / Water content", "%", specimens.map((s) => s.result?.waterContent))}
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
