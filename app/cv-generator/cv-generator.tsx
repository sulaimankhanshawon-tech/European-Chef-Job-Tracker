"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { saveDocument } from "@/app/documents/actions";

type Job = { id: string; employer: string; job_title: string; country: string; city: string | null; requirements: string | null; fit_notes: string | null; job_url: string; application_url: string | null };
type Application = { id: string; job_id: string; status: string };
type Props = { candidateName: string; currentLocation: string; jobs: Job[]; applications: Application[] };

const skills = [
  "Kitchen operations and service coordination",
  "Team leadership and supervision",
  "Food costing and cost control",
  "Inventory management",
  "Food preparation, quality and presentation",
  "Grill, Lebanese, Mediterranean, Arabic and international cuisine",
  "HACCP awareness and food hygiene",
];

function buildCv(name: string, location: string, job: Job) {
  const role = job.job_title;
  const headline = role.toUpperCase();
  return [
    name.toUpperCase(),
    location,
    "",
    headline,
    "PROFESSIONAL PROFILE",
    `Chef with 10+ years of culinary experience across Lebanese, Mediterranean, grill, Arabic and international cuisine. Experienced in kitchen operations, team leadership, food costing, inventory management and maintaining food quality during high-volume service. Currently working as a Sous Chef in Jeddah and seeking to bring practical kitchen leadership and hands-on cooking experience to a ${role} position in ${job.country}.`,
    "",
    "KEY ACHIEVEMENTS",
    "• Led a kitchen team of 9 staff.",
    "• Supported service for 400+ guests per day.",
    "• Reduced food costs by 12%.",
    "• Customer satisfaction recorded at 4.7/5.",
    "",
    "PROFESSIONAL EXPERIENCE",
    "Sous Chef | Grill Solution Restaurant (Tawoo), Jeddah, Saudi Arabia | Mar 2022 – Present",
    "• Support daily kitchen operations, food preparation and service delivery.",
    "• Coordinate kitchen staff and maintain food quality during busy service.",
    "• Apply food-costing, inventory and team-leadership experience.",
    "",
    "Junior Sous Chef | Gazal Express, Jeddah, Saudi Arabia | Feb 2021 – Mar 2022",
    "• Supported kitchen supervision, preparation and service operations.",
    "",
    "Junior Sous Chef | Zaghloul Restaurant, Beirut, Lebanon | Dec 2014 – Jul 2020",
    "• Supported kitchen operations and preparation across restaurant service.",
    "",
    "CULINARY AND MANAGEMENT SKILLS",
    ...skills.map((item) => "• " + item),
    "",
    "LANGUAGES",
    "Bengali (Native) · Arabic (Expert) · Hindi (Expert) · Urdu (Expert) · English (Intermediate)",
    "",
    "EDUCATION",
    "High School Diploma – Food & Consumer Studies",
    "",
    "TARGET ROLE",
    `${role} | ${job.employer} | ${job.country}`,
    "",
    "DRAFT REVIEW NOTE",
    "Confirm all dates, employer names, duties, language levels and education against the original CV before using this document. Add contact details and any verified certificates or qualifications only if accurate.",
  ].join("\n");
}

function buildLetter(name: string, location: string, job: Job) {
  const duties = (job.requirements || "").trim();
  const fit = (job.fit_notes || "").trim();
  return [
    "Subject: Application for " + job.job_title + " – " + job.employer,
    "",
    "Dear Hiring Manager,",
    "",
    `I am writing to express my interest in the ${job.job_title} position with ${job.employer} in ${job.country}. I am a chef based in ${location}, with more than 10 years of experience in restaurant kitchens and a background in Lebanese, Mediterranean, grill, Arabic and international cuisine.`,
    "",
    "In my current role as Sous Chef at Grill Solution Restaurant (Tawoo) in Jeddah, I contribute to kitchen operations and service delivery. My experience also includes Junior Sous Chef roles at Gazal Express in Jeddah and Zaghloul Restaurant in Beirut. I have led a team of 9 kitchen staff, supported service for more than 400 guests daily, and contributed to a 12% reduction in food costs. Customer satisfaction was recorded at 4.7/5.",
    "",
    duties ? "The vacancy information highlights the following requirements: " + duties : "I would welcome the opportunity to discuss the responsibilities and expectations of this position and how my kitchen experience may match your needs.",
    "",
    fit ? "My recorded experience-to-role notes: " + fit : "",
    "",
    `I would be pleased to discuss my experience and provide further information. I am currently based in Saudi Arabia and would require the employer to confirm whether it can support the applicable work authorisation process for an international candidate.`,
    "",
    "Thank you for considering my application. I look forward to hearing from you.",
    "",
    "Kind regards,",
    name,
    location,
    "",
    "DRAFT REVIEW NOTE",
    "Confirm the employer's international-candidate policy and work-permit support directly. This letter does not claim that sponsorship is available or guaranteed.",
  ].filter(Boolean).join("\n");
}

