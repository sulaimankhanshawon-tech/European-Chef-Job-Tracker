"use client";

import { useState } from "react";

type Vacancy = {
  id: string;
  employer: string;
  job_title: string;
  country: string;
  city: string | null;
  sponsorship_status: string;
  international_candidates_accepted: boolean | null;
};

type Result = {
  ok?: boolean;
  error?: string;
  taskId?: string;
  status?: string;
  message?: string;
  pauseReason?: string;
  nextAction?: string;
  fieldsFilled?: string[];
  missingRequiredFields?: string[];
  documentsRequested?: string[];
  reachedReview?: boolean;
  submitted?: boolean;
  confirmationReference?: string | null;
  confirmationText?: string | null;
  confirmationUrl?: string | null;
  summary?: string;
};

export default function ApplicationExecutionPanel({ jobs, authorizationEnabled, candidateProfileReady, hasMasterCv }: { jobs: Vacancy[]; authorizationEnabled: boolean; candidateProfileReady: boolean; hasMasterCv: boolean }) {
  const [activeJob, setActiveJob] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Record<string, Result>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function start(job: Vacancy) {
    setBusy(job.id);
    setActiveJob(job.id);
    try {
      const response = await fetch("/api/application-execution", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id, channel: "A" })
      });
      const result = await response.json() as Result;
      if (!response.ok && !result.taskId) {
        setTasks((old) => ({ ...old, [job.id]: { ...result, status: "blocked" } }));
        return;
      }
      setTasks((old) => ({ ...old, [job.id]: result }));
    } catch {
      setTasks((old) => ({ ...old, [job.id]: { status: "failed", error: "Could not contact the application engine." } }));
    } finally {
      setBusy(null);
    }
  }

  async function check(jobId: string, taskId: string) {
    setBusy(jobId);
    try {
      const response = await fetch("/api/application-execution/status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId })
      });
      const result = await response.json() as Result;
      setTasks((old) => ({ ...old, [jobId]: { ...old[jobId], ...result } }));
    } catch {
      setTasks((old) => ({ ...old, [jobId]: { ...old[jobId], error: "Could not retrieve this run. Check the same task again; do not start a duplicate." } }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel application-execution-panel">
      <div>
        <p className="eyebrow">LIVE APPLICATION PREPARATION</p>
        <h2>Prepare employer application forms</h2>
        <p>Choose an open, eligibility-qualified vacancy. The browser will inspect the exact application page, fill only supported facts and stop at final review. Submission is a separate step for the exact vacancy.</p>
        {!authorizationEnabled && <p className="channel-footnote">Standing authorization is currently disabled. Enable it in Automatic Application Engine before starting a preparation task.</p>}
      </div>
      {jobs.length === 0 ? <p>No open vacancies are currently saved in your tracker.</p> : (
        <div className="execution-vacancy-list">
          {jobs.map((job) => {
            const result = tasks[job.id];
            const taskId = result?.taskId;
            const busyHere = busy === job.id;
            return (
              <article className="execution-vacancy" key={job.id}>
                <div className="execution-vacancy-copy">
                  <strong>{job.job_title}</strong>
                  <span>{job.employer} · {job.city ? job.city + ", " : ""}{job.country}</span>
                  <small>Work permit: {job.sponsorship_status} · International candidates: {job.international_candidates_accepted === true ? "Accepted" : "Not confirmed"}</small>
                </div>
                <div className="execution-actions">
                  <button type="button" className="primary-button" disabled={!authorizationEnabled || !candidateProfileReady || !hasMasterCv || !!busy} onClick={() => start(job)}>
                    {busyHere && !taskId ? "Starting…" : "Prepare & fill form"}
                  </button>
                  {taskId && <button type="button" className="quiet-button" disabled={!!busy} onClick={() => check(job.id, taskId)}>Check status</button>}
                </div>
                {result && (
                  <div className="execution-result" aria-live="polite">
                    <strong>{result.status || (result.ok ? "Started" : "Blocked")}</strong>
                    {result.message && <p>{result.message}</p>}
                    {result.error && <p>{result.error}</p>}
                    {result.summary && <p>{result.summary}</p>}
                    {!!result.fieldsFilled?.length && <p>Fields filled: {result.fieldsFilled.join(", ")}</p>}
                    {!!result.missingRequiredFields?.length && <p>Missing information: {result.missingRequiredFields.join(", ")}</p>}
                    {!!result.documentsRequested?.length && <p>Documents requested: {result.documentsRequested.join(", ")}</p>}
                    {result.pauseReason && <p>Paused: {result.pauseReason}</p>}
                    {result.nextAction && <p>Next: {result.nextAction}</p>}
                    {result.confirmationReference && <p>Confirmation reference: {result.confirmationReference}</p>}
                    {result.confirmationUrl && <p><a href={result.confirmationUrl} target="_blank" rel="noreferrer">Open confirmation page</a></p>}
                    <small>{result.submitted ? "Submission confirmed by employer portal." : "No confirmed submission recorded."}</small>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
