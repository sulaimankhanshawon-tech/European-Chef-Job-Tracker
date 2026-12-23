"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { importDailyReport } from "./actions";

const example = `{
  "searchRun": {
    "started_at": "2026-12-24T08:00:00+03:00",
    "completed_at": "2026-12-24T08:05:00+03:00",
    "countries_searched": ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Hungary", "Germany"],
    "jobs_checked": 25,
    "new_matches": 1,
    "verified_sponsorship_matches": 1,
    "report_text": "Short summary of the search."
  },
  "jobs": [
    {
      "employer": "Restaurant name",
      "job_title": "Chef de Partie",
      "country": "Croatia",
      "city": "Dubrovnik",
      "salary_text": "€3,000 net/month",
      "contract_type": "Seasonal full-time",
      "international_candidates_accepted": true,
      "sponsorship_status": "Verified",
      "sponsorship_evidence": "Employer explicitly states that it fully covers the work permit.",
      "work_permit_cost_coverage": "Fully covered",
      "evidence_url": "https://example.com/sponsorship-proof",
      "job_url": "https://example.com/job-listing",
      "application_url": "https://example.com/apply",
      "requirements": "Relevant role requirements.",
      "fit_notes": "Compare requirements honestly with the candidate CV.",
      "date_found": "2026-12-24",
      "last_checked": "2026-12-24",
      "source_name": "Employer careers page"
    }
  ]
}`;

export default function DailyReportImport() {
  const router = useRouter();
  const [raw, setRaw] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    startTransition(async () => {
      const result = await importDailyReport(raw);
      if (result.error) {
        setIsError(true);
        setMessage(result.error);
        return;
      }
      setMessage(result.success ?? "Import completed.");
      setRaw("");
      router.refresh();
    });
  }

  return (
    <form className="job-editor import-editor" onSubmit={submit}>
      <div className="editor-heading">
        <div><p className="eyebrow">REPORT DATA</p><h2>Paste JSON import block</h2></div>
        <button type="button" className="text-button" onClick={() => setRaw(example)}>Load example</button>
      </div>
      <label className="import-json-label">Daily report JSON
        <textarea className="import-json" required rows={18} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Paste the complete JSON block here..." spellCheck={false} />
      </label>
      {message && <p className={isError ? "import-error" : "jobs-feedback"} role="status">{message}</p>}
      <div className="editor-footer"><span>Up to 100 verified vacancies per import. Existing job URLs are updated rather than duplicated.</span><button className="primary-button" type="submit" disabled={pending || !raw.trim()}>{pending ? "Importing..." : "Import report to dashboard"}</button></div>
    </form>
  );
}
