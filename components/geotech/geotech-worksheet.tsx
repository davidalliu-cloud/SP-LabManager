"use client";

import { useMemo, useState } from "react";
import type { GeotechKindDef } from "@/lib/geotech/kind";
import type { GeotechCommon, GeotechSaveInput, GeotechTest } from "@/lib/geotech/types";
import type { LabTest, LabUser, Sample } from "@/lib/types";
import { GEOTECH_EDITORS } from "./editors";
import { GField, TextInput } from "./ui";

/**
 * The worksheet for any soil test: the header every soil certificate shares,
 * then the test's own editor from components/geotech/editors. Controlled, so
 * every derived value follows the readings as they are typed; the record only
 * reaches the shared register when the technician saves.
 */
export function GeotechWorksheet({
  def,
  test,
  sample,
  record,
  employees,
  canEdit,
  onSave
}: {
  def: GeotechKindDef;
  test: LabTest;
  sample?: Sample;
  record?: GeotechTest;
  employees: LabUser[];
  canEdit: boolean;
  onSave: (input: GeotechSaveInput) => void;
}) {
  const [common, setCommon] = useState<GeotechCommon>(() => ({
    standard: record?.standard ?? test.standard ?? def.defaultStandard,
    orderDate: record?.orderDate ?? sample?.dateReceived ?? "",
    samplingDate: record?.samplingDate ?? sample?.dateReceived ?? "",
    testStartDate: record?.testStartDate ?? test.requiredTestDate ?? "",
    testEndDate: record?.testEndDate ?? test.requiredTestDate ?? "",
    testingLocation: record?.testingLocation ?? def.defaultTestingLocation,
    temperature: record?.temperature ?? "",
    humidity: record?.humidity ?? "",
    sampleDescription: record?.sampleDescription ?? sample?.sampleDescription ?? "",
    layer: record?.layer ?? "",
    samplingLocation: record?.samplingLocation ?? "",
    boreholeNo: record?.boreholeNo ?? "",
    depth: record?.depth ?? "",
    technicianName: record?.technicianName ?? "",
    checkedBy: record?.checkedBy ?? "",
    notes: record?.notes ?? ""
  }));
  const [data, setData] = useState<unknown>(() => record?.data ?? def.emptyData());
  const [savedAt, setSavedAt] = useState<string>();
  const results = useMemo(() => def.derive(data as never), [def, data]);
  const Editor = GEOTECH_EDITORS[def.kind];

  const set = (patch: Partial<GeotechCommon>) => setCommon((current) => ({ ...current, ...patch }));
  const disabled = !canEdit;

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!common.technicianName) return;
    onSave({ ...common, kind: def.kind, data: data as Record<string, unknown> });
    setSavedAt(new Date().toLocaleTimeString("sq-AL", { hour: "2-digit", minute: "2-digit" }));
  }

  const employeeSelect = (value: string | undefined, onChange: (value: string) => void, required = false) => {
    const known = employees.some((employee) => employee.fullName === value);
    return (
      <select className="input" value={known ? value : ""} required={required} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled={required}>Zgjidh punonjësin</option>
        {employees.map((employee) => (
          <option key={employee.id} value={employee.fullName}>
            {employee.fullName}{employee.position ? ` - ${employee.position}` : ""}
          </option>
        ))}
      </select>
    );
  };

  return (
    <form onSubmit={save} className="surface-card min-w-0">
      <div className="border-b border-line bg-lab-porcelain px-5 py-4">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune · Gjeoteknikë</div>
        <h2 className="mt-1 text-lg font-semibold text-ink">
          {def.shortName} / <span className="font-normal italic">{def.reportTitleEn.replace(/\*$/, "").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>
        </h2>
        <p className="mt-1 text-sm text-muted">
          {def.reportCode}, {common.standard || def.defaultStandard}. Vlerat me sfond gri llogariten automatikisht nga leximet.
        </p>
      </div>

      <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
        <GField label="Numri i regjistrit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></GField>
        <GField label="Standardi i aplikuar"><TextInput value={common.standard} onChange={(standard) => set({ standard })} disabled={disabled} /></GField>
        <GField label="Vendi i testimit"><TextInput value={common.testingLocation} onChange={(testingLocation) => set({ testingLocation })} disabled={disabled} /></GField>
        {def.field ? (
          <GField label="Data e marrjes së porosisë"><TextInput type="date" value={common.orderDate} onChange={(orderDate) => set({ orderDate })} disabled={disabled} /></GField>
        ) : (
          <GField label="Data e marrjes së kampionit"><TextInput type="date" value={common.samplingDate} onChange={(samplingDate) => set({ samplingDate })} disabled={disabled} /></GField>
        )}
        <GField label="Data e testimit — fillimi"><TextInput type="date" value={common.testStartDate} onChange={(testStartDate) => set({ testStartDate })} disabled={disabled} /></GField>
        <GField label="Data e testimit — mbarimi"><TextInput type="date" value={common.testEndDate} onChange={(testEndDate) => set({ testEndDate })} disabled={disabled} /></GField>
        <GField label="Kampioni / Materiali"><TextInput value={common.sampleDescription} onChange={(sampleDescription) => set({ sampleDescription })} disabled={disabled} placeholder="p.sh. Argjilë kafe" /></GField>
        <GField label="Shtresa / Layer"><TextInput value={common.layer} onChange={(layer) => set({ layer })} disabled={disabled} placeholder="p.sh. Stabilizant" /></GField>
        <GField label="Vendi i marrjes / Piketa"><TextInput value={common.samplingLocation} onChange={(samplingLocation) => set({ samplingLocation })} disabled={disabled} /></GField>
        {def.field ? null : (
          <>
            <GField label="Shpimi Nr. / Borehole"><TextInput value={common.boreholeNo} onChange={(boreholeNo) => set({ boreholeNo })} disabled={disabled} /></GField>
            <GField label="Thellësia / Depth"><TextInput value={common.depth} onChange={(depth) => set({ depth })} disabled={disabled} placeholder="p.sh. 2.00–2.50 m" /></GField>
          </>
        )}
        <GField label="Temperatura"><TextInput value={common.temperature} onChange={(temperature) => set({ temperature })} disabled={disabled} /></GField>
        <GField label="Lagështia relative"><TextInput value={common.humidity} onChange={(humidity) => set({ humidity })} disabled={disabled} /></GField>
        <GField label="Tekniku">{employeeSelect(common.technicianName, (technicianName) => set({ technicianName }), true)}</GField>
        <GField label="Kontrolluar nga">{employeeSelect(common.checkedBy, (checkedBy) => set({ checkedBy }))}</GField>
      </div>

      <fieldset disabled={disabled} className="m-0 min-w-0 border-0 p-0 disabled:opacity-80">
        <Editor data={data} results={results} onChange={setData} disabled={disabled} />
      </fieldset>

      <div className="p-5">
        <GField label="Shënime"><TextInput value={common.notes} onChange={(notes) => set({ notes })} disabled={disabled} /></GField>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-line p-5">
        {savedAt ? <span className="text-xs text-muted">Ruajtur në {savedAt}</span> : null}
        {!common.technicianName ? <span className="text-xs text-lab-red">Zgjidhni teknikun për të ruajtur.</span> : null}
        <button type="submit" className="btn-primary" disabled={disabled || !common.technicianName}>Ruaj rezultatet</button>
      </div>
    </form>
  );
}
