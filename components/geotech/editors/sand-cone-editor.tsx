"use client";

import type { SandConeData, SandConePoint, SandConeResults } from "@/lib/geotech/kinds/sand-cone";
import type { Num } from "@/lib/geotech/math";
import { Derived, NumInput, RowButtons, Section, td, tdLabel, th, thLeft, updateAt, type GeotechEditorProps } from "../ui";

type NumKey = Exclude<keyof SandConePoint, "label">;

export function SandConeEditor({ data, results, onChange, disabled }: GeotechEditorProps<SandConeData, SandConeResults>) {
  const set = (index: number, patch: Partial<SandConePoint>) => onChange({ ...data, points: updateAt(data.points, index, patch) });

  function addPoint() {
    // Carry the calibration and the Proctor reference over from the last point:
    // on one visit they are the same for every hole.
    const last = data.points[data.points.length - 1];
    onChange({
      ...data,
      points: [
        ...data.points,
        {
          label: `PIKA ${data.points.length + 1}`,
          sandDensity: last?.sandDensity,
          sandInConeG: last?.sandInConeG,
          maxDryDensity: last?.maxDryDensity,
          optimumMoisture: last?.optimumMoisture,
          requiredCompaction: last?.requiredCompaction
        }
      ]
    });
  }

  const inputRow = (label: string, unit: string, key: NumKey) => (
    <tr>
      <td className={tdLabel}>{label} <span className="text-muted">[{unit}]</span></td>
      {data.points.map((point, index) => (
        <td key={index} className={td}>
          <NumInput value={point[key]} onChange={(value) => set(index, { [key]: value })} disabled={disabled} ariaLabel={`${label} pika ${index + 1}`} />
        </td>
      ))}
    </tr>
  );
  const derivedRow = (label: string, unit: string, pick: (index: number) => Num, digits: number, bold = false) => (
    <tr>
      <td className={`${tdLabel} ${bold ? "font-semibold" : ""}`}>{label} <span className="text-muted">[{unit}]</span></td>
      {data.points.map((_, index) => (
        <td key={index} className={td}><Derived value={pick(index)} digits={digits} /></td>
      ))}
    </tr>
  );

  return (
    <Section
      title="Koni i rërës / Sand cone"
      hint={`Një kolonë për çdo gropë. Çdo certifikatë mban 3 pika, ndaj ${data.points.length} pika japin ${Math.max(1, Math.ceil(data.points.length / 3))} raport(e). Rëra në gropë = bidoni para − rëra në kon − bidoni pas; ρd = ρ / (1 + w/100); kompaktimi = ρd / ρd,max × 100.`}
      actions={<RowButtons count={data.points.length} disabled={disabled} onAdd={addPoint} onRemove={() => onChange({ ...data, points: data.points.slice(0, -1) })} addLabel="Shto pikë" />}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={thLeft}>Përshkrimi / Description</th>
              {data.points.map((_, index) => <th key={index} className={`${th} min-w-[110px]`}>Pika {index + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={tdLabel}>Piketa dhe Km / Point</td>
              {data.points.map((point, index) => (
                <td key={index} className={td}>
                  <input className="input h-8 px-1 text-center" value={point.label ?? ""} disabled={disabled} onChange={(event) => set(index, { label: event.target.value })} />
                </td>
              ))}
            </tr>
            {inputRow("Densiteti i rërës", "g/cm³", "sandDensity")}
            {inputRow("Pesha e rërës në kon", "g", "sandInConeG")}
            {derivedRow("Volumi i konit", "cm³", (i) => results.points[i]?.coneVolumeCm3, 0)}
            {inputRow("Bidoni para provës", "g", "jarBeforeG")}
            {inputRow("Bidoni pas provës", "g", "jarAfterG")}
            {derivedRow("Pesha e rërës në gropë", "g", (i) => results.points[i]?.sandInHoleG, 1)}
            {derivedRow("Volumi i gropës", "cm³", (i) => results.points[i]?.holeVolumeCm3, 1)}
            {inputRow("Pesha e materialit të hequr", "g", "removedMaterialG")}
            {derivedRow("Densiteti i lagur", "g/cm³", (i) => results.points[i]?.wetDensity, 3)}
            {inputRow("Lagështia e materialit", "%", "moisturePercent")}
            {derivedRow("Densiteti i thatë", "g/cm³", (i) => results.points[i]?.dryDensity, 3)}
            {inputRow("Densiteti maksimal i thatë (Proktor)", "g/cm³", "maxDryDensity")}
            {inputRow("Lagështia optimale (Proktor)", "%", "optimumMoisture")}
            {inputRow("Indeksi i kërkuar i kompaktimit", "%", "requiredCompaction")}
            {derivedRow("Indeksi i kompaktimit", "%", (i) => results.points[i]?.compaction, 1, true)}
            <tr>
              <td className={tdLabel}>Vlerësimi</td>
              {data.points.map((_, index) => {
                const passes = results.points[index]?.passes;
                return (
                  <td key={index} className={`${td} text-center text-xs font-semibold ${passes === false ? "text-lab-red" : "text-ink"}`}>
                    {passes === undefined ? "—" : passes ? "Plotëson" : "Nuk plotëson"}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </Section>
  );
}
