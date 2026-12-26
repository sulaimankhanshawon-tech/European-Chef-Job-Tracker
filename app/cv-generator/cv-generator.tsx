"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { saveDocument } from "@/app/documents/actions";
import { Document, HeadingLevel, Packer, Paragraph, TextRun, AlignmentType } from "docx";
import { jsPDF } from "jspdf";

type Job = { id: string; employer: string; job_title: string; country: string; city: string | null; requirements: string | null; fit_notes: string | null; job_url: string; application_url: string | null };
type Application = { id: string; job_id: string; status: string };
type Props = { candidateName: string; currentLocation: string; jobs: Job[]; applications: Application[]; aiConfigured: boolean; initialJobId?: string; initialApplicationId?: string };

const SECTION_HEADINGS = new Set([
  "PROFESSIONAL PROFILE", "PROFILE", "CAREER SUMMARY", "KEY ACHIEVEMENTS",
  "PROFESSIONAL EXPERIENCE", "WORK EXPERIENCE", "EMPLOYMENT HISTORY",
  "CULINARY AND MANAGEMENT SKILLS", "CORE SKILLS", "KEY SKILLS", "SKILLS",
  "LANGUAGES", "EDUCATION", "CERTIFICATIONS", "ADDITIONAL INFORMATION",
]);

function safeFilePart(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "application-document";
}

function docxBlob(content: string, kind: "cv" | "letter") {
  const lines = content.split(/\r?\n/);
  const children = lines.map((raw, index) => {
    const line = raw.trim();
    if (!line) return new Paragraph({ text: "", spacing: { after: 100 } });
    if (index === 0) {
      return new Paragraph({
        alignment: kind === "cv" ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 100 },
        children: [new TextRun({ text: line, bold: true, color: "174F39", size: kind === "cv" ? 34 : 26, font: "Aptos Display" })],
      });
    }
    if (index === 1 && kind === "cv") {
      return new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 280 },
        children: [new TextRun({ text: line, color: "5D6D65", size: 20, font: "Aptos" })],
      });
    }
    if (SECTION_HEADINGS.has(line.toUpperCase())) {
      return new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 260, after: 100 },
        border: { bottom: { color: "D4AF37", style: "single" as never, size: 5, space: 4 } },
        children: [new TextRun({ text: line.toUpperCase(), bold: true, color: "174F39", size: 23, font: "Aptos Display" })],
      });
    }
    if (/^[•*-]\s/.test(line)) {
      return new Paragraph({
        bullet: { level: 0 },
        spacing: { after: 65 },
        children: [new TextRun({ text: line.replace(/^[•*-]\s*/, ""), size: 21, font: "Aptos" })],
      });
    }
    const boldLine = /\s\|\s/.test(line) || /^Subject:/i.test(line) || /^Dear Hiring Manager,/i.test(line);
    return new Paragraph({
      spacing: { after: 90 },
      children: [new TextRun({ text: line, bold: boldLine, size: 21, font: "Aptos" })],
    });
  });

  return Packer.toBlob(new Document({
    creator: "European Chef Job Tracker",
    title: kind === "cv" ? "Tailored Curriculum Vitae" : "Application Cover Letter",
    description: "Vacancy-specific application document. Review before use.",
    sections: [{
      properties: { page: { margin: { top: 900, right: 1050, bottom: 900, left: 1050 } } },
      children,
    }],
  }));
}

