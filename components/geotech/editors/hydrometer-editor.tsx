"use client";

import type { HydrometerData, HydrometerResults } from "@/lib/geotech/kinds/hydrometer";
import { Derived, GField, NumInput, ResultTile, RowButtons, Section, TextInput, td, th, updateAt, type GeotechEditorProps } from "../ui";

export function HydrometerEditor({ data, results, onChange, disabled }: GeotechEditorProps<HydrometerData, HydrometerResults>) {
  const setSieve = (index: number, patch: Partial<HydrometerData["sieves"][number]>) => onChange({ ...data, sieves: updateAt(data.sieves, index, patch) });
  const setReading = (index: number, patch: Partial<HydrometerData["readings"][number]>) => onChange({ ...data, readings: updateAt(data.readings, index, patch) });
  const num = (label: string, key: keyof HydrometerData) => (
    <GField label={label}>
      <NumInput value={data[key] as number | undefined} onChange={(value) => onChange({ ...data, [key]: value })} disabled={disabled} />
    </GField>
  );

  return (
    <>
      <Section
        title="Analiza granulometrike / Sieve analysis"
        hint="Masa e mbetur mbi ÇDO sitë (jo progresive). Kalimi < 0.075 mm = masa fillestare − shuma e mbetjeve; ai shkallëzon përqindjet e hidrometrit për gjithë mostrën."
        actions={
          <RowButtons
            count={data.sieves.length}
            disabled={disabled}
            addLabel="Shto sitë"
            onAdd={() => onChange({ ...data, sieves: [...data.sieves, {}] })}
            onRemove={() => onChange({ ...data, sieves: data.sieves.slice(0, -1) })}
          />
        }
      >
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          {num("Pesha fillestare / Initial weight [g]", "sieveInitialMassG")}
          <ResultTile label="Shuma e mbetjeve [g]" value={results.sumRetainedG} />
          <ResultTile label="< 0.075 mm [g]" value={results.finesG} />
          <ResultTile label="Kalimi #200 [%]" value={results.finesPassingPercent} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={th}>Sita (in)</th>
                <th className={th}>Hapja [mm]</th>
                <th className={th}>Masa e mbetur [g]</th>
                <th className={th}>Mbetja [%]</th>
                <th className={th}>Kalimi [%]</th>
              </tr>
            </thead>
            <tbody>
              {data.sieves.map((row, index) => (
                <tr key={index}>
                  <td className={td}><TextInput value={row.label} onChange={(label) => setSieve(index, { label })} disabled={disabled} className="h-8 px-1 text-center" /></td>
                  <td className={td}><NumInput value={row.sizeMm} onChange={(sizeMm) => setSieve(index, { sizeMm })} disabled={disabled} /></td>
                  <td className={td}><NumInput value={row.retainedG} onChange={(retainedG) => setSieve(index, { retainedG })} disabled={disabled} ariaLabel={`Masa e mbetur ${row.label ?? index + 1}`} /></td>
                  <td className={td}><Derived value={results.sieves[index]?.retainedPercent} /></td>
                  <td className={td}><Derived value={results.sieves[index]?.passingPercent} digits={1} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Korrigjimet dhe kalibrimi / Corrections and calibration"
        hint="Ct = intercept + slope · T. Thellësia efektive L [cm] = intercept + slope · R′, me R′ = R + Cm (kalibrimi i hidrometrit)."
      >
        <div className="grid gap-3 md:grid-cols-4">
          {num("Cd — agjenti shpërndarës", "dispersantCorrection")}
          {num("Cm — menisku", "meniscusCorrection")}
          {num("Temperatura — intercept", "temperatureIntercept")}
          {num("Temperatura — slope", "temperatureSlope")}
          {num("Ws — pesha e tharë [g]", "driedMassG")}
          {num("Gs — pesha specifike [g/cm³]", "specificGravity")}
          {num("Kalibrimi — intercept", "calibrationIntercept")}
          {num("Kalibrimi — slope", "calibrationSlope")}
          <GField label="Data e fillimit">
            <TextInput type="date" value={data.startDate} onChange={(startDate) => onChange({ ...data, startDate })} disabled={disabled} />
          </GField>
        </div>
      </Section>

      <Section
        title="Analiza e hidrometrisë / Hydrometer analysis"
        hint="Leximi R si 1000·(ρ − 1). Diametri sipas Stokes (ASTM D7928), me viskozitetin e ujit në temperaturën e leximit. Përqindja totale = e pjesshme × kalimi #200 / 100."
        actions={
          <RowButtons
            count={data.readings.length}
            disabled={disabled}
            addLabel="Shto lexim"
            onAdd={() => onChange({ ...data, readings: [...data.readings, {}] })}
            onRemove={() => onChange({ ...data, readings: data.readings.slice(0, -1) })}
          />
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className={th}>Ora</th>
                <th className={th}>Koha [min]</th>
                <th className={th}>T [°C]</th>
                <th className={th}>Leximi R</th>
                <th className={th}>R′ = R + Cm</th>
                <th className={th}>Ct</th>
                <th className={th}>L [cm]</th>
                <th className={th}>D [mm]</th>
                <th className={th}>E pjesshme [%]</th>
                <th className={th}>Totale [%]</th>
              </tr>
            </thead>
            <tbody>
              {data.readings.map((row, index) => {
                const r = results.readings[index];
                return (
                  <tr key={index}>
                    <td className={td}><TextInput value={row.clock} onChange={(clock) => setReading(index, { clock })} disabled={disabled} className="h-8 w-20 px-1 text-center" placeholder="09:00" /></td>
                    <td className={td}><NumInput value={row.timeMin} onChange={(timeMin) => setReading(index, { timeMin })} disabled={disabled} /></td>
                    <td className={td}><NumInput value={row.temperatureC} onChange={(temperatureC) => setReading(index, { temperatureC })} disabled={disabled} /></td>
                    <td className={td}><NumInput value={row.reading} onChange={(reading) => setReading(index, { reading })} disabled={disabled} ariaLabel={`Leximi ${index + 1}`} /></td>
                    <td className={td}><Derived value={r?.correctedReading} /></td>
                    <td className={td}><Derived value={r?.temperatureCorrection} /></td>
                    <td className={td}><Derived value={r?.effectiveDepthCm} /></td>
                    <td className={td}><Derived value={r?.diameterMm} digits={5} /></td>
                    <td className={td}><Derived value={r?.partialPercent} /></td>
                    <td className={td}><Derived value={r?.totalPercent} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Rezultatet / Results">
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
          <ResultTile label="Argjilë / Clay (< 0.002)" value={results.clayPercent} unit="%" />
          <ResultTile label="Lym / Silt" value={results.siltPercent} unit="%" />
          <ResultTile label="Argjilë + lym" value={results.finesPercent} unit="%" />
          <ResultTile label="Rërë / Sand" value={results.sandPercent} unit="%" />
          <ResultTile label="Zhavorr / Gravel" value={results.gravelPercent} unit="%" />
          <ResultTile label="Popla / Boulders" value={results.bouldersPercent} unit="%" />
        </div>
      </Section>
    </>
  );
}
