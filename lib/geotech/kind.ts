import type { GeotechKind, GeotechTest } from "./types";

/**
 * Everything the app needs to know about one soil test, in one place and free
 * of React, so the store (which derives and groups) and the server-side portal
 * can read it as well as the pages.
 */
export interface GeotechKindDef<D = any, R = any> {
  kind: GeotechKind;
  /** The accredited-scope row this test certifies (AT-050 … AT-064). */
  accreditedTestId: string;
  /** Exactly `testName` in lib/accredited-tests.ts — what LabTest.testType holds. */
  testName: string;

  /** Short Albanian name for page headers and the register, e.g. "Proktor". */
  shortName: string;
  /** TESTI / TEST line of the certificate, Albanian half (upper case, with the asterisk). */
  reportTitleSq: string;
  /** TESTI / TEST line, English half. */
  reportTitleEn: string;

  /** Controlled form code, e.g. "SL-RA-GJ-7.8/1.3". */
  reportCode: string;
  /** Revision of the controlled form and the date it took effect, as the paper copy prints them. */
  reportVersion?: string;
  reportEffectiveDate?: string;

  /** The standard pre-filled on a new worksheet. */
  defaultStandard: string;
  /** True for work done on site: registered in the field register, located "Në terren / In Field". */
  field: boolean;
  /** VENDI KU ËSHTË PERFORMUAR TESTI, pre-filled. */
  defaultTestingLocation: string;

  /** A blank worksheet. */
  emptyData(): D;
  /** Everything computed from the readings. Pure; runs on every keystroke and again on save. */
  derive(data: D): R;
  /** True once there is enough on the worksheet to send it for review. */
  isReady(data: D, results: R): boolean;
  /** One line for the test and sample registers and the client portal. */
  summary(data: D, results: R): string;
  /**
   * How the saved worksheet splits into certificates: one entry per report,
   * each a list of the labels it covers (they become Report.specimenCodes).
   * Omit for one certificate per test. The report body receives its
   * 0-based index in this list.
   */
  reportGroups?(data: D, results: R): string[][];
}

/** Typed view of a saved record for one kind. */
export type GeotechRecord<D, R> = GeotechTest<D, R>;

export const LAB_LOCATION_01A = "01/A (Laboratori Fiziko-Mekanik / Physical-Mechanical laboratory)";
export const FIELD_LOCATION = "Në terren / In Field";
