"use client";

import type { DirectShearData, DirectShearResults, DirectShearSpecimen } from "@/lib/geotech/kinds/direct-shear";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, td, th, updateAt, type GeotechEditorProps } from "../ui";

export function DirectShearEditor({ data, results, onChange, disabled }: GeotechEditorProps<DirectShearData, DirectShearResults>) {
  const setSpecimen = (index: number, patch: Partial<DirectShearSpecimen>) => onChange({ ...data, specimens: updateAt(data.specimens, index, patch) });

  return (
    <>
      {data.specimens.map((specimen, index) => {
        const peak = results.specimens[index];
        const hasCurve = specimen.readings.some((r) => r.displacementMm !== undefined && r.shearStressKPa !== undefined);
        const field = (label: string, key: keyof DirectShearSpecimen) => (
          <GField label={label}>
            <NumInput value={specimen[key] as number | undefined} onChange={(value) => setSpecimen(index, { [key]: value })} disabled={disabled} />
          </GField>
        );
        return (
          <Section
            key={index}
            title={`Mostra ${index + 1} / Sample ${index + 1}`}
            hint="Kurba: zhvendosja në prerje Sh [mm] kundrejt sforcimit në prerje τ [kPa]. τf është maksimumi i kurbës; nëse kurba nuk mbahet, shënoni τf dhe Sh direkt."
            actions={
              <RowButtons
                count={specimen.readings.length}
                disabled={disabled}
                addLabel="Shto lexim"
                onAdd={() => setSpecimen(index, { readings: [...specimen.readings, {}] })}
                onRemove={() => setSpecimen(index, { readings: specimen.readings.slice(0, -1) })}
              />
            }
          >
            <div className="grid gap-3 md:grid-cols-6">
              {field("σv — Forca normale [kPa]", "normalStressKPa")}
              {field("A — Sipërfaqja [cm²]", "areaCm2")}
              {field("Ho — Lartësia para [mm]", "heightBeforeMm")}
              {field("γn — Densiteti [g/cm³]", "bulkDensity")}
              {field("H — Lartësia pas [mm]", "heightAfterMm")}
              {field("V — Shpejtësia [mic]", "velocity")}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className={th}>#</th>
                      <th className={th}>Sh [mm]</th>
                      <th className={th}>τ [kPa]</th>
                    </tr>
                  </thead>
                  <tbody>
                    {specimen.readings.map((reading, rIndex) => (
                      <tr key={rIndex}>
                        <td className={`${td} text-center text-xs text-muted`}>{rIndex + 1}</td>
                        <td className={td}>
                          <NumInput value={reading.displacementMm} onChange={(displacementMm) => setSpecimen(index, { readings: updateAt(specimen.readings, rIndex, { displacementMm }) })} disabled={disabled} />
                        </td>
                        <td className={td}>
                          <NumInput value={reading.shearStressKPa} onChange={(shearStressKPa) => setSpecimen(index, { readings: updateAt(specimen.readings, rIndex, { shearStressKPa }) })} disabled={disabled} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3">
                {hasCurve ? (
                  <>
                    <GField label="τf — maksimumi [kPa]"><Derived value={peak?.peakShearStressKPa} digits={1} /></GField>
                    <GField label="Sh në τf [mm]"><Derived value={peak?.peakDisplacementMm} digits={2} /></GField>
                  </>
                ) : (
                  <>
                    {field("τf — e shënuar [kPa]", "peakShearStressKPa")}
                    {field("Sh në τf — e shënuar [mm]", "peakDisplacementMm")}
                  </>
                )}
              </div>
            </div>
          </Section>
        );
      })}

      <Section
        title="Mbështjellësja Mohr-Coulomb / Failure envelope"
        hint="τf = c′ + σv · tan φ′, vijë me katrorët më të vegjël nëpër pikat (σv, τf). Nëse laboratori raporton vlera të lexuara nga grafiku, shënojini te 'Raportohet'."
        actions={
          <RowButtons
            count={data.specimens.length}
            min={2}
            disabled={disabled}
            addLabel="Shto mostër"
            onAdd={() => onChange({ ...data, specimens: [...data.specimens, { areaCm2: 36, readings: Array.from({ length: 10 }, () => ({})) }] })}
            onRemove={() => onChange({ ...data, specimens: data.specimens.slice(0, -1) })}
          />
        }
      >
        <div className="grid gap-3 md:grid-cols-5">
          <ResultTile label="c′ i llogaritur [kPa]" value={results.cohesionKPa} digits={1} />
          <ResultTile label="φ′ i llogaritur [°]" value={results.frictionAngleDeg} digits={1} />
          <ResultTile label="r²" value={results.r2} digits={4} />
          <GField label="c′ raportohet [kPa] (opsionale)">
            <NumInput value={data.cohesionOverrideKPa} onChange={(cohesionOverrideKPa) => onChange({ ...data, cohesionOverrideKPa })} disabled={disabled} />
          </GField>
          <GField label="φ′ raportohet [°] (opsionale)">
            <NumInput value={data.frictionAngleOverrideDeg} onChange={(frictionAngleOverrideDeg) => onChange({ ...data, frictionAngleOverrideDeg })} disabled={disabled} />
          </GField>
        </div>
      </Section>
    </>
  );
}