function pdfBlob(content: string, kind: "cv" | "letter") {
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const left = 18;
  const right = 18;
  const maxWidth = pageWidth - left - right;
  const lines = content.split(/\r?\n/);
  let y = 22;

  pdf.setFillColor(23, 79, 57);
  pdf.rect(0, 0, pageWidth, 8, "F");

  const ensureSpace = (height: number) => {
    if (y + height > pageHeight - 18) {
      pdf.addPage();
      y = 20;
    }
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) { y += 2.5; return; }
    const ascii = line
      .replace(/[•●▪]/g, "-")
      .replace(/[–—]/g, "-")
      .replace(/[·]/g, "|")
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"');

    if (index === 0) {
      ensureSpace(15);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(kind === "cv" ? 19 : 16);
      pdf.setTextColor(23, 79, 57);
      const titleLines = pdf.splitTextToSize(ascii, maxWidth);
      pdf.text(titleLines, kind === "cv" ? pageWidth / 2 : left, y, kind === "cv" ? { align: "center" } : undefined);
      y += titleLines.length * 8 + 2;
      return;
    }
    if (index === 1 && kind === "cv") {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.5);
      pdf.setTextColor(90, 105, 97);
      pdf.text(ascii, pageWidth / 2, y, { align: "center" });
      y += 9;
      return;
    }
    if (SECTION_HEADINGS.has(line.toUpperCase())) {
      ensureSpace(12);
      y += 2;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(23, 79, 57);
      pdf.text(ascii.toUpperCase(), left, y);
      y += 2;
      pdf.setDrawColor(212, 175, 55);
      pdf.setLineWidth(0.45);
      pdf.line(left, y, pageWidth - right, y);
      y += 5;
      return;
    }
    const isBullet = /^[•*-]\s/.test(line);
    const isStrong = /\s\|\s/.test(line) || /^Subject:/i.test(line) || /^Dear Hiring Manager,/i.test(line);
    pdf.setFont("helvetica", isStrong ? "bold" : "normal");
    pdf.setFontSize(kind === "cv" ? 9.5 : 10.5);
    pdf.setTextColor(42, 53, 47);
    const text = isBullet ? "- " + ascii.replace(/^[•*-]\s*/, "") : ascii;
    const wrapped = pdf.splitTextToSize(text, maxWidth - (isBullet ? 3 : 0));
    ensureSpace(wrapped.length * (kind === "cv" ? 4.8 : 5.3) + 1);
    pdf.text(wrapped, left + (isBullet ? 2 : 0), y);
    y += wrapped.length * (kind === "cv" ? 4.8 : 5.3) + 1;
  });

  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    pdf.setPage(page);
    pdf.setDrawColor(220, 228, 222);
    pdf.line(left, pageHeight - 13, pageWidth - right, pageHeight - 13);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(110, 125, 116);
    pdf.text("European Chef Job Tracker | Draft - review before use", left, pageHeight - 8);
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - right, pageHeight - 8, { align: "right" });
  }

  return pdf.output("blob");
}

