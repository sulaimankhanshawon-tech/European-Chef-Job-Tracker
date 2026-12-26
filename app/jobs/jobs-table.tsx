"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteJob, saveJob, type JobInput } from "./actions";
import { startApplication } from "@/app/applications/actions";

type Job = {
  id: string;
  employer: string;
  job_title: string;
  country: string;
  city: string | null;
  salary_text: string | null;
  job_status: string;
  sponsorship_status: string;
  sponsorship_evidence: string | null;
  work_permit_cost_coverage: string | null;
  evidence_url: string | null;
  job_url: string;
  application_url: string | null;
  fit_notes: string | null;
  date_found: string;
  last_checked: string;
  contract_type?: string | null;
  international_candidates_accepted?: boolean | null;
  requirements?: string | null;
  source_name?: string | null;
};

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Malta", "Romania", "Hungary", "Germany"];
const emptyForm: JobInput = {
  employer: "", job_title: "", country: "Ireland", city: "", salary_text: "",
  contract_type: "", job_status: "Open", international_candidates_accepted: "",
  sponsorship_status: "Unverified", sponsorship_evidence: "",
  work_permit_cost_coverage: "Not stated", evidence_url: "", job_url: "",
  application_url: "", requirements: "", fit_notes: "",
};

export default function JobsTable({ jobs }: { jobs: Job[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [sponsorship, setSponsorship] = useState("All");
  const [status, setStatus] = useState("All");
  const [form, setForm] = useState<JobInput>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => jobs.filter((job) => {
    const text = [job.employer, job.job_title, job.country, job.city, job.fit_notes]
      .filter(Boolean).join(" ").toLowerCase();
    return (!search || text.includes(search.toLowerCase()))
      && (sponsorship === "All" || job.sponsorship_status === sponsorship)
      && (status === "All" || job.job_status === status);
  }), [jobs, search, sponsorship, status]);

  function beginAdd() {
    setForm({ ...emptyForm });
    setEditing(false);
    setMessage("");
    setFormOpen(true);
  }

  function beginEdit(job: Job) {
    setForm({
      id: job.id, employer: job.employer, job_title: job.job_title, country: job.country,
      city: job.city ?? "", salary_text: job.salary_text ?? "", contract_type: job.contract_type ?? "",
      job_status: job.job_status, international_candidates_accepted:
        job.international_candidates_accepted === true ? "yes" : job.international_candidates_accepted === false ? "no" : "",
      sponsorship_status: job.sponsorship_status, sponsorship_evidence: job.sponsorship_evidence ?? "",
      work_permit_cost_coverage: job.work_permit_cost_coverage ?? "Not stated",
      evidence_url: job.evidence_url ?? "", job_url: job.job_url, application_url: job.application_url ?? "",
      requirements: job.requirements ?? "", fit_notes: job.fit_notes ?? "",
    });
    setEditing(true);
    setMessage("");
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function change<K extends keyof JobInput>(key: K, value: JobInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
      const result = await saveJob(form);
      if (result.error) {
        setMessage(result.error);
        return;
      }
      setMessage(result.success ?? "Saved.");
      setFormOpen(false);
      setForm({ ...emptyForm });
      router.refresh();
    });
  }

  function beginApplication(job: Job) {
    setMessage("");
    startTransition(async () => {
      const result = await startApplication(job.id);
      if (result.error) { setMessage(result.error); return; }
      if (!result.applicationId) { setMessage(result.success || "Could not open the application workspace."); return; }
      router.push(`/cv-generator?job=${encodeURIComponent(job.id)}&application=${encodeURIComponent(result.applicationId)}`);
    });
  }

  function removeJob(id: string) {
    if (!window.confirm("Delete this vacancy from your tracker? This cannot be undone.")) return;
    setMessage("");
    startTransition(async () => {
      const result = await deleteJob(id);
      setMessage(result.error ?? result.success ?? "Done.");
      router.refresh();
    });
  }

  return (
    <>
      <div className="jobs-actions">
        <div><strong>{jobs.length} saved vacancies</strong><span> · Your records are private to your account</span></div>
        <button className="primary-button add-job-button" type="button" onClick={beginAdd}>+ Add vacancy</button>
      </div>

      {message && <p className="jobs-feedback" role="status">{message}</p>}

      {formOpen && (
        <form className="job-editor" onSubmit={submitForm}>
          <div className="editor-heading">
            <div><p className="eyebrow">VACANCY DETAILS</p><h2>{editing ? "Edit vacancy" : "Add a vacancy"}</h2></div>
            <button type="button" className="text-button" onClick={() => setFormOpen(false)}>Close</button>
          </div>
          <div className="editor-grid">
            <label>Employer *<input required maxLength={180} value={form.employer} onChange={(e) => change("employer", e.target.value)} placeholder="Restaurant or company name" /></label>
            <label>Job title *<input required maxLength={160} value={form.job_title} onChange={(e) => change("job_title", e.target.value)} placeholder="Chef de Partie" /></label>
            <label>Country *<select value={form.country} onChange={(e) => change("country", e.target.value)}>{countries.map((v) => <option key={v}>{v}</option>)}</select></label>
            <label>City<input value={form.city} onChange={(e) => change("city", e.target.value)} placeholder="Dubrovnik" /></label>
            <label>Salary<input value={form.salary_text} onChange={(e) => change("salary_text", e.target.value)} placeholder="€3,000 net/month" /></label>
            <label>Contract type<input value={form.contract_type} onChange={(e) => change("contract_type", e.target.value)} placeholder="Full-time / seasonal" /></label>
            <label>Job status<select value={form.job_status} onChange={(e) => change("job_status", e.target.value)}>{["Open", "Closed", "Expired", "On hold", "Rejected", "Not suitable"].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label>Accepts international candidates<select value={form.international_candidates_accepted} onChange={(e) => change("international_candidates_accepted", e.target.value)}><option value="">Not confirmed</option><option value="yes">Yes — explicitly stated</option><option value="no">No</option></select></label>
            <label>Sponsorship status<select value={form.sponsorship_status} onChange={(e) => change("sponsorship_status", e.target.value)}>{["Verified", "Partial", "Unverified", "Not offered", "Existing permit required"].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label>Work-permit cost coverage<select value={form.work_permit_cost_coverage} onChange={(e) => change("work_permit_cost_coverage", e.target.value)}>{["Fully covered", "Partially covered", "Not stated", "Not covered"].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="wide-field">Job listing URL *<input type="url" required value={form.job_url} onChange={(e) => change("job_url", e.target.value)} placeholder="https://..." /></label>
            <label>Sponsorship evidence URL<input type="url" value={form.evidence_url} onChange={(e) => change("evidence_url", e.target.value)} placeholder="https://..." /></label>
            <label>Application URL<input type="url" value={form.application_url} onChange={(e) => change("application_url", e.target.value)} placeholder="https://..." /></label>
            <label className="wide-field">Sponsorship evidence<textarea rows={2} value={form.sponsorship_evidence} onChange={(e) => change("sponsorship_evidence", e.target.value)} placeholder="Quote or summarize the employer's work-permit and international hiring statement." /></label>
            <label className="wide-field">Requirements<textarea rows={2} value={form.requirements} onChange={(e) => change("requirements", e.target.value)} placeholder="Experience, qualifications, languages and other requirements." /></label>
            <label className="wide-field">Fit notes<textarea rows={2} value={form.fit_notes} onChange={(e) => change("fit_notes", e.target.value)} placeholder="How this vacancy matches your verified experience; note any gaps." /></label>
          </div>
          <div className="editor-footer"><span>* Required fields. A listing is not sponsorship-verified just because it is saved.</span><button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving..." : editing ? "Save changes" : "Save vacancy"}</button></div>
        </form>
      )}

      <section className="jobs-toolbar">
        <label className="jobs-search"><span>Search vacancies</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Employer, role, country or city" /></label>
        <label><span>Sponsorship evidence</span><select value={sponsorship} onChange={(e) => setSponsorship(e.target.value)}>{["All", "Verified", "Partial", "Unverified", "Not offered", "Existing permit required"].map((v) => <option key={v}>{v}</option>)}</select></label>
        <label><span>Job status</span><select value={status} onChange={(e) => setStatus(e.target.value)}>{["All", "Open", "Closed", "Expired", "On hold", "Rejected", "Not suitable"].map((v) => <option key={v}>{v}</option>)}</select></label>
        <div className="results-count">{filtered.length} of {jobs.length} jobs</div>
      </section>

      {filtered.length === 0 ? (
        <section className="empty-state">
          <div className="empty-icon">⌕</div>
          <h2>{jobs.length === 0 ? "Your job tracker is ready" : "No matching vacancies"}</h2>
          <p>{jobs.length === 0 ? "Add a vacancy manually, or save verified matches from your daily search reports. Keep the original listing and sponsorship evidence links together." : "Try changing your search or filters."}</p>
          {jobs.length === 0 && <button className="primary-button" type="button" onClick={beginAdd}>+ Add your first vacancy</button>}
        </section>
      ) : (
        <div className="jobs-list">
          {filtered.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="job-card-head">
                <div><p className="job-location">{job.city ? job.city + ", " : ""}{job.country}</p><h2>{job.job_title}</h2><p className="job-employer">{job.employer}</p></div>
                <span className={job.sponsorship_status === "Verified" ? "tag tag-verified" : "tag"}>{job.sponsorship_status} sponsorship</span>
              </div>
              <div className="job-meta"><span>Source: {job.source_name || "Manual entry"}</span><span>{job.salary_text || "Salary not stated"}</span><span>Permit costs: {job.work_permit_cost_coverage || "Not stated"}</span><span>Status: {job.job_status}</span></div>
              {job.sponsorship_evidence && <p className="evidence"><strong>Evidence:</strong> {job.sponsorship_evidence}</p>}
              {job.fit_notes && <p className="fit-notes">{job.fit_notes}</p>}
              <div className="job-card-foot"><span>Found {job.date_found} · Checked {job.last_checked}</span><div className="job-links">{job.evidence_url && <a href={job.evidence_url} target="_blank" rel="noreferrer">Sponsorship proof ↗</a>}<a href={job.job_url} target="_blank" rel="noreferrer">Job listing ↗</a>{job.application_url && <a href={job.application_url} target="_blank" rel="noreferrer">Apply ↗</a>}</div></div>
              <div className="job-management"><button type="button" className="primary-button" onClick={() => beginApplication(job)} disabled={pending || job.job_status !== "Open"}>Prepare application</button><button type="button" onClick={() => beginEdit(job)}>Edit</button><button type="button" className="delete-job" onClick={() => removeJob(job.id)} disabled={pending}>Delete</button></div>
            </article>
          ))}
        </div>
      )}
      <p className="jobs-note">Only vacancies with explicit, verifiable international-candidate and work-permit support qualify as sponsorship matches. “Unverified” does not mean eligible.</p>
    </>
  );
}
