"use client";

import { useMemo, useState } from "react";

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
};

export default function JobsTable({ jobs }: { jobs: Job[] }) {
  const [search, setSearch] = useState("");
  const [sponsorship, setSponsorship] = useState("All");
  const [status, setStatus] = useState("All");

  const filtered = useMemo(() => jobs.filter((job) => {
    const text = [job.employer, job.job_title, job.country, job.city, job.fit_notes]
      .filter(Boolean).join(" ").toLowerCase();
    return (!search || text.includes(search.toLowerCase()))
      && (sponsorship === "All" || job.sponsorship_status === sponsorship)
      && (status === "All" || job.job_status === status);
  }), [jobs, search, sponsorship, status]);

  return (
    <>
      <section className="jobs-toolbar">
        <label className="jobs-search">
          <span>Search vacancies</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Employer, role, country or city" />
        </label>
        <label>
          <span>Sponsorship evidence</span>
          <select value={sponsorship} onChange={(e) => setSponsorship(e.target.value)}>
            {["All", "Verified", "Partial", "Unverified", "Not offered", "Existing permit required"].map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <label>
          <span>Job status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {["All", "Open", "Closed", "Expired", "On hold", "Rejected", "Not suitable"].map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <div className="results-count">{filtered.length} of {jobs.length} jobs</div>
      </section>

      {filtered.length === 0 ? (
        <section className="empty-state">
          <div className="empty-icon">⌕</div>
          <h2>{jobs.length === 0 ? "Your job tracker is ready" : "No matching vacancies"}</h2>
          <p>{jobs.length === 0 ? "Verified vacancies will appear here when they are saved to your account. Each record keeps its sponsorship evidence and original job link together." : "Try changing your search or filters."}</p>
        </section>
      ) : (
        <div className="jobs-list">
          {filtered.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="job-card-head">
                <div>
                  <p className="job-location">{job.city ? job.city + ", " : ""}{job.country}</p>
                  <h2>{job.job_title}</h2>
                  <p className="job-employer">{job.employer}</p>
                </div>
                <span className={job.sponsorship_status === "Verified" ? "tag tag-verified" : "tag"}>{job.sponsorship_status} sponsorship</span>
              </div>
              <div className="job-meta">
                <span>{job.salary_text || "Salary not stated"}</span>
                <span>Permit costs: {job.work_permit_cost_coverage || "Not stated"}</span>
                <span>Status: {job.job_status}</span>
              </div>
              {job.sponsorship_evidence && <p className="evidence"><strong>Evidence:</strong> {job.sponsorship_evidence}</p>}
              {job.fit_notes && <p className="fit-notes">{job.fit_notes}</p>}
              <div className="job-card-foot">
                <span>Found {job.date_found} · Checked {job.last_checked}</span>
                <div className="job-links">
                  {job.evidence_url && <a href={job.evidence_url} target="_blank" rel="noreferrer">Sponsorship proof ↗</a>}
                  <a href={job.job_url} target="_blank" rel="noreferrer">Job listing ↗</a>
                  {job.application_url && <a href={job.application_url} target="_blank" rel="noreferrer">Apply ↗</a>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="jobs-note">Only vacancies with explicit, verifiable international-candidate and work-permit support qualify as sponsorship matches. “Unverified” does not mean eligible.</p>
    </>
  );
}
