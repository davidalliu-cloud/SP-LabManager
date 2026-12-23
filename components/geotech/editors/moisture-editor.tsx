"use client";

import type { MoistureData, MoistureResults } from "@/lib/geotech/kinds/moisture";
import { Derived, GField, NumInput, ResultTile, Section, TextInput, td, tdLabel, th, thLeft, updateAt, type GeotechEditorProps } from "../ui";

export function MoistureEditor({ data, results, onChange, disabled }: GeotechEditorProps<MoistureData, MoistureResults>) {
  const set = (index: number, patch: Partial<MoistureData["specimens"][number]>) =>
    onChange({ ...data, specimens: updateAt(data.specimens, index, patch) });

  const inputRow = (label: string, key: keyof MoistureData["specimens"][number]) => (
    <tr>
      <td className={tdLabel}>{label} <span className="text-muted">[g]</span></td>
      {data.specimens.map((specimen, index) => (
        <td key={index} className={td}>
          <NumInput value={specimen[key]} onChange={(value) => set(index, { [key]: value })} disabled={disabled} ariaLabel={`${label} mostra ${index + 1}`} />
        </td>
      ))}
    </tr>
  );

  return (
    <Section
      title="Përmbajtja e lagështisë / Water content"
      hint="Tri mostra, secila e peshuar në tavë para dhe pas tharjes në furrë (105 °C). Lagështia = (P.para − P.pas) / (P.pas − P.tavës) × 100."
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={thLeft}>Përshkrimi / Description</th>
              {data.specimens.map((_, index) => (
                <th key={index} className={th}>Mostra {index + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inputRow("Pesha e enës bosh", "containerG")}
            {inputRow("Pesha e tavës + mat. (para)", "wetWithContainerG")}
            {inputRow("Pesha e tavës + mat. (pas)", "dryWithContainerG")}
            <tr>
              <td className={tdLabel}>Diferenca (P.para − P.tav) <span className="text-muted">[g]</span></td>
              {results.specimens.map((r, index) => <td key={index} className={td}><Derived value={r.wetSoilG} /></td>)}
            </tr>
            <tr>
              <td className={tdLabel}>Diferenca (P.pas − P.tav) <span className="text-muted">[g]</span></td>
              {results.specimens.map((r, index) => <td key={index} className={td}><Derived value={r.drySoilG} /></td>)}
            </tr>
            <tr>
              <td className={`${tdLabel} font-semibold`}>Lagështia <span className="text-muted">[%]</span></td>
              {results.specimens.map((r, index) => <td key={index} className={td}><Derived value={r.waterContent} /></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <ResultTile label="Vlera mesatare / Average" value={results.averageWaterContent} unit="%" />
        <GField label="Pasiguria në matje / Uncertainty">
          <TextInput value={data.uncertainty} onChange={(uncertainty) => onChange({ ...data, uncertainty })} disabled={disabled} />
        </GField>
      </div>
    </Section>
  );
}
