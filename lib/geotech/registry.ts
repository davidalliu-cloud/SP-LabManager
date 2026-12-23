import type { GeotechKindDef } from "./kind";
import type { GeotechKind, GeotechTest } from "./types";
import { sandCone } from "./kinds/sand-cone";
import { bulkDensity } from "./kinds/bulk-density";
import { moisture } from "./kinds/moisture";
import { proctor } from "./kinds/proctor";
import { cbr } from "./kinds/cbr";
import { hydrometer } from "./kinds/hydrometer";
import { directShear } from "./kinds/direct-shear";
import { atterberg } from "./kinds/atterberg";
import { brazilian } from "./kinds/brazilian";
import { dcp } from "./kinds/dcp";
import { oedometer } from "./kinds/oedometer";
import { vane } from "./kinds/vane";
import { sieve } from "./kinds/sieve";

/** Every soil test, in accreditation-scope order. */
export const GEOTECH_KINDS: GeotechKindDef[] = [
  sandCone,
  bulkDensity,
  moisture,
  proctor,
  cbr,
  hydrometer,
  directShear,
  atterberg,
  brazilian,
  dcp,
  oedometer,
  vane,
  sieve
];

const byKind = new Map<GeotechKind, GeotechKindDef>(GEOTECH_KINDS.map((def) => [def.kind, def]));

export function geotechKindDef(kind: GeotechKind): GeotechKindDef {
  const def = byKind.get(kind);
  if (!def) throw new Error(`Unknown geotechnical test kind: ${kind}`);
  return def;
}

/** The sample type every laboratory soil test is registered under. */
export const SOIL_SAMPLE_TYPE = "Dhe / Soil";

/**
 * The soil test a LabTest is, or undefined. Matched on the accredited test name
 * the test was created with. AT-060's name ("…(Prova braziliane)") is word for
 * word the paving-flag test AT-043's, so a Brazilian test counts only when the
 * sample is soil.
 */
export function geotechKindForTest(testType?: string, sampleType?: string): GeotechKindDef | undefined {
  if (!testType) return undefined;
  const def = GEOTECH_KINDS.find((item) => item.testName === testType || item.accreditedTestId === testType);
  if (!def) return undefined;
  if (def.kind === "brazilian" && sampleType !== undefined && sampleType !== SOIL_SAMPLE_TYPE) return undefined;
  return def;
}

export function geotechDerive(record: Pick<GeotechTest, "kind" | "data">) {
  return geotechKindDef(record.kind).derive(record.data as never);
}

/** One register line for a saved soil worksheet. */
export function geotechSummary(record: GeotechTest): string {
  const def = geotechKindDef(record.kind);
  return def.summary(record.data as never, (record.results ?? def.derive(record.data as never)) as never);
}

/** The certificates a saved soil worksheet issues, or undefined for one per test. */
export function geotechReportGroups(record: GeotechTest): string[][] | undefined {
  const def = geotechKindDef(record.kind);
  const groups = def.reportGroups?.(record.data as never, (record.results ?? def.derive(record.data as never)) as never);
  return groups && groups.length ? groups : undefined;
}

/** Split labels into certificates of at most `size` each (the sand cone sheet has three columns). */
export function chunkLabels(labels: string[], size: number): string[][] {
  const groups: string[][] = [];
  for (let i = 0; i < labels.length; i += size) groups.push(labels.slice(i, i + size));
  return groups;
}