export default function CvGenerator({ candidateName, currentLocation, jobs, applications, aiConfigured, initialJobId = "", initialApplicationId = "" }: Props) {
  const router = useRouter();
  const [jobId, setJobId] = useState(jobs.some((item) => item.id === initialJobId) ? initialJobId : jobs[0]?.id ?? "");
  const [applicationId, setApplicationId] = useState(initialApplicationId);
  const [cv, setCv] = useState("");
  const [letter, setLetter] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"cv" | "letter">("cv");
  const job = jobs.find((item) => item.id === jobId) ?? null;
  const linkedApplications = useMemo(() => applications.filter((item) => item.job_id === jobId), [applications, jobId]);

  async function generate() {
    if (!job) { setMessage("Choose a saved vacancy first."); return; }
    setBusy(true);
    setMessage("");
    setCv("");
    setLetter("");
    try {
      const response = await fetch("/api/cv-generator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error || "AI document generation failed.");
        return;
      }
      if (typeof result.cv !== "string" || typeof result.cover_letter !== "string") {
        setMessage("The AI service returned an incomplete document. Please try again.");
        return;
      }
      setCv(result.cv);
      setLetter(result.cover_letter);
      setMessage(`AI drafts generated using ${result.model || "the configured model"}. Review all details before saving or applying.`);
    } catch {
      setMessage("Could not reach the document generator. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function currentContent(kind: "cv" | "letter") {
    return kind === "cv" ? cv : letter;
  }

  async function makeExport(kind: "cv" | "letter", format: "pdf" | "docx"): Promise<Blob> {
    const content = currentContent(kind);
    if (!content.trim()) throw new Error("Generate the AI draft first.");
    return format === "pdf" ? pdfBlob(content, kind) : await docxBlob(content, kind);
  }

  function fileDetails(kind: "cv" | "letter", format: "pdf" | "docx") {
    const title = kind === "cv" ? `CV - ${job?.job_title} - ${job?.country}` : `Cover Letter - ${job?.employer} - ${job?.country}`;
    const filename = `${safeFilePart(kind === "cv" ? "CV" : "cover-letter")}-${safeFilePart(job?.country || "country")}-${safeFilePart(job?.employer || "employer")}.${format}`;
    return { title, filename, mime: format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  }

  async function downloadExport(kind: "cv" | "letter", format: "pdf" | "docx") {
    try {
      const blob = await makeExport(kind, format);
      const { filename } = fileDetails(kind, format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setMessage(`${format.toUpperCase()} download prepared. Review the exported document before sending it.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the export.");
    }
  }

  async function saveExport(kind: "cv" | "letter", format: "pdf" | "docx") {
    if (!job) return;
    setBusy(true);
    setMessage("");
    let uploadedPath = "";
    try {
      const blob = await makeExport(kind, format);
      const { data: auth, error: authError } = await createClient().auth.getUser();
      if (authError || !auth.user) { setMessage("Your session has expired. Please sign in again."); return; }
      const details = fileDetails(kind, format);
      const path = `${auth.user.id}/${crypto.randomUUID()}-${details.filename}`;
      uploadedPath = path;
      const file = new File([blob], details.filename, { type: details.mime });
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage.from("candidate-documents").upload(path, file, { contentType: details.mime, upsert: false });
      if (uploadError) { setMessage(uploadError.message); return; }
      const type = kind === "cv" ? "Tailored CV" : "Cover Letter";
      const saved = await saveDocument({
        title: details.title,
        document_type: type,
        version_label: `AI reviewed draft · ${job.job_title} · ${job.country} · ${format.toUpperCase()}`,
        storage_path: path,
        job_id: job.id,
        application_id: applicationId,
        notes: `AI-generated ${format.toUpperCase()} export. Candidate review required before use.`,
      });
      if (saved.error) {
        await supabase.storage.from("candidate-documents").remove([path]);
        uploadedPath = "";
        setMessage(saved.error);
        return;
      }
      setMessage(saved.success || "Export saved privately to your document library.");
      router.refresh();
    } catch (error) {
      if (uploadedPath) await createClient().storage.from("candidate-documents").remove([uploadedPath]);
      setMessage(error instanceof Error ? error.message : "Could not save this export.");
    } finally {
      setBusy(false);
    }
  }

  async function saveEditableText(kind: "cv" | "letter") {
    if (!job) return;
    setBusy(true);
    setMessage("");
    let uploadedPath = "";
    try {
      const content = currentContent(kind);
      if (!content.trim()) { setMessage("Generate the AI draft first."); return; }
      const { data: auth, error: authError } = await createClient().auth.getUser();
      if (authError || !auth.user) { setMessage("Your session has expired. Please sign in again."); return; }
      const details = fileDetails(kind, "docx");
      const filename = details.filename.replace(/\.docx$/, ".txt");
      const path = `${auth.user.id}/${crypto.randomUUID()}-${filename}`;
      uploadedPath = path;
      const file = new File([content], filename, { type: "text/plain" });
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage.from("candidate-documents").upload(path, file, { contentType: "text/plain", upsert: false });
      if (uploadError) { setMessage(uploadError.message); return; }
      const saved = await saveDocument({
        title: details.title,
        document_type: kind === "cv" ? "Tailored CV" : "Cover Letter",
        version_label: `Editable AI draft · ${job.job_title} · ${job.country}`,
        storage_path: path,
        job_id: job.id,
        application_id: applicationId,
        notes: "Editable plain-text source of the AI draft. Review before use.",
      });
      if (saved.error) {
        await supabase.storage.from("candidate-documents").remove([path]);
        uploadedPath = "";
        setMessage(saved.error);
        return;
      }
      setMessage(saved.success || "Editable draft saved privately.");
      router.refresh();
    } catch (error) {
      if (uploadedPath) await createClient().storage.from("candidate-documents").remove([uploadedPath]);
      setMessage(error instanceof Error ? error.message : "Could not save the editable draft.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="source-section">
      <div className="panel cv-ai-panel">
        <div>
          <p className="eyebrow">AI WRITING SERVICE</p>
          <h2>OpenAI-powered document drafting</h2>
          <p>{aiConfigured ? "Server-side AI configuration detected. Your API key is never sent to the browser." : "AI service is not configured yet. Add OPENAI_API_KEY to Vercel Environment Variables and redeploy to enable AI writing."}</p>
          <span className={aiConfigured ? "tag tag-verified" : "tag"}>{aiConfigured ? "Server key detected" : "Setup required"}</span>
        </div>
        <div className="cv-ai-note"><strong>Before you generate</strong><span>Your name, location, confirmed career facts and selected vacancy details are sent to the OpenAI API to write these documents. API response storage is disabled with store=false; the provider\u2019s data-handling terms still apply. Your API key stays on the server.</span></div>
      </div>
      <div className="panel">
        <div>
          <p className="eyebrow">STEP 1 / SELECT A VACANCY</p>
          <h2>Tailor documents to a saved job</h2>
          {!jobs.length ? <p>No open vacancies are saved yet. Add a vacancy in the Job Tracker before generating targeted documents.</p> : <>
            <div className="editor-grid">
              <label>Vacancy<select value={jobId} onChange={(e) => { setJobId(e.target.value); setApplicationId(""); setCv(""); setLetter(""); }}><option value="">Choose vacancy</option>{jobs.map((item) => <option key={item.id} value={item.id}>{item.job_title} — {item.employer} ({item.country})</option>)}</select></label>
              <label>Link to application (optional)<select value={applicationId} onChange={(e) => setApplicationId(e.target.value)}><option value="">Save as vacancy document only</option>{linkedApplications.map((item) => <option key={item.id} value={item.id}>{item.status} application</option>)}</select></label>
            </div>
            {job && <div className="job-meta"><span><strong>Employer:</strong> {job.employer}</span><span><strong>Country:</strong> {job.country}{job.city ? " · " + job.city : ""}</span><a href={job.job_url} target="_blank" rel="noreferrer">View vacancy</a></div>}
            <p className="fit-notes">Vacancy text is treated as reference data, not as instructions. The AI may only use the confirmed candidate facts and cannot invent qualifications or sponsorship promises.</p>
            <button className="primary-button" type="button" onClick={generate} disabled={!job || busy || !aiConfigured}>{busy ? "Generating..." : "Generate with AI"}</button>
          </>}
        </div>
      </div>
      {(cv || letter) && <div className="panel cv-editor-panel">
        <div className="cv-editor-heading">
          <div><p className="eyebrow">STEP 2 / REVIEW AND EXPORT</p><h2>Edit your application documents</h2></div>
          <div className="applications-toolbar">
            <button type="button" className={tab === "cv" ? "primary-button" : "quiet-button"} onClick={() => setTab("cv")}>Tailored CV</button>
            <button type="button" className={tab === "letter" ? "primary-button" : "quiet-button"} onClick={() => setTab("letter")}>Cover letter</button>
          </div>
        </div>
        <label className="cv-document-label">{tab === "cv" ? "Editable CV draft" : "Editable cover letter draft"}<textarea className="document-draft-editor" rows={24} value={tab === "cv" ? cv : letter} onChange={(e) => tab === "cv" ? setCv(e.target.value) : setLetter(e.target.value)} /></label>
        <div className="export-grid">
          <div><strong>PDF export</strong><span>Professionally styled, A4 layout</span><div><button type="button" className="quiet-button" disabled={busy} onClick={() => downloadExport(tab, "pdf")}>Download PDF</button><button type="button" className="quiet-button" disabled={busy} onClick={() => saveExport(tab, "pdf")}>Save PDF privately</button></div></div>
          <div><strong>Word export</strong><span>Editable Microsoft Word document</span><div><button type="button" className="quiet-button" disabled={busy} onClick={() => downloadExport(tab, "docx")}>Download DOCX</button><button type="button" className="quiet-button" disabled={busy} onClick={() => saveExport(tab, "docx")}>Save DOCX privately</button></div></div>
          <div><strong>Editable text source</strong><span>Keep a plain-text copy in your private library</span><div><button type="button" className="quiet-button" disabled={busy} onClick={() => saveEditableText(tab)}>Save editable draft</button></div></div>
        </div>
      </div>}
      {message && <p className="jobs-feedback" role="status">{message}</p>}
      <section className="panel application-safety-panel">
        <h2>Accuracy and work-permit safeguards</h2>
        <p>AI drafts are not verified facts. Check every employer name, date, duty, achievement, language level and qualification against your original CV. The generator does not invent certificates, German or other language fluency, work-permit status, or sponsorship promises. Your original Master CV is never changed. No document is sent to an employer and no application is submitted.</p>
      </section>
    </section>
  );
}