export default function CvGenerator({ candidateName, currentLocation, jobs, applications }: Props) {
  const router = useRouter();
  const [jobId, setJobId] = useState(jobs[0]?.id ?? "");
  const [applicationId, setApplicationId] = useState("");
  const [cv, setCv] = useState("");
  const [letter, setLetter] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"cv" | "letter">("cv");
  const job = jobs.find((item) => item.id === jobId) ?? null;
  const linkedApplications = useMemo(() => applications.filter((item) => item.job_id === jobId), [applications, jobId]);

  function generate() {
    if (!job) { setMessage("Choose a saved vacancy first."); return; }
    setCv(buildCv(candidateName, currentLocation, job));
    setLetter(buildLetter(candidateName, currentLocation, job));
    setMessage("Drafts generated. Edit and verify every detail before saving.");
  }

  async function saveDraft(kind: "cv" | "letter") {
    if (!job) return;
    const content = kind === "cv" ? cv : letter;
    if (!content.trim()) { setMessage("Generate or write the draft before saving."); return; }
    setBusy(true);
    setMessage("");
    try {
      const { data: auth, error: authError } = await createClient().auth.getUser();
      if (authError || !auth.user) { setMessage("Your session has expired. Please sign in again."); return; }
      const type = kind === "cv" ? "Tailored CV" : "Cover Letter";
      const title = kind === "cv" ? `CV – ${job.job_title} – ${job.country}` : `Cover Letter – ${job.employer} – ${job.country}`;
      const fileName = (kind === "cv" ? "tailored-cv" : "cover-letter") + "-" + job.country.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".txt";
      const file = new File([content], fileName, { type: "text/plain" });
      const path = `${auth.user.id}/${crypto.randomUUID()}-${fileName}`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage.from("candidate-documents").upload(path, file, { contentType: "text/plain", upsert: false });
      if (uploadError) { setMessage(uploadError.message); return; }
      const saved = await saveDocument({
        title, document_type: type, version_label: `Draft · ${job.job_title} · ${job.country}`,
        storage_path: path, job_id: job.id, application_id: applicationId, notes: "Generated draft. User review required before use.",
      });
      if (saved.error) {
        await supabase.storage.from("candidate-documents").remove([path]);
        setMessage(saved.error);
        return;
      }
      setMessage(saved.success || "Draft saved to your private document library.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="source-section">
      <div className="panel">
        <p className="eyebrow">STEP 1 / SELECT A VACANCY</p>
        <h2>Tailor documents to a saved job</h2>
        {!jobs.length ? <p>No open vacancies are saved yet. Add a vacancy in the Job Tracker before generating targeted documents.</p> : <>
          <div className="editor-grid">
            <label>Vacancy<select value={jobId} onChange={(e) => { setJobId(e.target.value); setApplicationId(""); setCv(""); setLetter(""); }}><option value="">Choose vacancy</option>{jobs.map((item) => <option key={item.id} value={item.id}>{item.job_title} — {item.employer} ({item.country})</option>)}</select></label>
            <label>Link to application (optional)<select value={applicationId} onChange={(e) => setApplicationId(e.target.value)}><option value="">Save as vacancy document only</option>{linkedApplications.map((item) => <option key={item.id} value={item.id}>{item.status} application</option>)}</select></label>
          </div>
          {job && <div className="job-meta"><span><strong>Employer:</strong> {job.employer}</span><span><strong>Country:</strong> {job.country}{job.city ? " · " + job.city : ""}</span><a href={job.job_url} target="_blank" rel="noreferrer">View vacancy</a></div>}
          <p className="fit-notes">Only confirmed career facts are inserted. Vacancy requirements and your saved fit notes are used as context, not treated as proof of qualifications.</p>
          <button className="primary-button" type="button" onClick={generate} disabled={!job}>Generate CV and cover letter drafts</button>
        </>}
      </div>
      {(cv || letter) && <div className="panel">
        <p className="eyebrow">STEP 2 / EDIT AND REVIEW</p>
        <div className="applications-toolbar">
          <button type="button" className={tab === "cv" ? "primary-button" : "quiet-button"} onClick={() => setTab("cv")}>Tailored CV</button>
          <button type="button" className={tab === "letter" ? "primary-button" : "quiet-button"} onClick={() => setTab("letter")}>Cover letter</button>
        </div>
        <label>{tab === "cv" ? "Editable CV draft" : "Editable cover letter draft"}<textarea className="document-draft-editor" rows={24} value={tab === "cv" ? cv : letter} onChange={(e) => tab === "cv" ? setCv(e.target.value) : setLetter(e.target.value)} /></label>
        <div className="editor-footer">
          <span>Plain-text draft · Check accuracy, formatting and local employer requirements before use.</span>
          <button className="primary-button" type="button" disabled={busy} onClick={() => saveDraft(tab)}>Save {tab === "cv" ? "CV" : "cover letter"} privately</button>
        </div>
      </div>}
      {message && <p className="jobs-feedback" role="status">{message}</p>}
      <section className="panel application-safety-panel">
        <h2>Accuracy and work-permit safeguards</h2>
        <p>This is a structured first-draft assistant, not a connected external AI service. It uses only the confirmed facts shown in the draft and the selected vacancy text. It does not invent certificates, German or other language fluency, work-permit status, or sponsorship promises. The original Master CV is never changed. No document is sent to an employer and no application is submitted.</p>
      </section>
    </section>
  );
}
