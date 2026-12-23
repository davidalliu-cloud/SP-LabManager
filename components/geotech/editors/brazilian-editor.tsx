"use client";

import type { BrazilianData, BrazilianResults, BrazilianSpecimen } from "@/lib/geotech/kinds/brazilian";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, TextInput, td, th, updateAt, type GeotechEditorProps } from "../ui";

export function BrazilianEditor({ data, results, onChange, disabled }: GeotechEditorProps<BrazilianData, BrazilianResults>) {
  const set = (index: number, patch: Partial<BrazilianSpecimen>) => onChange({ ...data, specimens: updateAt(data.specimens, index, patch) });
  const num = (index: number, key: keyof Omit<BrazilianSpecimen, "label">) => (
    <td className={td}>
      <NumInput value={data.specimens[index][key]} onChange={(value) => set(index, { [key]: value })} disabled={disabled} />
    </td>
  );

  return (
    <>
      <Section title="Maturimi / Curing">
        <div className="grid gap-3 md:grid-cols-3">
          <GField label="Metoda e maturimit / Method of curing">
            <TextInput value={data.curingMethod} onChange={(curingMethod) => onChange({ ...data, curingMethod })} disabled={disabled} />
          </GField>
          <GField label="Kushtet e mostrës në kohën e testimit">
            <TextInput value={data.specimenCondition} onChange={(specimenCondition) => onChange({ ...data, specimenCondition })} disabled={disabled} />
          </GField>
          <GField label="Koha e maturimit / Age">
            <TextInput value={data.age} onChange={(age) => onChange({ ...data, age })} disabled={disabled} placeholder="p.sh. 28 ditë" />
          </GField>
        </div>
      </Section>
      <Section
        title="Rezistenca në tërheqje indirekte / Indirect tensile strength"
        hint="Rit = 2·F / (π·H·D) sipas BS EN 13286-42. Raporti H/D dhe ndryshimi i masës (M1 − M0)/M0 llogariten automatikisht."
        actions={
          <RowButtons
            count={data.specimens.length}
            disabled={disabled}
            addLabel="Shto mostër"
            onAdd={() => onChange({ ...data, specimens: [...data.specimens, {}] })}
            onRemove={() => onChange({ ...data, specimens: data.specimens.slice(0, -1) })}
          />
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={th}>Mostra</th>
                <th className={th}>D [mm]</th>
                <th className={th}>H [mm]</th>
                <th className={th}>H/D</th>
                <th className={th}>M0 [g]</th>
                <th className={th}>M1 [g]</th>
                <th className={th}>M1−M0 [%]</th>
                <th className={th}>F [N]</th>
                <th className={th}>Rit [MPa]</th>
              </tr>
            </thead>
            <tbody>
              {data.specimens.map((specimen, index) => {
                const r = results.specimens[index];
                return (
                  <tr key={index}>
                    <td className={td}>
                      <TextInput value={specimen.label} onChange={(label) => set(index, { label })} disabled={disabled} className="h-8 w-20 px-1 text-center" placeholder={String(index + 1)} />
                    </td>
                    {num(index, "diameterMm")}
                    {num(index, "lengthMm")}
                    <td className={td}><Derived value={r?.ratio} digits={2} /></td>
                    {num(index, "massManufactureG")}
                    {num(index, "massTestG")}
                    <td className={td}><Derived value={r?.massChangePercent} digits={2} /></td>
                    {num(index, "maxForceN")}
                    <td className={td}><Derived value={r?.tensileStrengthMpa} digits={3} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <ResultTile label="Rit mesatare / Average" value={results.averageTensileStrengthMpa} digits={3} unit="MPa" />
        </div>
      </Section>
    </>
  );
}
