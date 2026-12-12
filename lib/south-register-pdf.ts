import { formatEuropeanDate } from "./date-format";

/**
 * The southern-coast cube register, drawn to a PDF as it stands on screen.
 *
 * Built in the browser from the rows already filtered and sorted on the page,
 * so the sheet is exactly what the user is looking at. A4 landscape, header and
 * footer repeated, and a row is only placed when the whole of it fits the open
 * page so nothing is cut across a break.
 */
const PAGE_WIDTH_MM = 297;
const PAGE_HEIGHT_MM = 210;
const MARGIN_MM = 10;
const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_MM * 2;
const HEADER_HEIGHT_MM = 22;
const FOOTER_HEIGHT_MM = 8;
const CONTENT_TOP_MM = MARGIN_MM + HEADER_HEIGHT_MM;
const CONTENT_BOTTOM_MM = PAGE_HEIGHT_MM - MARGIN_MM - FOOTER_HEIGHT_MM;

const INK = { r: 23, g: 23, b: 23 };
const BAND = { r: 242, g: 240, b: 238 };

export type SouthRegisterPdfRow = {
  date: string;
  casting: string;
  client: string;
  project: string;
  sample: string;
  element: string;
  kind: string;
  strengthClass: string;
  age: string;
  result: string;
  reports: string;
  status: string;
};

export type SouthRegisterPdfInput = {
  periodLabel: string;
  filterSummary: string;
  rows: SouthRegisterPdfRow[];
};

type Column = {
  header: string;
  width: number;
  value: (row: SouthRegisterPdfRow) => string;
};

function fit(pdf: any, text: string, widthMm: number) {
  const available = widthMm - 2;
  if (pdf.getTextWidth(text) <= available) return text;
  let cut = text;
  while (cut.length > 1 && pdf.getTextWidth(`${cut}…`) > available) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function columns(): Column[] {
  const cols: Column[] = [
    { header: "Data", width: 20, value: (r) => r.date },
    { header: "Klienti", width: 30, value: (r) => r.client },
    { header: "Projekti", width: 30, value: (r) => r.project },
    { header: "Kampioni", width: 26, value: (r) => r.sample },
    { header: "Elementi", width: 0, value: (r) => r.element },
    { header: "Lloji", width: 16, value: (r) => r.kind },
    { header: "Klasa", width: 18, value: (r) => r.strengthClass },
    { header: "Mosha", width: 14, value: (r) => r.age },
    { header: "Rezultati", width: 36, value: (r) => r.result },
    { header: "Raporti", width: 28, value: (r) => r.reports },
    { header: "Statusi", width: 22, value: (r) => r.status }
  ];
  const fixed = cols.reduce((sum, col) => sum + col.width, 0);
  const element = cols.find((col) => col.header === "Elementi");
  if (element) element.width = Math.max(28, CONTENT_WIDTH_MM - fixed);
  return cols;
}

export async function buildSouthRegisterPdf(input: SouthRegisterPdfInput): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  const cols = columns();

  let y = CONTENT_TOP_MM;
  let page = 1;

  function header() {
    pdf.setTextColor(INK.r, INK.g, INK.b);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.text("REGJISTRI I KUBEVE — LABORATORI JUG", PAGE_WIDTH_MM / 2, MARGIN_MM + 4, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text("Kube & karota betoni — Vlorë, Palasë, Dhërmi, Himarë", PAGE_WIDTH_MM / 2, MARGIN_MM + 8.5, { align: "center" });

    const line = [
      input.periodLabel,
      input.filterSummary,
      `${input.rows.length} teste`,
      `Lëshuar: ${formatEuropeanDate(new Date().toISOString())}`
    ]
      .filter(Boolean)
      .join("   ·   ");
    pdf.setFontSize(8);
    pdf.text(fit(pdf, line, CONTENT_WIDTH_MM), PAGE_WIDTH_MM / 2, MARGIN_MM + 13.5, { align: "center" });

    pdf.setDrawColor(INK.r, INK.g, INK.b);
    pdf.setLineWidth(0.4);
    pdf.line(MARGIN_MM, CONTENT_TOP_MM - 3, PAGE_WIDTH_MM - MARGIN_MM, CONTENT_TOP_MM - 3);
  }

  function footer() {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(120, 120, 120);
    pdf.text("SARP & LAB sh.p.k. · Laboratori Jug · ISO/IEC 17025", MARGIN_MM, PAGE_HEIGHT_MM - MARGIN_MM + 2);
    pdf.text(`Faqe ${page}`, PAGE_WIDTH_MM - MARGIN_MM, PAGE_HEIGHT_MM - MARGIN_MM + 2, { align: "right" });
    pdf.setTextColor(INK.r, INK.g, INK.b);
  }

  const headHeight = 7;
  const rowHeightMm = 5.4;

  function head() {
    pdf.setFillColor(BAND.r, BAND.g, BAND.b);
    pdf.rect(MARGIN_MM, y, CONTENT_WIDTH_MM, headHeight, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.5);
    let x = MARGIN_MM;
    for (const column of cols) {
      pdf.text(fit(pdf, column.header, column.width), x + 1, y + 4.8);
      x += column.width;
    }
    y += headHeight;
  }

  function newPage() {
    footer();
    pdf.addPage();
    page += 1;
    header();
    y = CONTENT_TOP_MM;
    head();
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
  }

  header();
  head();

  if (!input.rows.length) {
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text("Asnjë test nuk përputhet me filtrat e zgjedhur.", MARGIN_MM, y + 7);
    pdf.setTextColor(INK.r, INK.g, INK.b);
    footer();
    return pdf.output("blob");
  }

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  for (const row of input.rows) {
    if (y + rowHeightMm > CONTENT_BOTTOM_MM) newPage();
    let x = MARGIN_MM;
    for (const column of cols) {
      pdf.text(fit(pdf, column.value(row), column.width), x + 1, y + 3.8);
      x += column.width;
    }
    pdf.setDrawColor(222, 222, 222);
    pdf.setLineWidth(0.1);
    pdf.line(MARGIN_MM, y + rowHeightMm, PAGE_WIDTH_MM - MARGIN_MM, y + rowHeightMm);
    y += rowHeightMm;
  }

  footer();
  return pdf.output("blob");
}
