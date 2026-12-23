/**
 * Geotechnical (soil) tests — the "GJEOTEKNIKE - DHERA" family of the
 * accreditation scope, AT-050 to AT-064 (the two plate tests, AT-056 and
 * AT-057, have their own worksheets and are not part of this module).
 *
 * Every other family in the register keeps one state collection per test. Here
 * the thirteen tests share one collection, `geotechTests`, and one record
 * shape: the fields every soil certificate prints (dates, conditions, where the
 * soil came from, who tested it) live on the record, and what is particular to
 * the test — the readings and what is derived from them — lives in `data` and
 * `results`, whose shape the record's `kind` decides. Each kind is described
 * once, in lib/geotech/kinds/<kind>.ts, and the worksheet, the store, the
 * report and the register summaries all read that description, so adding a
 * soil test means writing one file per layer instead of touching eleven.
 */

export type GeotechKind =
  | "sandCone"
  | "bulkDensity"
  | "moisture"
  | "proctor"
  | "cbr"
  | "hydrometer"
  | "directShear"
  | "atterberg"
  | "brazilian"
  | "dcp"
  | "oedometer"
  | "vane"
  | "sieve";

export interface GeotechTest<D = Record<string, unknown>, R = Record<string, unknown>> {
  id: string;
  testId: string;
  kind: GeotechKind;

  standard?: string;
  /** DATA E MARRJES SË POROSISË — field tests print it instead of a sampling date. */
  orderDate?: string;
  samplingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  testingLocation?: string;
  temperature?: string;
  humidity?: string;

  // Where the soil was taken. Every soil certificate has room for these; a
  // field left empty is simply not printed.
  /** KAMPIONI / SAMPLE — what the material is, as the client named it. */
  sampleDescription?: string;
  /** SHTRESA / LAYER. */
  layer?: string;
  /** VENDI I MARRJES SË MOSTRËS / SAMPLING LOCATION (also piketa / chainage). */
  samplingLocation?: string;
  /** SHPIMI Nr. / BOREHOLE No. */
  boreholeNo?: string;
  /** THELLËSIA / DEPTH, as written (e.g. "2.00–2.50 m"). */
  depth?: string;

  technicianName: string;
  checkedBy?: string;
  notes?: string;

  /** The readings, shaped by `kind`. */
  data: D;
  /** What the store derived from `data` when it was saved, shaped by `kind`. */
  results: R;

  createdAt: string;
  updatedAt?: string;
}

/** The record fields shared by every kind — what the worksheet header edits. */
export type GeotechCommon = Omit<GeotechTest, "id" | "testId" | "kind" | "data" | "results" | "createdAt" | "updatedAt">;

/** What a worksheet hands the store to save. */
export interface GeotechSaveInput<D = Record<string, unknown>> extends GeotechCommon {
  kind: GeotechKind;
  data: D;
}
