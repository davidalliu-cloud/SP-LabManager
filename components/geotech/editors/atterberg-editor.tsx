"use client";

import { ATTERBERG_CLASS_LABELS, type AtterbergData, type AtterbergMethod, type AtterbergResults, type AtterbergTrial } from "@/lib/geotech/kinds/atterberg";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, TextInput, td, tdLabel, th, thLeft, updateAt, type GeotechEditorProps } from "../ui";

type TrialList = "liquidTrials" | "plasticTrials";

export function AtterbergEditor({ data, results, onChange, disabled }: GeotechEditorProps<AtterbergData, AtterbergResults>) {
  const set = (patch: Partial<AtterbergData>) => onChange({ ...data, ...patch });
  const setTrial = (list: TrialList, index: number, patch: Partial<AtterbergTrial>) => set({ [list]: updateAt(data[list], index, patch) });
  const cone = data.method === "cone";

  const table = (list: TrialList, trialResults: AtterbergResults["liquid"], withBlows: boolean) => {
    const trials = data[list];
    const inputRow = (label: string, unit: string, key: keyof AtterbergTrial) => (
      <tr>
        <td className={tdLabel}>{label} <span className="text-muted">[{unit}]</span></td>
        {trials.map((trial, index) => (
          <td key={index} className={td}>
            <NumInput value={trial[key]} onChange={(value) => setTrial(list, index, { [key]: value })} disabled={disabled} ariaLabel={`${label} ${index + 1}`} />
          </td>
        ))}
      </tr>
    );
    const derivedRow = (label: string, pick: (r: AtterbergResults["liquid"][number]) => number | undefined, bold = false) => (
      <tr>
        <td className={`${tdLabel} ${bold ? "font-semibold" : ""}`}>{label}</td>
        {trialResults.map((r, index) => <td key={index} className={td}><Derived value={pick(r)} /></td>)}
      </tr>
    );
    return (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={thLeft}>Përshkrimi</th>
              {trials.map((_, index) => <th key={index} className={th}>Mostra {index + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            {withBlows ? inputRow(cone ? "Penetrimi i konit" : "Goditjet", cone ? "mm" : "n°", "blowsOrPenetration") : null}
            {inputRow("Pesha e enës bosh", "g", "containerG")}
            {inputRow("Dheu i lagur + ena", "g", "wetWithContainerG")}
            {inputRow("Dheu i thatë + ena", "g", "dryWithContainerG")}
            {derivedRow("Pesha e materialit të lagur [g]", (r) => r.wetSoilG)}
            {derivedRow("Pesha e materialit të thatë [g]", (r) => r.drySoilG)}
            {derivedRow("Pesha e ujit [g]", (r) => r.waterG)}
            {derivedRow("Përmbajtja e lagështisë [%]", (r) => r.waterContent, true)}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <>
      <Section
        title="Kufiri i rrjedhshmërisë / Liquid limit"
        hint={
          cone
            ? "Me konin: LL = lagështia në penetrim 20 mm, nga drejtëza w–penetrim."
            : "Me Casagrande: LL = lagështia në 25 goditje, nga drejtëza w–log(goditjet) që kalon nëpër provat."
        }
        actions={
          <RowButtons
            count={data.liquidTrials.length}
            min={2}
            disabled={disabled}
            addLabel="Shto provë"
            onAdd={() => set({ liquidTrials: [...data.liquidTrials, {}] })}
            onRemove={() => set({ liquidTrials: data.liquidTrials.slice(0, -1) })}
          />
        }
      >
        <div className="mb-4 grid gap-4 md:grid-cols-3">
          <GField label="Metoda / Method">
            <select className="input" value={data.method} disabled={disabled} onChange={(event) => set({ method: event.target.value as AtterbergMethod })}>
              <option value="casagrande">Aparati Casagrande (goditje)</option>
              <option value="cone">Koni i rënies (penetrim)</option>
            </select>
          </GField>
        </div>
        {table("liquidTrials", results.liquid, true)}
      </Section>

      <Section
        title="Limiti i plasticitetit / Plastic limit"
        hint="Mesatarja e dy fijeve. Shënoni 'Jo plastik' kur fijet nuk mund të rrotullohen — PL dhe PI raportohen NP."
      >
        <label className="mb-3 flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={Boolean(data.nonPlastic)} disabled={disabled} onChange={(event) => set({ nonPlastic: event.target.checked })} />
          Jo plastik / Non-plastic (NP)
        </label>
        {data.nonPlastic ? null : table("plasticTrials", results.plastic, false)}
      </Section>

      <Section title="Rezultatet / Results" hint="LL e raportuar, kur plotësohet, zëvendëson vlerën e kurbës (si leximi nga grafiku në fletën Excel).">
        <div className="grid gap-3 md:grid-cols-4">
          <ResultTile label="LL nga kurba" value={results.fittedLiquidLimit} unit="%" />
          <ResultTile label="LL" value={results.liquidLimit} unit="%" />
          <ResultTile label="PL" value={results.nonPlastic ? "NP" : results.plasticLimit} unit="%" />
          <ResultTile label="PI" value={results.nonPlastic ? "NP" : results.plasticityIndex} unit="%" />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <GField label="LL e raportuar [%]"><NumInput className="h-10" value={data.reportedLiquidLimit} onChange={(reportedLiquidLimit) => set({ reportedLiquidLimit })} disabled={disabled} /></GField>
          <GField label="Pasiguria LL [%]"><TextInput value={data.llUncertainty} onChange={(llUncertainty) => set({ llUncertainty })} disabled={disabled} /></GField>
          <GField label="Pasiguria PL [%]"><TextInput value={data.plUncertainty} onChange={(plUncertainty) => set({ plUncertainty })} disabled={disabled} /></GField>
          <ResultTile label="Klasifikimi (grafiku i plasticitetit)" value={results.classification ? ATTERBERG_CLASS_LABELS[results.classification] : ""} />
        </div>
      </Section>
    </>
  );
}
