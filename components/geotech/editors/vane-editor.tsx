"use client";

import type { VaneData, VaneResults, VaneUnit } from "@/lib/geotech/kinds/vane";
import type { Num } from "@/lib/geotech/math";
import { GField, NumInput, ResultTile, RowButtons, Section, type GeotechEditorProps } from "../ui";

function ReadingsRow({
  values,
  onChange,
  disabled,
  label
}: {
  values: Num[];
  onChange: (values: Num[]) => void;
  disabled: boolean;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {values.map((value, index) => (
        <div key={index} className="w-24">
          <NumInput
            value={value}
            onChange={(next) => onChange(values.map((item, i) => (i === index ? next : item)))}
            disabled={disabled}
            ariaLabel={`${label} ${index + 1}`}
            placeholder={String(index + 1)}
          />
        </div>
      ))}
      <RowButtons
        count={values.length}
        disabled={disabled}
        addLabel="Shto lexim"
        onAdd={() => onChange([...values, undefined])}
        onRemove={() => onChange(values.slice(0, -1))}
      />
    </div>
  );
}

export function VaneEditor({ data, results, onChange, disabled }: GeotechEditorProps<VaneData, VaneResults>) {
  return (
    <>
      <Section
        title="Vane portabël (Shizometer) / Shear vane"
        hint="Leximet e rezistencës në prerje direkt nga vane. 1 N/cm² = 10 kPa; 1 kg/cm² = 98.07 kPa."
      >
        <div className="mb-3 w-48">
          <GField label="Shkalla e leximit / Scale">
            <select className="input" value={data.vaneUnit} disabled={disabled} onChange={(event) => onChange({ ...data, vaneUnit: event.target.value as VaneUnit })}>
              <option value="N/cm2">N/cm²</option>
              <option value="kg/cm2">kg/cm²</option>
            </select>
          </GField>
        </div>
        <ReadingsRow label="Vane" values={data.vaneReadings} disabled={disabled} onChange={(vaneReadings) => onChange({ ...data, vaneReadings })} />
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <ResultTile label="Mesatarja / Mean" value={results.vaneMean} unit={data.vaneUnit === "kg/cm2" ? "kg/cm²" : "N/cm²"} />
          <ResultTile label="cu (vane)" value={results.vaneCuKpa} digits={1} unit="kPa" />
        </div>
      </Section>
      <Section
        title="Penetrometri i xhepit / Pocket penetrometer"
        hint="Leximet japin rezistencën në shtypje pa sforcim anësor qu [kg/cm²]; cu = qu / 2. Përdoret për klasifikim vetëm kur nuk ka lexim me vane."
      >
        <ReadingsRow label="Penetrometri" values={data.penetrometerReadings} disabled={disabled} onChange={(penetrometerReadings) => onChange({ ...data, penetrometerReadings })} />
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <ResultTile label="qu mesatare" value={results.penetrometerMean} unit="kg/cm²" />
          <ResultTile label="qu" value={results.penetrometerQuKpa} digits={1} unit="kPa" />
          <ResultTile label="cu = qu/2" value={results.penetrometerCuKpa} digits={1} unit="kPa" />
        </div>
      </Section>
      <Section title="Klasifikimi / Classification" hint="Sipas BS EN ISO 14688-2: <10 shumë e butë · 10–20 e butë · 20–40 mesatarisht e fortë · 40–75 e fortë · 75–150 shumë e fortë · >150 kPa e ngurtë.">
        <div className="grid gap-3 md:grid-cols-2">
          <ResultTile label="cu e përdorur" value={results.cuKpa} digits={1} unit="kPa" />
          <ResultTile label="Konsistenca / Consistency" value={results.consistencySq ? `${results.consistencySq} / ${results.consistencyEn}` : ""} />
        </div>
      </Section>
    </>
  );
}
