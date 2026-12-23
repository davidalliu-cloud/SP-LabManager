"use client";

import type { DcpData, DcpPoint, DcpReading, DcpResults } from "@/lib/geotech/kinds/dcp";
import { fmt } from "@/lib/geotech/math";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, TextInput, td, th, updateAt, type GeotechEditorProps } from "../ui";

export function DcpEditor({ data, results, onChange, disabled }: GeotechEditorProps<DcpData, DcpResults>) {
  const setPoint = (index: number, patch: Partial<DcpPoint>) => onChange({ ...data, points: updateAt(data.points, index, patch) });
  const setReading = (pointIndex: number, rowIndex: number, patch: Partial<DcpReading>) =>
    setPoint(pointIndex, { readings: updateAt(data.points[pointIndex].readings, rowIndex, patch) });

  return (
    <>
      <Section title="Pajisja / DCP device" hint="Shtypen në çdo certifikatë.">
        <div className="grid gap-3 md:grid-cols-3">
          <GField label="Lartësia e rënies së çekiçit"><TextInput value={data.dropHeight} onChange={(dropHeight) => onChange({ ...data, dropHeight })} disabled={disabled} /></GField>
          <GField label="Pesha e çekiçit"><TextInput value={data.hammerMass} onChange={(hammerMass) => onChange({ ...data, hammerMass })} disabled={disabled} /></GField>
          <GField label="Shënim për konin"><TextInput value={data.coneNote} onChange={(coneNote) => onChange({ ...data, coneNote })} disabled={disabled} /></GField>
        </div>
      </Section>
      <Section
        title="Pikat e testimit / Test points"
        hint={`Çdo pikë merr një raport më vete — ${data.points.length} pika, ${data.points.length} raporte. CBR vlerësohet sipas ASTM D6951 (CBR = 292 / DCP^1.12); shkruani një vlerë në kolonën CBR vetëm për ta zëvendësuar.`}
        actions={
          <RowButtons
            count={data.points.length}
            disabled={disabled}
            addLabel="Shto pikë"
            onAdd={() =>
              onChange({
                ...data,
                points: [...data.points, { label: `Pika ${data.points.length + 1}`, hammerFactor: 1, readings: Array.from({ length: 8 }, () => ({})) }]
              })
            }
            onRemove={() => onChange({ ...data, points: data.points.slice(0, -1) })}
          />
        }
      >
        <div className="space-y-5">
          {data.points.map((point, pointIndex) => {
            const result = results.points[pointIndex];
            return (
              <div key={pointIndex} className="rounded-lg border border-line p-4">
                <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-lab-burgundy">Pika {pointIndex + 1} / Point {pointIndex + 1}</div>
                <div className="grid gap-3 md:grid-cols-5">
                  <GField label="Emërtimi"><TextInput value={point.label} onChange={(label) => setPoint(pointIndex, { label })} disabled={disabled} /></GField>
                  <GField label="Shtresa / Layer"><TextInput value={point.layer} onChange={(layer) => setPoint(pointIndex, { layer })} disabled={disabled} /></GField>
                  <GField label="Vendi / Location"><TextInput value={point.location} onChange={(location) => setPoint(pointIndex, { location })} disabled={disabled} /></GField>
                  <GField label="Faktori i çekiçit (8 kg = 1; 4.6 kg = 2)"><NumInput value={point.hammerFactor} onChange={(hammerFactor) => setPoint(pointIndex, { hammerFactor })} disabled={disabled} /></GField>
                  <GField label="Leximi fillestar [mm]"><NumInput value={point.initialReadingMm} onChange={(initialReadingMm) => setPoint(pointIndex, { initialReadingMm })} disabled={disabled} /></GField>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className={th}>Nr. goditjeve kumul.</th>
                        <th className={th}>Goditje midis leximeve (A)</th>
                        <th className={th}>Leximi aktual [mm]</th>
                        <th className={th}>Penetrimi kumulativ [mm]</th>
                        <th className={th}>Penetrimi midis leximeve (C) [mm]</th>
                        <th className={th}>Për goditje D = C/A [mm]</th>
                        <th className={th}>Indeksi i penetrimit [mm/goditje]</th>
                        <th className={th}>CBR [%]</th>
                        <th className={th}>Lagështia [%]</th>
                      </tr>
                    </thead>
                    <tbody>
                      {point.readings.map((reading, rowIndex) => {
                        const row = result?.rows[rowIndex];
                        return (
                          <tr key={rowIndex}>
                            <td className={td}><Derived value={row?.cumulativeBlows} digits={0} /></td>
                            <td className={td}><NumInput value={reading.blows} onChange={(blows) => setReading(pointIndex, rowIndex, { blows })} disabled={disabled} /></td>
                            <td className={td}><NumInput value={reading.readingMm} onChange={(readingMm) => setReading(pointIndex, rowIndex, { readingMm })} disabled={disabled} /></td>
                            <td className={td}><Derived value={row?.cumulativePenetrationMm} digits={0} /></td>
                            <td className={td}><Derived value={row?.penetrationBetweenMm} digits={0} /></td>
                            <td className={td}><Derived value={row?.penetrationPerBlowMm} digits={2} /></td>
                            <td className={td}><Derived value={row?.penetrationIndex} digits={2} /></td>
                            <td className={td}>
                              <NumInput
                                value={reading.cbrOverride}
                                onChange={(cbrOverride) => setReading(pointIndex, rowIndex, { cbrOverride })}
                                disabled={disabled}
                                placeholder={fmt(row?.estimatedCbr, 1)}
                              />
                            </td>
                            <td className={td}><NumInput value={reading.moisturePercent} onChange={(moisturePercent) => setReading(pointIndex, rowIndex, { moisturePercent })} disabled={disabled} /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="grid flex-1 gap-3 md:grid-cols-3">
                    <ResultTile label="Goditje gjithsej" value={result?.totalBlows} digits={0} />
                    <ResultTile label="Penetrimi gjithsej" value={result?.totalPenetrationMm} digits={0} unit="mm" />
                    <ResultTile label="CBR mesatar" value={result?.averageCbr} digits={1} unit="%" />
                  </div>
                  <div className="flex gap-2">
                    <RowButtons
                      count={point.readings.length}
                      disabled={disabled}
                      onAdd={() => setPoint(pointIndex, { readings: [...point.readings, {}] })}
                      onRemove={() => setPoint(pointIndex, { readings: point.readings.slice(0, -1) })}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}
