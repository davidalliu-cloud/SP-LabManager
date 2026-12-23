"use client";

import type { BulkDensityData, BulkDensityMould, BulkDensityResults } from "@/lib/geotech/kinds/bulk-density";
import { Derived, GField, NumInput, ResultTile, Section, TextInput, td, tdLabel, th, thLeft, updateAt, type GeotechEditorProps } from "../ui";

export function BulkDensityEditor({ data, results, onChange, disabled }: GeotechEditorProps<BulkDensityData, BulkDensityResults>) {
  const set = (patch: Partial<BulkDensityData>) => onChange({ ...data, ...patch });
  const cylinder = data.mould === "cylinder";

  return (
    <Section
      title="Pesha volumore / Bulk density"
      hint="Tri mostra të prera në të njëjtën formë. Vëllimi i formës llogaritet nga përmasat; ρ = (pesha mat. + formë − pesha e formës) / V."
    >
      <div className="grid gap-3 md:grid-cols-5">
        <GField label="Forma / Mould">
          <select className="input" value={data.mould} disabled={disabled} onChange={(event) => set({ mould: event.target.value as BulkDensityMould })}>
            <option value="cylinder">Cilindër / Cylinder</option>
            <option value="rectangular">Drejtkëndore / Rectangular</option>
          </select>
        </GField>
        <GField label="Pesha e formës bosh [g]"><NumInput value={data.mouldMassG} onChange={(mouldMassG) => set({ mouldMassG })} disabled={disabled} /></GField>
        {cylinder ? (
          <GField label="Diametri [cm]"><NumInput value={data.diameterCm} onChange={(diameterCm) => set({ diameterCm })} disabled={disabled} /></GField>
        ) : (
          <>
            <GField label="Gjatësia [cm]"><NumInput value={data.lengthCm} onChange={(lengthCm) => set({ lengthCm })} disabled={disabled} /></GField>
            <GField label="Gjerësia [cm]"><NumInput value={data.widthCm} onChange={(widthCm) => set({ widthCm })} disabled={disabled} /></GField>
          </>
        )}
        <GField label="Lartësia [cm]"><NumInput value={data.heightCm} onChange={(heightCm) => set({ heightCm })} disabled={disabled} /></GField>
        <GField label="Volumi i formës [cm³]"><Derived value={results.volumeCm3} digits={2} /></GField>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={thLeft}>Përshkrimi / Description</th>
              {data.specimens.map((_, index) => <th key={index} className={th}>Mostra {index + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={tdLabel}>Pesha mat. + formës <span className="text-muted">[g]</span></td>
              {data.specimens.map((specimen, index) => (
                <td key={index} className={td}>
                  <NumInput value={specimen.mouldWithSoilG} onChange={(mouldWithSoilG) => set({ specimens: updateAt(data.specimens, index, { mouldWithSoilG }) })} disabled={disabled} />
                </td>
              ))}
            </tr>
            <tr>
              <td className={tdLabel}>Pesha e materialit <span className="text-muted">[g]</span></td>
              {results.specimens.map((r, index) => <td key={index} className={td}><Derived value={r.soilMassG} /></td>)}
            </tr>
            <tr>
              <td className={`${tdLabel} font-semibold`}>Pesha volumore <span className="text-muted">[Mg/m³]</span></td>
              {results.specimens.map((r, index) => <td key={index} className={td}><Derived value={r.density} digits={3} /></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <ResultTile label="Vlera mesatare / Average" value={results.averageDensity} digits={2} unit="Mg/m³" />
        <GField label="Pasiguria në matje / Uncertainty">
          <TextInput value={data.uncertainty} onChange={(uncertainty) => set({ uncertainty })} disabled={disabled} />
        </GField>
      </div>
    </Section>
  );
}
