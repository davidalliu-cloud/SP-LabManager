"use client";

import { PROCTOR_METHODS, type ProctorData, type ProctorMethod, type ProctorPoint, type ProctorResults } from "@/lib/geotech/kinds/proctor";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, TextInput, td, tdLabel, th, thLeft, updateAt, type GeotechEditorProps } from "../ui";

export function ProctorEditor({ data, results, onChange, disabled }: GeotechEditorProps<ProctorData, ProctorResults>) {
  const set = (patch: Partial<ProctorData>) => onChange({ ...data, ...patch });
  const setPoint = (index: number, patch: Partial<ProctorPoint>) => set({ points: updateAt(data.points, index, patch) });

  const inputRow = (label: string, unit: string, key: keyof ProctorPoint) => (
    <tr>
      <td className={tdLabel}>{label} <span className="text-muted">[{unit}]</span></td>
      {data.points.map((point, index) => (
        <td key={index} className={td}>
          <NumInput value={point[key]} onChange={(value) => setPoint(index, { [key]: value })} disabled={disabled} ariaLabel={`${label} pika ${index + 1}`} />
        </td>
      ))}
    </tr>
  );
  const derivedRow = (label: string, unit: string, pick: (r: ProctorResults["points"][number]) => number | undefined, digits = 2, bold = false) => (
    <tr>
      <td className={`${tdLabel} ${bold ? "font-semibold" : ""}`}>{label} <span className="text-muted">[{unit}]</span></td>
      {results.points.map((r, index) => (
        <td key={index} className={td}><Derived value={pick(r)} digits={digits} /></td>
      ))}
    </tr>
  );

  return (
    <>
      <Section title="Metoda dhe fustela / Method and mould" hint="Pesha dhe vëllimi i fustelës janë të njëjta për të gjitha pikat, si në fletën e llogaritjes.">
        <div className="grid gap-4 md:grid-cols-3">
          <GField label="Metoda e testimit / Test method">
            <select className="input" value={data.method} disabled={disabled} onChange={(event) => set({ method: event.target.value as ProctorMethod })}>
              {PROCTOR_METHODS.map((method) => (
                <option key={method.value} value={method.value}>{method.label}</option>
              ))}
            </select>
          </GField>
          <GField label="Pesha e fustelës bosh [g]"><NumInput className="h-10" value={data.mouldMassG} onChange={(mouldMassG) => set({ mouldMassG })} disabled={disabled} /></GField>
          <GField label="Vëllimi i fustelës [cm³]"><NumInput className="h-10" value={data.mouldVolumeCm3} onChange={(mouldVolumeCm3) => set({ mouldVolumeCm3 })} disabled={disabled} /></GField>
          <GField label="Pesha specifike Gs (opsionale, për vijën ZAV)"><NumInput className="h-10" value={data.specificGravity} onChange={(specificGravity) => set({ specificGravity })} disabled={disabled} /></GField>
        </div>
      </Section>

      <Section
        title="Pikat e ngjeshjes / Compaction points"
        hint="Densiteti i lagur = (fustela + materiali − fustela) / vëllimi; densiteti i thatë = i lagur / (1 + w). OMC dhe MDD nga parabola e katrorëve më të vegjël (kulmi i saj)."
        actions={
          <RowButtons
            count={data.points.length}
            min={3}
            disabled={disabled}
            addLabel="Shto pikë"
            onAdd={() => set({ points: [...data.points, {}] })}
            onRemove={() => set({ points: data.points.slice(0, -1) })}
          />
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={thLeft}>Përshkrimi</th>
                {data.points.map((_, index) => <th key={index} className={th}>Mostra {index + 1}</th>)}
              </tr>
            </thead>
            <tbody>
              {inputRow("Fustela + materiali i lagur", "g", "mouldWithWetSoilG")}
              {inputRow("Pesha e enës bosh", "g", "containerG")}
              {inputRow("Ena + materiali i lagur", "g", "wetWithContainerG")}
              {inputRow("Ena + materiali pas tharjes", "g", "dryWithContainerG")}
              {derivedRow("Pesha e materialit të lagur", "g", (r) => r.wetSoilG)}
              {derivedRow("Pesha e materialit të thatë", "g", (r) => r.drySoilG)}
              {derivedRow("Pesha e ujit", "g", (r) => r.waterG)}
              {derivedRow("Përmbajtja e lagështisë", "%", (r) => r.waterContent, 2, true)}
              {derivedRow("Densiteti i lagur", "g/cm³", (r) => r.wetDensity, 3)}
              {derivedRow("Densiteti i thatë", "g/cm³", (r) => r.dryDensity, 3, true)}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <ResultTile label="OMC nga kurba" value={results.fittedOmc} digits={2} unit="%" />
          <ResultTile label="MDD nga kurba" value={results.fittedMdd !== undefined ? results.fittedMdd * 1000 : undefined} digits={0} unit="kg/m³" />
          <ResultTile label="OMC në raport" value={results.omc} digits={1} unit="%" />
          <ResultTile label="MDD në raport" value={results.mddKgM3} digits={0} unit="kg/m³" />
        </div>
      </Section>

      <Section title="Rezultati i raportuar / Reported result" hint="Lëreni bosh për të raportuar vlerat e kurbës. Plotësojeni kur vlera lexohet nga grafiku dhe rrumbullakohet.">
        <div className="grid gap-4 md:grid-cols-4">
          <GField label="OMC e raportuar [%]"><NumInput className="h-10" value={data.reportedOmc} onChange={(reportedOmc) => set({ reportedOmc })} disabled={disabled} /></GField>
          <GField label="MDD e raportuar [kg/m³]"><NumInput className="h-10" value={data.reportedMddKgM3} onChange={(reportedMddKgM3) => set({ reportedMddKgM3 })} disabled={disabled} /></GField>
          <GField label="Pasiguria OMC [%]"><TextInput value={data.omcUncertainty} onChange={(omcUncertainty) => set({ omcUncertainty })} disabled={disabled} /></GField>
          <GField label="Pasiguria MDD [kg/m³]"><TextInput value={data.mddUncertainty} onChange={(mddUncertainty) => set({ mddUncertainty })} disabled={disabled} /></GField>
        </div>
      </Section>
    </>
  );
}
