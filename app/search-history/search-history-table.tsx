"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteSearchRun, saveSearchRun, type SearchRunInput } from "./actions";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Hungary", "Germany"];
const blank: SearchRunInput = { started_at: "", completed_at: "", run_type: "scheduled", countries_searched: [...countries], jobs_checked: 0, new_matches: 0, verified_sponsorship_matches: 0, report_text: "" };
type Run = SearchRunInput & { id: string; created_at: string };

function localDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toLocaleString();
}

export default function SearchHistoryTable({ runs }: { runs: Run[] }) {
  const router = useRouter();
  const [form, setForm] = useState<SearchRunInput>(blank);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const totals = useMemo(() => runs.reduce((a, r) => ({ checked: a.checked + r.jobs_checked, matches: a.matches + r.new_matches, verified: a.verified + r.verified_sponsorship_matches }), { checked: 0, matches: 0, verified: 0 }), [runs]);

  function toLocalInput(value: string) {\n  const date = new Date(value);\n  const offset = date.getTimezoneOffset();\n  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);\n}\n\nfunction add() {
    setForm({ ...blank, started_at: new Date().toISOString().slice(0, 16) });
    setEditing(false); setMessage(""); setOpen(true);
  }
  function edit(run: Run) {
    setForm({ id: run.id, started_at: toLocalInput(run.started_at), completed_at: run.completed_at ? toLocalInput(run.completed_at) : "", run_type: run.run_type, countries_searched: run.countries_searched ?? [], jobs_checked: run.jobs_checked, new_matches: run.new_matches, verified_sponsorship_matches: run.verified_sponsorship_matches, report_text: run.report_text ?? "" });
    setEditing(true); setMessage(""); setOpen(true);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    startTransition(async () => {
      const payload = { ...form, started_at: new Date(form.started_at).toISOString(), completed_at: form.completed_at ? new Date(form.completed_at).toISOString() : "" };\n      const result = await saveSearchRun(payload);
      setMessage(result.error ?? result.success ?? "Saved.");
      if (result.success) { setOpen(false); router.refresh(); }
    });
  }
  function remove(id: string) {
    if (!window.confirm("Delete this search history record?")) return;
    startTransition(async () => { const result = await deleteSearchRun(id); setMessage(result.error ?? result.success ?? "Done."); router.refresh(); });
  }

  return (
    <>
      <section className="application-overview">
        <div><strong>{runs.length}</strong><span>Recorded searches</span></div>
        <div><strong>{totals.checked}</strong><span>Vacancies checked</span></div>
        <div><strong>{totals.verified}</strong><span>Verified sponsorship matches</span></div>
        <button className="primary-button" type="button" onClick={add}>+ Record search run</button>
      </section>
      {message && <p className="jobs-feedback" role="status">{message}</p>}
      {open && <form className="job-editor" onSubmit={submit}>
        <div className="editor-heading"><div><p className="eyebrow">SEARCH RUN DETAILS</p><h2>{editing ? "Edit search record" : "Record a search run"}</h2></div><button type="button" className="text-button" onClick={() => setOpen(false)}>Close</button></div>
        <div className="editor-grid">
          <label>Started at (your local time) *<input type="datetime-local" required value={form.started_at} onChange={(e) => setForm({ ...form, started_at: e.target.value })} /></label>
          <label>Completed at<input type="datetime-local" value={form.completed_at} onChange={(e) => setForm({ ...form, completed_at: e.target.value })} /></label>
          <label>Run type<select value={form.run_type} onChange={(e) => setForm({ ...form, run_type: e.target.value })}><option value="scheduled">Scheduled</option><option value="manual">Manual</option></select></label>
          <label>Jobs checked<input type="number" min="0" max="100000" required value={form.jobs_checked} onChange={(e) => setForm({ ...form, jobs_checked: Number(e.target.value) })} /></label>
          <label>New matches<input type="number" min="0" max="100000" required value={form.new_matches} onChange={(e) => setForm({ ...form, new_matches: Number(e.target.value) })} /></label>
          <label>Verified sponsorship matches<input type="number" min="0" max="100000" required value={form.verified_sponsorship_matches} onChange={(e) => setForm({ ...form, verified_sponsorship_matches: Number(e.target.value) })} /></label>
          <div className="wide-field profile-choice-section"><h2>Countries searched *</h2><div className="profile-check-grid">{countries.map((c) => <label className="profile-check" key={c}><input type="checkbox" checked={form.countries_searched.includes(c)} onChange={(e) => setForm({ ...form, countries_searched: e.target.checked ? [...form.countries_searched, c] : form.countries_searched.filter((v) => v !== c) })} />{c}</label>)}</div></div>
          <label className="wide-field">Report summary / notes<textarea rows={4} value={form.report_text} onChange={(e) => setForm({ ...form, report_text: e.target.value })} placeholder="Paste the search report summary or record blockers and evidence." /></label>
        </div>
        <div className="editor-footer"><span>Only enter counts and results that were actually checked. This does not trigger a search.</span><button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving..." : "Save search record"}</button></div>
      </form>}
      {runs.length === 0 ? <section className="empty-state"><div className="empty-icon">⌕</div><h2>No search runs recorded yet</h2><p>Use “Record search run” after a completed manual or scheduled report. Records are not populated automatically yet.</p></section> :
        <div className="jobs-list">{runs.map((run) => <article className="job-card" key={run.id}>
          <div className="job-card-head"><div><p className="job-location">{run.run_type === "scheduled" ? "Scheduled search" : "Manual search"} · {localDate(run.started_at)}</p><h2>{run.jobs_checked} vacancies checked</h2><p className="job-employer">{run.countries_searched.join(" · ")}</p></div><span className="tag tag-verified">{run.verified_sponsorship_matches} verified</span></div>
          <div className="job-meta"><span>New matches: {run.new_matches}</span><span>Completed: {run.completed_at ? localDate(run.completed_at) : "Not recorded"}</span><span>Recorded: {localDate(run.created_at)}</span></div>
          {run.report_text && <details className="search-report-details"><summary>View report notes</summary><p>{run.report_text}</p></details>}
          <div className="job-actions"><button className="text-button" type="button" onClick={() => edit(run)}>Edit</button><button className="text-button danger-button" type="button" onClick={() => remove(run.id)} disabled={pending}>Delete</button></div>
        </article>)}</div>}
    </>
  );
}
