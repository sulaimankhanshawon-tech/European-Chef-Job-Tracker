"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteInterview, saveInterview, type InterviewInput } from "./actions";

type Job = { id: string; employer: string; job_title: string; country: string; city: string | null };
type Application = { id: string; job_id: string; status: string };
type Interview = {
  id: string; application_id: string; interview_at: string | null; timezone: string; interview_type: string | null;
  interviewer: string | null; meeting_url: string | null; outcome: string | null; preparation_notes: string | null;
  application: Application | null; job: Job | null;
};
const types = ["Phone", "Video", "In person", "Practical test", "Trial shift", "Other"];
const outcomes = ["Scheduled", "Awaiting feedback", "Passed to next stage", "Offer received", "Rejected", "Cancelled", "Rescheduled"];
const blank: InterviewInput = { application_id: "", interview_at: "", timezone: "Asia/Riyadh", interview_type: "Video", interviewer: "", meeting_url: "", outcome: "Scheduled", preparation_notes: "" };

function localDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export default function InterviewsTable({ interviews, applications, jobs }: { interviews: Interview[]; applications: Application[]; jobs: Job[] }) {
  const router = useRouter();
  const [form, setForm] = useState<InterviewInput>({ ...blank });
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => interviews.filter((item) => {
    const text = [item.job?.employer, item.job?.job_title, item.job?.country, item.interviewer].filter(Boolean).join(" ").toLowerCase();
    return (filter === "All" || (item.outcome ?? "Scheduled") === filter) && text.includes(query.toLowerCase());
  }), [interviews, filter, query]);

  function set<K extends keyof InterviewInput>(key: K, value: InterviewInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function add() { setForm({ ...blank }); setOpen(true); setMessage(""); }
  function edit(item: Interview) {
    setForm({ id: item.id, application_id: item.application_id, interview_at: localDateTime(item.interview_at), timezone: item.timezone || "Asia/Riyadh", interview_type: item.interview_type || "Video", interviewer: item.interviewer || "", meeting_url: item.meeting_url || "", outcome: item.outcome || "Scheduled", preparation_notes: item.preparation_notes || "" });
    setOpen(true); setMessage(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    startTransition(async () => {
      const result = await saveInterview(form);
      if (result.error) { setMessage(result.error); return; }
      setMessage(result.success ?? "Saved."); setOpen(false); setForm({ ...blank }); router.refresh();
    });
  }
  function remove(id: string) {
    if (!window.confirm("Delete this interview record?")) return;
    startTransition(async () => { const result = await deleteInterview(id); setMessage(result.error ?? result.success ?? "Done."); router.refresh(); });
  }

  const upcoming = interviews.filter((i) => i.interview_at && new Date(i.interview_at).getTime() >= Date.now() && !["Cancelled", "Rejected", "Offer received"].includes(i.outcome ?? ""));
  const options = applications.map((app) => { const job = jobs.find((j) => j.id === app.job_id); return { app, job }; });

  return (
    <>
      <section className="application-overview">
        <div><strong>{interviews.length}</strong><span>Interview records</span></div>
        <div><strong>{upcoming.length}</strong><span>Upcoming interviews</span></div>
        <div><strong>{interviews.filter((i) => i.outcome === "Offer received").length}</strong><span>Offers received</span></div>
        <button className="primary-button" type="button" onClick={add} disabled={applications.length === 0}>+ Add interview</button>
      </section>
      {message && <p className="jobs-feedback" role="status">{message}</p>}
      {open && <form className="job-editor" onSubmit={submit}>
        <div className="editor-heading"><div><p className="eyebrow">INTERVIEW DETAILS</p><h2>{form.id ? "Edit interview" : "Add interview"}</h2></div><button type="button" className="text-button" onClick={() => setOpen(false)}>Close</button></div>
        <div className="editor-grid">
          <label className="wide-field">Linked application *<select required value={form.application_id} onChange={(e) => set("application_id", e.target.value)}><option value="">Choose an application</option>{options.map(({ app, job }) => <option key={app.id} value={app.id}>{job ? job.job_title + " — " + job.employer + " (" + job.country + ")" : "Application"} · {app.status}</option>)}</select></label>
          <label>Date and time<input type="datetime-local" value={form.interview_at} onChange={(e) => set("interview_at", e.target.value)} /></label>
          <label>Time zone<input required value={form.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="Asia/Riyadh or Europe/Berlin" /></label>
          <label>Interview type<select value={form.interview_type} onChange={(e) => set("interview_type", e.target.value)}>{types.map((v) => <option key={v}>{v}</option>)}</select></label>
          <label>Interviewer<input value={form.interviewer} onChange={(e) => set("interviewer", e.target.value)} placeholder="Name / role" /></label>
          <label className="wide-field">Meeting link<input type="url" value={form.meeting_url} onChange={(e) => set("meeting_url", e.target.value)} placeholder="https://..." /></label>
          <label>Status / outcome<select value={form.outcome} onChange={(e) => set("outcome", e.target.value)}>{outcomes.map((v) => <option key={v}>{v}</option>)}</select></label>
          <label className="wide-field">Preparation notes<textarea rows={4} value={form.preparation_notes} onChange={(e) => set("preparation_notes", e.target.value)} placeholder="Questions to prepare, dishes/skills to revise, employer details and follow-up actions." /></label>
        </div>
        <div className="editor-footer"><span>Time zone is recorded separately so an interview scheduled in Europe can be distinguished from Saudi local time.</span><button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving..." : "Save interview"}</button></div>
      </form>}
      <section className="applications-toolbar">
        <label>Search employer, role or interviewer<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search interview records" /></label>
        <label>Filter by outcome<select value={filter} onChange={(e) => setFilter(e.target.value)}><option>All</option>{outcomes.map((v) => <option key={v}>{v}</option>)}</select></label>
        <span>{filtered.length} of {interviews.length} records</span>
      </section>
      {filtered.length === 0 ? <section className="empty-state"><div className="empty-icon">◷</div><h2>{interviews.length ? "No matching interviews" : "No interviews scheduled yet"}</h2><p>{applications.length ? "Add an interview to an application when an employer invites you." : "Create an application record first, then link its interview here."}</p></section> :
        <div className="jobs-list">{filtered.map((item) => (
          <article className="job-card" key={item.id}>
            <div className="job-card-head"><div><p className="job-location">{item.job?.country ?? "Vacancy unavailable"} · {item.interview_type ?? "Interview"}</p><h2>{item.job?.job_title ?? "Linked vacancy"}</h2><p className="job-employer">{item.job?.employer ?? "Application not found"}</p></div><span className={item.outcome === "Offer received" ? "tag tag-verified" : "tag"}>{item.outcome ?? "Scheduled"}</span></div>
            <div className="job-meta"><span>{item.interview_at ? new Date(item.interview_at).toLocaleString() : "Date not set"} · {item.timezone}</span><span>Interviewer: {item.interviewer || "Not specified"}</span></div>
            {item.meeting_url && <p className="evidence"><a href={item.meeting_url} target="_blank" rel="noreferrer">Open meeting link ↗</a></p>}
            {item.preparation_notes && <p className="fit-notes">{item.preparation_notes}</p>}
            <div className="job-management"><button type="button" onClick={() => edit(item)}>Edit</button><button type="button" className="delete-job" onClick={() => remove(item.id)} disabled={pending}>Delete record</button></div>
          </article>
        ))}</div>}
    </>
  );
}
