"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/ui/page-header";
import { analysisShareUrl, newAnalysisToken } from "@/lib/analysis-link";
import { buildClientAnalysis, formatPeriod, monthPeriod } from "@/lib/client-analysis";
import { storePdfBlob } from "@/lib/pdf";
import { buildSummaryPdf, imageAsDataUrl, type SummaryChart } from "@/lib/summary-pdf";
import { formatInternational, toWhatsAppNumber, whatsAppLink } from "@/lib/phone";
import { formatEuropeanDate } from "@/lib/date-format";
import { money } from "@/lib/offer-fields";
import { useLabStore } from "@/lib/lab-store";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * As much of a test name as an upright column label can carry.
 *
 * "Percaktimi i karakteristikave fiziko-mekanike te produkteve termoizoluese"
 * is eighty characters. Cut at a word where there is one, so the label ends
 * on a word rather than mid-syllable; the tooltip has the whole name.
 */
function shortTestLabel(label: string) {
  const text = String(label);
  if (text.length <= 26) return text;
  const cut = text.slice(0, 26);
  const space = cut.lastIndexOf(" ");
  return `${(space > 12 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** A measured figure to the places it is reported to, or a dash. */
function figure(value: number | undefined, places = 2) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value.toFixed(places) : "—";
}

/**
 * Përmbledhje e punës për klientin — the analysis that goes to a client each
 * month, and the sheet that goes in front of an invoice.
 *
 * It answers, for a period the operator chooses: what did you send us, what did
 * we test, what did we issue, how long did it take, and what were the concrete
 * strengths. The report table at the bottom is the part that faces the invoice —
 * it is the list the client can tick off against their own records.
 *
 * Rejected reports are absent by design. They were never issued, so they are
 * not work to bill for, and a voided number on a client's summary invites a
 * question with no good answer.
 */
export default function ClientAnalysisPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const store = useLabStore();

  const period = useMemo(() => {
    const fallback = monthPeriod();
    const from = search.get("from") || fallback.from;
    const to = search.get("to") || fallback.to;
    return from <= to ? { from, to } : { from: to, to: from };
  }, [search]);

  const analysis = useMemo(
    () => buildClientAnalysis(store, params.id, period),
    [
      store.clients,
      store.projects,
      store.samples,
      store.tests,
      store.reports,
      store.concreteTests,
      store.offers,
      params.id,
      period
    ]
  );

  const record = store.clientAnalyses.find(
    (row) => row.clientId === params.id && row.from === period.from && row.to === period.to
  );
  const mintedToken = useRef(newAnalysisToken());
  const token = record?.shareToken ?? mintedToken.current;
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [pdfState, setPdfState] = useState<"idle" | "working" | "error">("idle");
  const [pdfError, setPdfError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendMessage, setSendMessage] = useState("");
  // The summary itself still goes to the address on the client card — that is
  // the one the lab keeps correct. These are the people copied on it.
  const [cc, setCc] = useState("");
  /**
   * Whether this summary carries what the period is worth.
   *
   * On by default, because the sheet exists mostly to go in front of an
   * invoice. Off when it is going to a site engineer, or to a client who is
   * being shown what was tested and not what it cost — the same reports, the
   * same dates, without the two price columns and the valuation under them.
   *
   * The choice is part of generating the PDF rather than a view setting: the
   * link a client opens resolves to the stored file, so whatever was turned
   * off when it was made is off for whoever opens it.
   */
  const [includePricing, setIncludePricing] = useState(true);

  const whatsApp = toWhatsAppNumber(analysis.client?.phone);

  /**
   * Renders the sheet to a PDF, stores it, and files the record — which is what
   * makes the /a/ link resolve. Sending is a separate press, because the sheet
   * should be looked at before it goes to a client.
   */
  async function storePdf() {
    const surface = surfaceRef.current;
    if (!surface || !analysis.client) return;
    setPdfState("working");
    setPdfError("");
    try {
      const name = `analiza-${analysis.client.clientCode}-${period.from}-${period.to}`;

      // Only the charts are photographed. Everything else is drawn as text in
      // the PDF, which is what lets a table break between rows instead of
      // through one, and keeps the file small and the numbers selectable.
      const [{ default: html2canvas }, logoDataUrl, accreditationDataUrl] = await Promise.all([
        import("html2canvas"),
        imageAsDataUrl("/brand/sarp-logo.png"),
        imageAsDataUrl("/brand/da-accreditation.png")
      ]);

      const charts: SummaryChart[] = [];
      for (const node of Array.from(surface.querySelectorAll<HTMLElement>(".summary-chart"))) {
        const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff", logging: false });
        charts.push({ dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height });
      }

      const blob = await buildSummaryPdf({
        analysis,
        issuedBy: store.users.find((user) => user.id === store.currentUserId)?.fullName ?? "—",
        logoDataUrl,
        accreditationDataUrl,
        charts,
        includePricing
      });
      const pdfUrl = await storePdfBlob(blob, name, record?.pdfUrl);
      store.saveClientAnalysis({ clientId: params.id, from: period.from, to: period.to, pdfUrl, shareToken: token });
      setPdfState("idle");
    } catch (error) {
      setPdfState("error");
      setPdfError(error instanceof Error ? error.message : "Gabim i panjohur gjatë gjenerimit të PDF-së.");
    }
  }

  function shareUrl() {
    return analysisShareUrl(window.location.origin, analysis.client!.clientCode, token);
  }

  function confirmResend() {
    if (!record?.sentAt) return true;
    const when = new Date(record.sentAt).toLocaleString("sq-AL");
    return window.confirm(
      `Kjo përmbledhje u dërgua tashmë${record.sentTo ? ` te ${record.sentTo}` : ""} (${when}).\n\nDëshironi ta dërgoni përsëri?`
    );
  }

  /**
   * Sends from njoftime@ with the PDF attached, through the same Graph route
   * the reports use. Not a mailto: no mail client will attach a file, and the
   * server reads the PDF and the address from the register rather than taking
   * the browser's word for what it is sending to whom.
   *
   * `testToSelf` routes it to the sender instead of the client, so a summary can
   * be looked at as the client will receive it before it actually goes.
   */
  async function sendByEmail(testToSelf: boolean) {
    if (!record?.pdfUrl || sending) return;
    if (!testToSelf && (!analysis.client?.email || !confirmResend())) return;
    setSending(true);
    setSendMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      const response = await fetch("/api/client-analysis/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`
        },
        body: JSON.stringify({ clientId: params.id, from: period.from, to: period.to, cc, testToSelf })
      });
      const result = (await response.json()) as { ok: boolean; error?: string; sentTo?: string; copiedTo?: string };
      if (!result.ok) {
        setSendMessage(`Nuk u dërgua: ${result.error ?? "gabim i panjohur"}`);
        return;
      }
      if (testToSelf) {
        setSendMessage(`Kopje testuese u dërgua te ${result.sentTo}. Përmbledhja nuk u shënua si e dërguar.`);
        return;
      }
      const reached = [result.sentTo, result.copiedTo].filter(Boolean).join(", ");
      store.recordClientAnalysisSent(params.id, period.from, period.to, reached, "email");
      setSendMessage(
        `Përmbledhja u dërgua te ${result.sentTo}${result.copiedTo ? `, me kopje te ${result.copiedTo}` : ""} me PDF-në bashkëngjitur.`
      );
    } catch (error) {
      setSendMessage(error instanceof Error ? error.message : "Dërgimi dështoi.");
    } finally {
      setSending(false);
    }
  }

  function sendByWhatsApp() {
    if (!record?.pdfUrl || !whatsApp.ok || !confirmResend()) return;
    const message = [
      "Pershendetje,",
      "",
      `Permbledhja e punes laboratorike per ${formatPeriod(period)}:`,
      "",
      shareUrl(),
      "",
      "SARP & LAB sh.p.k."
    ].join("\n");
    window.open(whatsAppLink(whatsApp.e164, message), "_blank", "noopener");
    store.recordClientAnalysisSent(params.id, period.from, period.to, formatInternational(whatsApp.e164), "whatsapp");
  }

  if (!analysis.client) return <PageHeader title="Klienti nuk u gjet" />;

  const { client } = analysis;
  const nothing = analysis.samplesReceived === 0 && analysis.testsCompleted === 0 && analysis.reportsIssued === 0;

  return (
    <>
      {/*
        Landscape, because the cube table has eleven columns and a client should
        not have to turn the page sideways to read their own results. @page is
        global when printing, which is harmless: only one page prints at a time.
      */}
      <style>{`@media print { @page { size: A4 landscape; margin: 10mm; } }`}</style>

      <div className="no-print">
        <PageHeader
          title={`Përmbledhje — ${client.clientName}`}
          description={`${client.clientCode} · ${formatPeriod(period)}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/clients/${client.id}`} className="btn-secondary">
                Kthehu te klienti
              </Link>
              <button onClick={() => window.print()} className="btn-primary">
                Printo / PDF
              </button>
            </div>
          }
        />
      </div>

      <section className="no-print mb-6 rounded-lg border border-line bg-lab-porcelain p-4">
        {/* Set before generating, not after: the stored PDF is what the client
            link opens, so this decides what leaves the laboratory. */}
        <label className="mb-3 flex w-fit items-start gap-2.5 rounded-md border border-line bg-white px-3 py-2.5">
          <input
            type="checkbox"
            checked={includePricing}
            onChange={(event) => setIncludePricing(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-lab-burgundy"
          />
          <span className="text-sm">
            <span className="font-semibold text-ink">Përfshi çmimet dhe vlerën</span>
            <span className="mt-0.5 block text-xs leading-5 text-muted">
              {includePricing
                ? "Përmbledhja do të dalë me kolonat e çmimit dhe vlerën e punimeve për periudhën."
                : "Përmbledhja do të dalë vetëm me punën e kryer — pa çmime, pa nëntotal dhe pa total."}
            </span>
          </span>
        </label>
        <label className="mt-3 block max-w-md">
          <span className="mb-1 block text-xs font-semibold text-ink">Kopje (Cc)</span>
          <input
            value={cc}
            onChange={(event) => setCc(event.target.value)}
            placeholder="bosh — disa adresa ndahen me presje"
            className="input w-full bg-white"
          />
          <span className="mt-1 block text-[11px] text-muted">
            Marrësi kryesor mbetet {client.email || "adresa e kartelës së klientit"}. Kopja testuese shkon vetëm te
            ju, pa Cc.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={storePdf} disabled={pdfState === "working"} className="btn-primary disabled:bg-slate-300">
            {pdfState === "working" ? "Duke gjeneruar…" : record?.pdfUrl ? "Rigjenero PDF-në" : "Gjenero dhe ruaj PDF-në"}
          </button>

          <button
            onClick={() => sendByEmail(false)}
            disabled={!record?.pdfUrl || !client.email || sending}
            className="btn-success disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {sending ? "Duke dërguar…" : "Dërgo me email"}
          </button>

          <button
            onClick={() => sendByEmail(true)}
            disabled={!record?.pdfUrl || sending}
            className="btn-secondary disabled:cursor-not-allowed disabled:opacity-60"
          >
            Kopje testuese te vetja
          </button>

          <button
            onClick={sendByWhatsApp}
            disabled={!record?.pdfUrl || !whatsApp.ok}
            className="rounded-md bg-[#25D366] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#1DA851] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Dërgo me WhatsApp
          </button>

          {record?.pdfUrl ? (
            <a href={record.pdfUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
              Shiko PDF-në e ruajtur
            </a>
          ) : null}
        </div>

        {/* Why the send buttons wait: the link a client opens resolves through
            the stored PDF, so there is nothing to send until one exists. */}
        {!record?.pdfUrl ? (
          <p className="mt-2 text-xs text-muted">
            Gjeneroni PDF-në së pari — linku që hap klienti çon te dokumenti i ruajtur.
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted">
            Linku i klientit: <span className="font-semibold text-ink">/a/{client.clientCode}-{token}</span>
            {record.sentAt ? (
              <>
                {" · "}dërguar {record.sentVia === "whatsapp" ? "me WhatsApp" : "me email"}
                {record.sentTo ? ` te ${record.sentTo}` : ""} më {new Date(record.sentAt).toLocaleString("sq-AL")}
              </>
            ) : null}
          </p>
        )}

        {!client.email ? (
          <p className="mt-1 text-xs text-amber-800">Klienti nuk ka email të regjistruar.</p>
        ) : null}
        {!whatsApp.ok ? (
          <p className="mt-1 text-xs text-amber-800">
            {whatsApp.reason === "not-a-mobile"
              ? "Numri i klientit nuk është celular, prandaj nuk mund të marrë WhatsApp."
              : "Klienti nuk ka numër celulari për WhatsApp."}
          </p>
        ) : null}
        {pdfState === "error" ? <p className="mt-2 text-xs text-lab-red">{pdfError}</p> : null}
        {sendMessage ? <p className="mt-2 text-xs font-medium text-ink">{sendMessage}</p> : null}
      </section>

      {/* The printed sheet. Everything inside carries its own heading, because a
          page that leaves the screen has to say what it is without the app
          around it. */}
      {/*
        Deliberately not `print-surface`. That class belongs to the reports and
        carries their rules with it: the PDF path pins it to 210mm portrait and
        a readability rule flattens every bold weight. Applied here it squeezed
        a landscape sheet into a portrait column and took the emphasis off the
        strengths. The summary gets its own surface, and its own print rules.
      */}
      <div ref={surfaceRef} className="summary-sheet space-y-6 rounded-md bg-white p-6">
        {/* The sheet's own header. On screen as well as in print: the operator
            should see the document the client will receive, not a version of it. */}
        <header className="grid grid-cols-[170px_1fr_90px] items-start gap-4 border-b-2 border-black pb-3">
          <img src="/brand/sarp-logo.png" alt="SARP & LAB" className="h-auto w-[168px]" />
          <div className="pt-1 text-center">
            <div className="text-[15px] font-bold uppercase tracking-wide text-black">
              Përmbledhje e punës laboratorike
            </div>
            <div className="text-[11px] italic text-black/70">Laboratory work summary</div>
            <div className="mt-2 text-[13px] font-semibold text-black">{client.clientName}</div>
            <div className="text-[11px] text-black/80">
              {client.clientCode}
              {client.address ? ` · ${client.address}` : ""}
            </div>
          </div>
          <img
            src="/brand/da-accreditation.png"
            alt="DA akreditim ISO/IEC 17025 LT 069"
            className="ml-auto h-auto w-[88px]"
          />
        </header>

        <div className="grid grid-cols-2 gap-x-8 gap-y-1 border-b border-black/30 pb-2 text-[11px] text-black sm:grid-cols-4">
          <HeaderField label="Periudha / Period" value={formatPeriod(period)} />
          <HeaderField label="Lëshuar më / Issued" value={formatEuropeanDate(new Date().toISOString())} />
          <HeaderField label="Raporte / Reports" value={String(analysis.reportsIssued)} />
          <HeaderField
            label="Lëshoi / Issued by"
            value={store.users.find((user) => user.id === store.currentUserId)?.fullName ?? "—"}
          />
        </div>

        {nothing ? (
          <div className="rounded-lg border border-line bg-lab-porcelain p-6 text-sm text-ink">
            <div className="font-semibold">Asnjë aktivitet për këtë periudhë.</div>
            <p className="mt-1 text-xs text-muted">
              Nuk ka mostra të pranuara, teste të përfunduara apo raporte të lëshuara për {client.clientName} midis{" "}
              {formatPeriod(period)}.
            </p>
          </div>
        ) : null}

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Mostra të pranuara" value={analysis.samplesReceived} />
          <Tile label="Teste të përfunduara" value={analysis.testsCompleted} />
          <Tile label="Raporte të lëshuara" value={analysis.reportsIssued} />
          <Tile
            label="Kohë mesatare (ditë)"
            value={analysis.averageTurnaroundDays ?? "—"}
            hint="Nga pranimi i mostrës deri në lëshimin e raportit"
          />
        </section>

        {/* Two across: landscape has the width, and the volume by test and the
            month-by-month flow read against each other. */}
        <div className="grid gap-6 lg:grid-cols-2">
        {analysis.byTestType.length ? (
          <section className="summary-chart surface-card p-4">
            <h2 className="text-sm font-semibold text-ink">Testet sipas tipit</h2>
            <p className="mt-0.5 text-xs text-muted">Teste të përfunduara dhe raporte të lëshuara në periudhë.</p>
            <div className="mt-4 h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analysis.byTestType} margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e6e6e6" />
                  {/* The names are far longer than any upright column is wide, so
                      the axis carries as much as fits and the tooltip, which is
                      given the value untouched, still names the test in full. */}
                  <XAxis
                    dataKey="label"
                    interval={0}
                    angle={-35}
                    textAnchor="end"
                    height={118}
                    tickFormatter={shortTestLabel}
                    tick={{ fontSize: 10 }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="tests" name="Teste" fill="#6B1D3F" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="reports" name="Raporte" fill="#C9A227" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        ) : null}

        {analysis.byMonth.length > 1 ? (
          <section className="summary-chart surface-card p-4">
            <h2 className="text-sm font-semibold text-ink">Rrjedha sipas mujore</h2>
            <p className="mt-0.5 text-xs text-muted">Vetëm kur periudha përfshin më shumë se një muaj.</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analysis.byMonth} margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e6e6e6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="samples" name="Mostra" stroke="#1F4E79" strokeWidth={2} />
                  <Line type="monotone" dataKey="tests" name="Teste" stroke="#6B1D3F" strokeWidth={2} />
                  <Line type="monotone" dataKey="reports" name="Raporte" stroke="#C9A227" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        ) : null}

        </div>

        {analysis.byTestType.length ? (
          <section className="surface-card overflow-hidden">
            <header className="flex items-baseline justify-between gap-3 border-b border-line bg-lab-porcelain px-4 py-2.5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Raportet sipas tipit të testit</h2>
                <p className="text-xs text-muted">
                  Mostrat, testet dhe numrat e raporteve për çdo tip testimi.
                </p>
              </div>
              <span className="whitespace-nowrap text-xs text-muted">{analysis.byTestType.length} tipe</span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] text-sm">
                <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2">Testimi</th>
                    <th className="px-4 py-2 text-right">Mostra</th>
                    <th className="px-4 py-2 text-right">Teste</th>
                    <th className="px-4 py-2 text-right">Raporte</th>
                    <th className="px-4 py-2">Nr. e raporteve</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.byTestType.map((row) => (
                    <tr key={row.label} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5 align-top text-ink">{row.label}</td>
                      <td className="px-4 py-2.5 text-right align-top tabular-nums">{row.samples}</td>
                      <td className="px-4 py-2.5 text-right align-top tabular-nums">{row.tests}</td>
                      <td className="px-4 py-2.5 text-right align-top tabular-nums">{row.reports}</td>
                      {/* Listed, not counted twice: the count is already in the
                          column beside it, and what a client needs here is the
                          numbers themselves to tick off against their file. */}
                      <td className="px-4 py-2.5 align-top text-[12px] leading-5 tabular-nums text-muted">
                        {row.reportNumbers.length ? row.reportNumbers.join(", ") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {analysis.bySampleType.length ? (
          <section className="surface-card overflow-hidden">
            <header className="flex items-baseline justify-between gap-3 border-b border-line bg-lab-porcelain px-4 py-2.5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Sipas tipit të mostrës</h2>
                <p className="text-xs text-muted">
                  Mostra të pranuara, teste të përfunduara dhe raporte të lëshuara, sipas materialit.
                </p>
              </div>
              <span className="whitespace-nowrap text-xs text-muted">{analysis.bySampleType.length} tipe</span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2">Tipi i mostrës</th>
                    <th className="px-4 py-2 text-right">Mostra</th>
                    <th className="px-4 py-2 text-right">Teste</th>
                    <th className="px-4 py-2 text-right">Raporte</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.bySampleType.map((row) => (
                    <tr key={row.type} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5 text-ink">{row.type}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{row.samples}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{row.tests}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{row.reports}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-line bg-lab-porcelain/60 text-sm font-semibold">
                  <tr>
                    <td className="px-4 py-2.5 text-ink">Gjithsej</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{analysis.samplesReceived}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{analysis.testsCompleted}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{analysis.reportsIssued}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        ) : null}

        {analysis.projects.length ? (
          <section className="surface-card overflow-hidden">
            <header className="border-b border-line bg-lab-porcelain px-4 py-2.5">
              <h2 className="text-sm font-semibold text-ink">Objektet</h2>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2">Objekti</th>
                    <th className="px-4 py-2 text-right">Mostra</th>
                    <th className="px-4 py-2 text-right">Teste</th>
                    <th className="px-4 py-2 text-right">Raporte</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.projects.map((project) => (
                    <tr key={project.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5 text-ink">{project.name}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{project.samples}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{project.tests}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{project.reports}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {analysis.concreteRows.length ? (
          <section className="surface-card overflow-hidden">
            <header className="flex items-baseline justify-between gap-3 border-b border-line bg-lab-porcelain px-4 py-2.5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Rezistenca në shtypje — kubikë betoni</h2>
                <p className="text-xs text-muted">
                  Çdo set kubikësh: data e betonimit, data e provës, mosha dhe rezultatet.
                </p>
              </div>
              {/* The averages used to be stated under a chart of them, which is
                  gone; they belong beside the results they are drawn from. */}
              <span className="whitespace-nowrap text-xs text-muted">
                {analysis.concreteRows.reduce((sum, row) => sum + row.cubes.length, 0)} kubikë ·{" "}
                {analysis.concreteRows.length} sete
                {analysis.concrete
                  ? ` · mesatarja ${analysis.concrete.averageStrengthMpa} MPa · ${analysis.concrete.minStrengthMpa}–${analysis.concrete.maxStrengthMpa} MPa`
                  : ""}
              </span>
            </header>
            <div className="overflow-x-auto">
              {/* One line per cube, every column filled on every line even where
                  it repeats. A sheet whose continuation rows are blank reads
                  only from the top down: it cannot be sorted, filtered or cut
                  and pasted into the client's own records, and a page break in
                  the wrong place leaves a row that says nothing about itself.
                  The repetition costs a little ink and makes every line stand
                  on its own. */}
              <table className="w-full min-w-[64rem] text-[12px]">
                <thead className="border-b border-line text-left text-[10px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2">Kubi</th>
                    <th className="px-3 py-2">Objekti / elementi</th>
                    <th className="px-3 py-2">Impianti</th>
                    <th className="px-3 py-2">Klasa</th>
                    <th className="px-3 py-2">Betonimi</th>
                    <th className="px-3 py-2">Prova</th>
                    <th className="px-3 py-2 text-right">Mosha</th>
                    <th className="px-3 py-2 text-right">Pesha (kg)</th>
                    <th className="px-3 py-2 text-right">Ngarkesa (kN)</th>
                    <th className="px-3 py-2 text-right">Rezistenca (MPa)</th>
                    <th className="px-3 py-2">Targa</th>
                    <th className="px-3 py-2">Raporti</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.concreteRows.flatMap((row, rowIndex) => [
                    ...row.cubes.map((cube, cubeIndex) => (
                      <tr
                        key={`${row.sampleCode}-${row.ageDays}-${rowIndex}-${cube.specimenCode}-${cubeIndex}`}
                        className={cubeIndex === 0 ? "border-t border-line" : ""}
                      >
                        <td className="whitespace-nowrap px-3 py-1.5 font-semibold tabular-nums text-ink">
                          {cube.specimenCode}
                        </td>
                        <td className="px-3 py-1.5 text-ink">
                          {row.element}
                          {row.projectName && row.projectName !== "—" ? (
                            <span className="block text-[11px] text-muted">{row.projectName}</span>
                          ) : null}
                        </td>
                        {/* The cube's own plant where its plate line named one, since a
                            pour can arrive from two; otherwise the pour's. */}
                        <td className="whitespace-nowrap px-3 py-1.5">
                          {cube.batchingPlant ?? row.batchingPlant ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{row.strengthClass}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{formatEuropeanDate(row.castingDate)}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{formatEuropeanDate(row.testDate)}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">
                          {cube.ageDays ? `${cube.ageDays} d` : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {typeof cube.weightKg === "number" && cube.weightKg > 0 ? cube.weightKg.toFixed(2) : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {typeof cube.loadKn === "number" && cube.loadKn > 0 ? cube.loadKn.toFixed(1) : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-ink">
                          {typeof cube.strengthMpa === "number" && cube.strengthMpa > 0
                            ? cube.strengthMpa.toFixed(2)
                            : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-[11px] uppercase">{cube.truckPlate ?? "—"}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{row.reportNumber}</td>
                      </tr>
                    )),
                    /* The set's own average, which is the figure its certificate
                       declares — and, until the sets were cut per certificate,
                       a figure this sheet could not have stated honestly. */
                    <tr key={`${row.sampleCode}-${rowIndex}-average`} className="bg-lab-porcelain/60 font-semibold">
                      <td className="px-3 py-1.5 text-ink" colSpan={9}>
                        Mesatarja e setit — {row.sampleCode}
                        {row.strengthClass && row.strengthClass !== "—" ? ` · ${row.strengthClass}` : ""}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-ink">{figure(row.averageMpa)}</td>
                      <td className="px-3 py-1.5" />
                      <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{row.reportNumber}</td>
                    </tr>
                  ])}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-4 py-2 text-[11px] leading-5 text-muted">
              Mesatarja është e kubikëve të këtij seti. Konformiteti me klasën vlerësohet sipas EN 206 mbi të gjithë
              derdhjen dhe nuk deklarohet këtu.
            </p>
          </section>
        ) : null}

        {analysis.steelRows.length ? (
          <section className="surface-card overflow-hidden">
            <header className="flex items-baseline justify-between gap-3 border-b border-line bg-lab-porcelain px-4 py-2.5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Karakteristikat mekanike — shufra çeliku</h2>
                <p className="text-xs text-muted">
                  Çdo set shufrash: diametri, pesha njësi, rrjedhshmëria, tërheqja dhe zgjatimi.
                </p>
              </div>
              <span className="whitespace-nowrap text-xs text-muted">
                {analysis.steelRows.reduce((sum, row) => sum + row.bars.length, 0)} shufra ·{" "}
                {analysis.steelRows.length} sete
                {analysis.steel
                  ? ` · mesataret Re ${figure(analysis.steel.averageYieldMpa, 1)} MPa · Rm ${figure(
                      analysis.steel.averageTensileMpa,
                      1
                    )} MPa · Rm/Re ${figure(analysis.steel.averageRatio)} · A ${figure(
                      analysis.steel.averageElongationPercent,
                      1
                    )}%`
                  : ""}
              </span>
            </header>
            <div className="overflow-x-auto">
              {/* One line per bar, as the cube sheet has one line per cube, and
                  then the set's own averages — which are the four figures its
                  certificate declares. */}
              <table className="w-full min-w-[64rem] text-[12px]">
                <thead className="border-b border-line text-left text-[10px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-3 py-2">Kampioni</th>
                    <th className="px-3 py-2">Objekti / elementi</th>
                    <th className="px-3 py-2 text-right">Ø nom. (mm)</th>
                    <th className="px-3 py-2 text-right">Ø real (mm)</th>
                    <th className="px-3 py-2 text-right">Pn (kg/m)</th>
                    <th className="px-3 py-2 text-right">Re (MPa)</th>
                    <th className="px-3 py-2 text-right">Rm (MPa)</th>
                    <th className="px-3 py-2 text-right">Rm/Re</th>
                    <th className="px-3 py-2 text-right">A (%)</th>
                    <th className="px-3 py-2">Prova</th>
                    <th className="px-3 py-2">Raporti</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.steelRows.flatMap((row, rowIndex) => [
                    ...row.bars.map((bar, barIndex) => (
                      <tr
                        key={`${row.sampleCode}-${rowIndex}-${bar.specimenCode}-${barIndex}`}
                        className={barIndex === 0 ? "border-t border-line" : ""}
                      >
                        <td className="whitespace-nowrap px-3 py-1.5 font-semibold tabular-nums text-ink">
                          {bar.specimenCode}
                        </td>
                        <td className="px-3 py-1.5 text-ink">
                          {row.element}
                          {row.projectName && row.projectName !== "—" ? (
                            <span className="block text-[11px] text-muted">{row.projectName}</span>
                          ) : null}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {bar.nominalDiameterMm ? `Ø ${figure(bar.nominalDiameterMm, 0)}` : "—"}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{figure(bar.actualDiameterMm)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{figure(bar.unitWeightKgPerM, 3)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{figure(bar.yieldStrengthMpa, 1)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-ink">
                          {figure(bar.tensileStrengthMpa, 1)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{figure(bar.ratio)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{figure(bar.elongationPercent, 1)}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{formatEuropeanDate(row.testDate)}</td>
                        <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{row.reportNumber}</td>
                      </tr>
                    )),
                    <tr key={`${row.sampleCode}-${rowIndex}-average`} className="bg-lab-porcelain/60 font-semibold">
                      <td className="px-3 py-1.5 text-ink" colSpan={5}>
                        Mesatarja e setit — {row.sampleCode}
                        {row.nominalDiameterMm ? ` · Ø ${figure(row.nominalDiameterMm, 0)} mm` : ""}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{figure(row.averageYieldMpa, 1)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-ink">
                        {figure(row.averageTensileMpa, 1)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{figure(row.averageRatio)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {figure(row.averageElongationPercent, 1)}
                      </td>
                      <td className="px-3 py-1.5" />
                      <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{row.reportNumber}</td>
                    </tr>
                  ])}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-4 py-2 text-[11px] leading-5 text-muted">
              Re — rrjedhshmëria, Rm — rezistenca në tërheqje, A — zgjatimi pas këputjes, Pn — pesha njësi. Mesatarja
              është e shufrave të këtij seti, si në raportin përkatës. Klasa e çelikut dhe kufijtë e saj deklarohen në
              raportin e testimit.
            </p>
          </section>
        ) : null}

        {analysis.reportRows.length ? (
          <section className="surface-card overflow-hidden">
            <header className="flex items-baseline justify-between gap-3 border-b border-line bg-lab-porcelain px-4 py-2.5">
              <h2 className="text-sm font-semibold text-ink">Raportet e lëshuara</h2>
              <span className="text-xs text-muted">{analysis.reportRows.length}</span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] text-sm">
                <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2">Nr. raporti</th>
                    <th className="px-4 py-2">Nr. regjistri</th>
                    <th className="px-4 py-2">Objekti</th>
                    <th className="px-4 py-2">Testi</th>
                    <th className="px-4 py-2">Data</th>
                    <th className="px-4 py-2">Kodi</th>
                    {includePricing ? <th className="px-4 py-2 text-right">Çmimi</th> : null}
                    {includePricing ? <th className="px-4 py-2 text-right">Vlera</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {analysis.reportRows.map((row) => (
                    <tr key={row.reportNumber} className="border-b border-line/70 last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-ink">{row.reportNumber}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{row.sampleCode}</td>
                      <td className="px-4 py-2.5">{row.projectName}</td>
                      <td className="px-4 py-2.5">{row.testType}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{formatEuropeanDate(row.issuedAt)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums" title={row.caution}>
                        {row.code ?? <span className="text-red-700">pa kod</span>}
                      </td>
                      {includePricing ? (
                        <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                          {row.unitPrice === undefined ? "—" : money(row.unitPrice)}
                        </td>
                      ) : null}
                      {includePricing ? (
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums">
                          {row.value === undefined ? "—" : money(row.value)}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {includePricing && analysis.pricing.lines.length ? (
          <section className="surface-card overflow-hidden">
            <header className="flex items-baseline justify-between gap-3 border-b border-line bg-lab-porcelain px-4 py-2.5">
              <h2 className="text-sm font-semibold text-ink">Vlera e punimeve për periudhën</h2>
              <span className="text-xs text-muted">
                {analysis.pricing.offerNumbers.length
                  ? `Sipas ofertës ${analysis.pricing.offerNumbers.map((nr) => `SL-OF-${nr}/2026`).join(", ")}`
                  : "Sipas listës 2026"}
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[46rem] text-sm">
                <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2">Kodi</th>
                    <th className="px-4 py-2">Testimi</th>
                    <th className="px-4 py-2">Njësia</th>
                    <th className="px-4 py-2 text-right">Sasia</th>
                    <th className="px-4 py-2 text-right">Çmimi njësi</th>
                    <th className="px-4 py-2 text-right">Vlera (pa TVSH)</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.pricing.lines.map((line) => (
                    <tr key={`${line.code}-${line.unitPrice}`} className="border-b border-line/70">
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular-nums text-ink">{line.code}</td>
                      <td className="px-4 py-2.5">
                        {line.name}
                        {line.source === "catalogue" || line.caution ? (
                          <span className="mt-0.5 block text-xs text-amber-700">
                            {line.caution ?? "Jashtë ofertës së pranuar; çmimuar me listën 2026."}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-muted">{line.unit}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{line.reports}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{money(line.unitPrice)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{money(line.value)}</td>
                    </tr>
                  ))}
                  <tr className="border-b border-line bg-lab-porcelain">
                    <td className="px-4 py-2.5 font-semibold" colSpan={5}>
                      Nëntotali (pa TVSH)
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                      {money(analysis.pricing.subtotal)}
                    </td>
                  </tr>
                  <tr className="border-b border-line">
                    <td className="px-4 py-2.5" colSpan={5}>
                      TVSH {Math.round(analysis.pricing.vatRate * 100)}%
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{money(analysis.pricing.vat)}</td>
                  </tr>
                  <tr className={analysis.pricing.framework ? "border-b border-line" : "bg-lab-porcelain"}>
                    <td className={`px-4 py-2.5${analysis.pricing.framework ? "" : " text-base font-bold"}`} colSpan={5}>
                      {analysis.pricing.framework ? "Vlera e punës së kryer (me TVSH)" : "TOTALI (me TVSH)"}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right tabular-nums${
                        analysis.pricing.framework ? "" : " text-base font-bold"
                      }`}
                    >
                      {money(analysis.pricing.total)} ALL
                    </td>
                  </tr>
                  {/* On a framework contract the lines above are evidence, not
                      the bill: the client pays the agreed rate whether the
                      month was busy or quiet. */}
                  {analysis.pricing.framework ? (
                    <>
                      <tr className="border-b border-line">
                        <td className="px-4 py-2.5" colSpan={5}>
                          Tarifa mujore e kontratës{" "}
                          {analysis.pricing.framework.offerNumbers.map((nr) => `SL-OF-${nr}/2026`).join(", ")} ×{" "}
                          {analysis.pricing.framework.months} muaj
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {money(analysis.pricing.framework.rate)} / muaj
                        </td>
                      </tr>
                      <tr className="bg-lab-porcelain">
                        <td className="px-4 py-2.5 text-base font-bold" colSpan={5}>
                          PËR FATURIM (me TVSH)
                        </td>
                        <td className="px-4 py-2.5 text-right text-base font-bold tabular-nums">
                          {money(analysis.pricing.framework.contracted * (1 + analysis.pricing.vatRate))} ALL
                        </td>
                      </tr>
                    </>
                  ) : null}
                </tbody>
              </table>
            </div>
            {analysis.pricing.unpriced ? (
              <p className="border-t border-line bg-red-50 px-4 py-2.5 text-xs leading-5 text-red-800">
                {analysis.pricing.unpriced} raport
                {analysis.pricing.unpriced === 1 ? "" : "e"} nuk u çmimuan sepse nuk lidhen me asnjë kod të katalogut
                dhe nuk janë përfshirë në total.
              </p>
            ) : null}
          </section>
        ) : null}

        <p className="text-xs leading-5 text-muted">
          Mostrat numërohen sipas datës së pranimit, testet sipas datës së përfundimit dhe raportet sipas datës së
          lëshimit — një mostër e pranuar në fund të muajit testohet dhe raportohet në muajin pasardhës. Raportet e
          refuzuara nuk përfshihen.
        </p>
      </div>
    </>
  );
}

function HeaderField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="font-semibold uppercase tracking-wide text-black/60">{label}: </span>
      <span className="tabular-nums text-black">{value}</span>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="text-2xl font-bold tabular-nums text-ink">{value}</div>
      <div className="mt-1 text-sm font-medium text-ink">{label}</div>
      {hint ? <div className="mt-1 text-xs leading-4 text-muted">{hint}</div> : null}
    </div>
  );
}
