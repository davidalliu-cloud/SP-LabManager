"use client";

import { CBR_PENETRATIONS, type CbrData, type CbrMould, type CbrResults } from "@/lib/geotech/kinds/cbr";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, TextInput, td, tdLabel, th, thLeft, updateAt, type GeotechEditorProps } from "../ui";

export function CbrEditor({ data, results, onChange, disabled }: GeotechEditorProps<CbrData, CbrResults>) {
  const set = (patch: Partial<CbrData>) => onChange({ ...data, ...patch });
  const setMould = (index: number, patch: Partial<CbrMould>) => set({ moulds: updateAt(data.moulds, index, patch) });
  const setReading = (mould: number, row: number, value: number | undefined) => {
    const readings = CBR_PENETRATIONS.map((_, i) => data.moulds[mould].readings?.[i]);
    readings[row] = value;
    setMould(mould, { readings });
  };

  const inputRow = (label: string, unit: string, key: Exclude<keyof CbrMould, "readings">) => (
    <tr>
      <td className={tdLabel}>{label} <span className="text-muted">[{unit}]</span></td>
      {data.moulds.map((mould, index) => (
        <td key={index} className={td}>
          <NumInput value={mould[key]} onChange={(value) => setMould(index, { [key]: value })} disabled={disabled} ariaLabel={`${label} fustela ${index + 1}`} />
        </td>
      ))}
    </tr>
  );
  const derivedRow = (label: string, pick: (r: CbrResults["moulds"][number]) => number | undefined, digits = 2, bold = false, span = 1) => (
    <tr>
      <td className={`${tdLabel} ${bold ? "font-semibold" : ""}`}>{label}</td>
      {results.moulds.map((r, index) => <td key={index} className={td} colSpan={span}><Derived value={pick(r)} digits={digits} /></td>)}
    </tr>
  );

  return (
    <>
      <Section title="Parametrat e provës / Test parameters" hint="MDD dhe OMC merren nga prova Proktor e të njëjtit material; nevojiten për CBR në 95% dhe 100% të MDD.">
        <div className="grid gap-4 md:grid-cols-4">
          <GField label="Faktori i unazës [kN/ndarje]"><NumInput className="h-10" value={data.ringFactorKnPerDiv} onChange={(ringFactorKnPerDiv) => set({ ringFactorKnPerDiv })} disabled={disabled} /></GField>
          <GField label="Ngarkesa standarde 2.5 mm [kN]"><NumInput className="h-10" value={data.standardLoad25Kn} onChange={(standardLoad25Kn) => set({ standardLoad25Kn })} disabled={disabled} /></GField>
          <GField label="Ngarkesa standarde 5.0 mm [kN]"><NumInput className="h-10" value={data.standardLoad50Kn} onChange={(standardLoad50Kn) => set({ standardLoad50Kn })} disabled={disabled} /></GField>
          <GField label="Lartësia e mostrës [mm]"><NumInput className="h-10" value={data.specimenHeightMm} onChange={(specimenHeightMm) => set({ specimenHeightMm })} disabled={disabled} /></GField>
          <GField label="MDD nga Proktori [g/cm³]"><NumInput className="h-10" value={data.maxDryDensity} onChange={(maxDryDensity) => set({ maxDryDensity })} disabled={disabled} /></GField>
          <GField label="OMC nga Proktori [%]"><NumInput className="h-10" value={data.optimumMoisture} onChange={(optimumMoisture) => set({ optimumMoisture })} disabled={disabled} /></GField>
          <GField label="Proktori / metoda"><TextInput value={data.proctorMethod} onChange={(proctorMethod) => set({ proctorMethod })} disabled={disabled} placeholder="p.sh. Proktor i modifikuar" /></GField>
          <GField label="Ditë në ujë"><NumInput className="h-10" value={data.soakDays} onChange={(soakDays) => set({ soakDays })} disabled={disabled} /></GField>
        </div>
      </Section>

      <Section
        title="Fustelat / Moulds"
        hint="Densiteti i lagur = (fustela + mat. − fustela) / vëllimi; densiteti i thatë = i lagur / (1 + w). Fryrja = (leximi pas − leximi para) / lartësia × 100."
        actions={
          <RowButtons
            count={data.moulds.length}
            min={1}
            disabled={disabled}
            addLabel="Shto fustelë"
            onAdd={() => set({ moulds: [...data.moulds, { readings: CBR_PENETRATIONS.map(() => undefined) }] })}
            onRemove={() => set({ moulds: data.moulds.slice(0, -1) })}
          />
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={thLeft}>Përshkrimi</th>
                {data.moulds.map((_, index) => <th key={index} className={th}>Fustela {index + 1}</th>)}
              </tr>
            </thead>
            <tbody>
              {inputRow("Nr. i goditjeve", "n°", "blows")}
              {inputRow("Pesha e fustelës", "g", "mouldMassG")}
              {inputRow("Fustela + materiali i lagur", "g", "mouldWithWetSoilG")}
              {inputRow("Vëllimi i fustelës", "cm³", "mouldVolumeCm3")}
              {inputRow("Pesha e enës bosh", "g", "containerG")}
              {inputRow("Ena + materiali i lagur", "g", "wetWithContainerG")}
              {inputRow("Ena + materiali i thatë", "g", "dryWithContainerG")}
              {derivedRow("Densiteti i lagur [g/cm³]", (r) => r.wetDensity, 3)}
              {derivedRow("Lagështia [%]", (r) => r.waterContent)}
              {derivedRow("Densiteti i thatë [g/cm³]", (r) => r.dryDensity, 3, true)}
              {derivedRow("Ngjeshja [% e MDD]", (r) => r.compaction, 1)}
              {inputRow("Fryrja — leximi para", "mm", "swellInitialMm")}
              {inputRow("Fryrja — leximi pas", "mm", "swellFinalMm")}
              {derivedRow("Fryrja [%]", (r) => r.swellPercent)}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Penetrimi / Penetration" hint="Leximi i unazës (ndarje) në çdo thellësi; ngarkesa [kN] = leximi × faktori. CBR = ngarkesa / ngarkesa standarde × 100, merret më e madhja nga 2.5 dhe 5.0 mm.">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={thLeft}>Penetrimi [mm]</th>
                {data.moulds.map((_, index) => (
                  <th key={index} className={th} colSpan={2}>Fustela {index + 1} — leximi / kN</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CBR_PENETRATIONS.map((depth, row) => (
                <tr key={depth} className={depth === 2.5 || depth === 5 ? "bg-lab-porcelain/60" : ""}>
                  <td className={`${tdLabel} ${depth === 2.5 || depth === 5 ? "font-semibold" : ""}`}>{depth.toFixed(1)}</td>
                  {data.moulds.map((mould, index) => (
                    <td key={index} className={td} colSpan={2}>
                      <div className="grid grid-cols-2 gap-1">
                        <NumInput value={mould.readings?.[row]} onChange={(value) => setReading(index, row, value)} disabled={disabled} ariaLabel={`Fustela ${index + 1} leximi ${depth} mm`} />
                        <Derived value={results.moulds[index]?.loadsKn[row]} digits={2} />
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
              {derivedRow("CBR në 2.5 mm [%]", (r) => r.cbr25, 1, false, 2)}
              {derivedRow("CBR në 5.0 mm [%]", (r) => r.cbr50, 1, false, 2)}
              {derivedRow("CBR [%]", (r) => r.cbr, 1, true, 2)}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <ResultTile label="CBR në 100% MDD" value={results.cbrAt100} digits={1} unit="%" />
          <ResultTile label="CBR në 95% MDD" value={results.cbrAt95} digits={1} unit="%" />
          <ResultTile label="Fryrja maksimale" value={results.maxSwell} digits={2} unit="%" />
        </div>
      </Section>
    </>
  );
}
