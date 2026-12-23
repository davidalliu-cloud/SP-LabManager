"use client";

import { Fragment, useState } from "react";
import type { OedometerData, OedometerResults, OedometerStep } from "@/lib/geotech/kinds/oedometer";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, td, th, updateAt, type GeotechEditorProps } from "../ui";

export function OedometerEditor({ data, results, onChange, disabled }: GeotechEditorProps<OedometerData, OedometerResults>) {
  const [openStep, setOpenStep] = useState<number>();
  const num = (key: keyof Omit<OedometerData, "steps">, label: string) => (
    <GField label={label}>
      <NumInput value={data[key]} onChange={(value) => onChange({ ...data, [key]: value })} disabled={disabled} className="h-10" />
    </GField>
  );
  const setStep = (index: number, patch: Partial<OedometerStep>) => onChange({ ...data, steps: updateAt(data.steps, index, patch) });

  return (
    <>
      <Section title="Mostra / Specimen" hint="Unaza dhe mostra para provës. Gs = pesha specifike e grimcave (nga prova e densitetit specifik).">
        <div className="grid gap-3 md:grid-cols-3">
          {num("ringDiameterMm", "Diametri i unazës D [mm]")}
          {num("initialHeightMm", "Lartësia fillestare H0 [mm]")}
          {num("specificGravity", "Pesha specifike Gs")}
          {num("ringMassG", "Pesha e unazës [g]")}
          {num("ringWetInitialG", "Unaza + dhe i lagur, fillim [g]")}
          {num("ringWetFinalG", "Unaza + dhe i lagur, fund [g]")}
          {num("ringDryFinalG", "Unaza + dhe i tharë, fund [g]")}
        </div>
        <div className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Lagështia fillestare (copat e prera) / Initial water content (trimmings)</div>
        <div className="mt-2 grid gap-3 md:grid-cols-3">
          {num("w0ContainerG", "Ena [g]")}
          {num("w0WetG", "Ena + dhe i lagur [g]")}
          {num("w0DryG", "Ena + dhe i tharë [g]")}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <ResultTile label="Masa e thatë Ms" value={results.dryMassG} unit="g" />
          <ResultTile label="Lartësia e grimcave Hs" value={results.solidsHeightMm} digits={3} unit="mm" />
          <ResultTile label="w0" value={results.initialWaterContent} unit="%" />
          <ResultTile label="wf" value={results.finalWaterContent} unit="%" />
          <ResultTile label="γ fillestare" value={results.initialUnitWeight} digits={3} unit="g/cm³" />
          <ResultTile label="γ finale" value={results.finalUnitWeight} digits={3} unit="g/cm³" />
          <ResultTile label="e0" value={results.initialVoidRatio} digits={3} />
          <ResultTile label="S0" value={results.initialSaturation} digits={1} unit="%" />
        </div>
      </Section>

      <Section
        title="Shkallët e ngarkimit / Load steps"
        hint="ΔH = ulja kumulative nga fillimi i provës në fund të shkallës. Një shkallë me presion më të ulët se maksimumi i mëparshëm trajtohet si shkarkim. Leximet në kohë (opsionale) japin kurbën kohë–konsolidim të shkallës."
        actions={
          <RowButtons
            count={data.steps.length}
            disabled={disabled}
            addLabel="Shto shkallë"
            onAdd={() => onChange({ ...data, steps: [...data.steps, { readings: [] }] })}
            onRemove={() => onChange({ ...data, steps: data.steps.slice(0, -1) })}
          />
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={th}>#</th>
                <th className={th}>σ&apos; [kPa]</th>
                <th className={th}>ΔH [mm]</th>
                <th className={th}>H [mm]</th>
                <th className={th}>e</th>
                <th className={th}>mv [m²/MN]</th>
                <th className={th}>Leximet në kohë</th>
              </tr>
            </thead>
            <tbody>
              {data.steps.map((step, index) => {
                const r = results.steps[index];
                const open = openStep === index;
                return (
                  <Fragment key={index}>
                    <tr>
                      <td className={`${td} text-center text-xs text-muted`}>{index + 1}{r?.unloading ? " ↓" : ""}</td>
                      <td className={td}><NumInput value={step.pressureKpa} onChange={(pressureKpa) => setStep(index, { pressureKpa })} disabled={disabled} /></td>
                      <td className={td}><NumInput value={step.settlementMm} onChange={(settlementMm) => setStep(index, { settlementMm })} disabled={disabled} /></td>
                      <td className={td}><Derived value={r?.heightMm} digits={3} /></td>
                      <td className={td}><Derived value={r?.voidRatio} digits={4} /></td>
                      <td className={td}><Derived value={r?.mvM2PerMn} digits={4} /></td>
                      <td className={`${td} text-center`}>
                        <button type="button" className="text-xs font-semibold text-lab-burgundy underline" onClick={() => setOpenStep(open ? undefined : index)}>
                          {open ? "Mbyll" : `${step.readings.length} lexime`}
                        </button>
                      </td>
                    </tr>
                    {open ? (
                      <tr>
                        <td className={td} />
                        <td className={td} colSpan={6}>
                          <div className="rounded-md border border-line p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <span className="text-xs text-muted">Koha [min] dhe ulja kumulative [mm] gjatë shkallës {index + 1}</span>
                              <div className="flex gap-2">
                                <RowButtons
                                  count={step.readings.length}
                                  min={0}
                                  disabled={disabled}
                                  addLabel="Shto lexim"
                                  onAdd={() => setStep(index, { readings: [...step.readings, {}] })}
                                  onRemove={() => setStep(index, { readings: step.readings.slice(0, -1) })}
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                              {step.readings.map((reading, readingIndex) => (
                                <div key={readingIndex} className="flex gap-1">
                                  <NumInput value={reading.timeMin} placeholder="t [min]" onChange={(timeMin) => setStep(index, { readings: updateAt(step.readings, readingIndex, { timeMin }) })} disabled={disabled} />
                                  <NumInput value={reading.settlementMm} placeholder="ΔH [mm]" onChange={(settlementMm) => setStep(index, { readings: updateAt(step.readings, readingIndex, { settlementMm }) })} disabled={disabled} />
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <ResultTile label="Cc (indeksi i ngjeshjes)" value={results.compressionIndex} digits={3} />
          <ResultTile label="Cs (indeksi i fryrjes)" value={results.swellingIndex} digits={3} />
          <ResultTile label="e finale" value={results.finalVoidRatio} digits={3} />
          <ResultTile label="Sf" value={results.finalSaturation} digits={1} unit="%" />
        </div>
      </Section>
    </>
  );
}
