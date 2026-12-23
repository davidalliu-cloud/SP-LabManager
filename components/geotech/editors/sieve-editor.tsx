"use client";

import type { SieveData, SieveResults } from "@/lib/geotech/kinds/sieve";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, td, th, updateAt, type GeotechEditorProps } from "../ui";

export function SieveEditor({ data, results, onChange, disabled }: GeotechEditorProps<SieveData, SieveResults>) {
  const setRow = (index: number, patch: Partial<SieveData["rows"][number]>) => onChange({ ...data, rows: updateAt(data.rows, index, patch) });

  return (
    <>
      <Section
        title="Analiza granulometrike / Sieve analysis"
        hint="Sitat sipas ASTM D6913, nga më e madhja te më e vogla. Shënoni masën mbetëse PROGRESIVE (kumulative) mbi çdo sitë, si në fletën e laboratorit. Kalimi % = 100 − masa progresive / masa e mostrës × 100."
        actions={
          <RowButtons
            count={data.rows.length}
            disabled={disabled}
            addLabel="Shto sitë"
            onAdd={() => onChange({ ...data, rows: [...data.rows, {}] })}
            onRemove={() => onChange({ ...data, rows: data.rows.slice(0, -1) })}
          />
        }
      >
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <GField label="Masa e mostrës para testimit [g]">
            <NumInput value={data.initialMassG} onChange={(initialMassG) => onChange({ ...data, initialMassG })} disabled={disabled} />
          </GField>
          <GField label="Masa në tavë (pan) [g] — opsionale">
            <NumInput value={data.panG} onChange={(panG) => onChange({ ...data, panG })} disabled={disabled} />
          </GField>
          <ResultTile label="Humbja / Loss" value={results.lossG} unit={results.lossPercent !== undefined ? `g (${results.lossPercent.toFixed(2)} %)` : "g"} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={th}>Sita [mm]</th>
                <th className={th}>Masa mbetëse progresive [g]</th>
                <th className={th}>Mbetja progresive [%]</th>
                <th className={th}>Kalimi progresiv [%]</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, index) => (
                <tr key={index}>
                  <td className={td}><NumInput value={row.sizeMm} onChange={(sizeMm) => setRow(index, { sizeMm })} disabled={disabled} ariaLabel={`Sita ${index + 1}`} /></td>
                  <td className={td}><NumInput value={row.cumulativeRetainedG} onChange={(cumulativeRetainedG) => setRow(index, { cumulativeRetainedG })} disabled={disabled} ariaLabel={`Masa mbetëse sita ${index + 1}`} /></td>
                  <td className={td}><Derived value={results.rows[index]?.retainedPercent} /></td>
                  <td className={td}><Derived value={results.rows[index]?.passingPercent} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="Rezultatet / Results">
        <div className="grid gap-3 md:grid-cols-4">
          <ResultTile label="Zhavorr / Gravel (> 4.75 mm)" value={results.gravelPercent} digits={1} unit="%" />
          <ResultTile label="Rërë / Sand (4.75–0.075)" value={results.sandPercent} digits={1} unit="%" />
          <ResultTile label="Pjesë të imta / Fines (< 0.075)" value={results.finesPercent} digits={1} unit="%" />
          <ResultTile label="D10 / D30 / D60 [mm]" value={[results.d10, results.d30, results.d60].map((v) => (v === undefined ? "-" : v.toFixed(3))).join(" / ")} />
          <ResultTile label="Cu = D60/D10" value={results.uniformity} digits={2} />
          <ResultTile label="Cc = D30²/(D10·D60)" value={results.curvature} digits={2} />
        </div>
      </Section>
    </>
  );
}
