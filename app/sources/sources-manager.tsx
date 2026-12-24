"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteSource, saveSource, setSourceActive } from "./actions";
import { createClient } from "@/lib/supabase/client";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Hungary", "Germany"];
type Source = { id: string; source_name: string; country: string; feed_url: string; source_type: string; is_active: boolean; last_checked_at: string | null; last_check_status: string; last_check_message: string | null };
type Finding = { id: string; title: string; vacancy_url: string; summary: string | null; published_at: string | null; first_seen_at: string; role_match: boolean; sponsorship_status: string; sponsorship_evidence: string | null; evidence_url: string | null; review_notes: string | null; source_id: string };

export default function SourcesManager({ sources, findings }: { sources: Source[]; findings: Finding[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ source_name: "", country: "Ireland", feed_url: "", source_type: "rss" });
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [checking, setChecking] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    startTransition(async () => {
      const result = await saveSource(form);
      setMessage(result.error ?? result.success ?? "Saved.");
      if (result.success) { setForm({ source_name: "", country: "Ireland", feed_url: "", source_type: "rss" }); setOpen(false); router.refresh(); }
    });
  }
  function toggle(source: Source) {
    startTransition(async () => { const result = await setSourceActive(source.id, !source.is_active); setMessage(result.error ?? result.success ?? "Updated."); router.refresh(); });
  }
  function remove(source: Source) {
    if (!window.confirm("Delete this feed and all findings collected from it?")) return;
    startTransition(async () => { const result = await deleteSource(source.id); setMessage(result.error ?? result.success ?? "Deleted."); router.refresh(); });
  }

  return <>
    <section className="application-overview">
      <div><strong>{sources.length}</strong><span>Registered feeds</span></div>
      <div><strong>{sources.filter((s) => s.is_active).length}</strong><span>Active feeds</span></div>
      <div><strong>{findings.length}</strong><span>Collected candidates</span></div>
      <button className="primary-button" type="button" disabled={checking || pending || sources.filter((s) => s.is_active).length === 0} onClick={async () => { setChecking(true); setMessage(""); try { const supabase = createClient(); const { data, error } = await supabase.functions.invoke("check-job-feeds", { body: {} }); if (error) throw error; setMessage(data?.message ?? "Feed check finished."); router.refresh(); } catch (e) { setMessage(e instanceof Error ? e.message : "Feed check failed."); } finally { setChecking(false); } }}>{checking ? "Checking feeds..." : "Check feeds now"}</button><button className="primary-button" type="button" onClick={() => { setOpen(!open); setMessage(""); }}>+ Add source</button>
    </section>
    {message && <p className="jobs-feedback" role="status">{message}</p>}
    {open && <form className="job-editor" onSubmit={submit}>
      <div className="editor-heading"><div><p className="eyebrow">NEW MONITORING SOURCE</p><h2>Add RSS / Atom feed</h2></div><button className="text-button" type="button" onClick={() => setOpen(false)}>Close</button></div>
      <div className="editor-grid">
        <label>Source name *<input required maxLength={160} value={form.source_name} onChange={(e) => setForm({ ...form, source_name: e.target.value })} placeholder="Employer careers feed / job board" /></label>
        <label>Country *<select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>{countries.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Feed format *<select value={form.source_type} onChange={(e) => setForm({ ...form, source_type: e.target.value })}><option value="rss">RSS</option><option value="atom">Atom</option></select></label>
        <label className="wide-field">Public HTTPS feed URL *<input required type="url" value={form.feed_url} onChange={(e) => setForm({ ...form, feed_url: e.target.value })} placeholder="https://example.com/jobs/feed.xml" /></label>
      </div>
      <div className="editor-footer"><span>Use a public feed URL. A normal careers-page URL is not an RSS/Atom feed.</span><button className="primary-button" disabled={pending}>{pending ? "Saving..." : "Save source"}</button></div>
    </form>}
    <section className="source-section">
      <div className="source-section-heading"><div><p className="eyebrow">YOUR SOURCES</p><h2>Registered feeds</h2></div></div>
      {sources.length === 0 ? <div className="empty-state"><h2>No feeds registered</h2><p>Add a public RSS or Atom feed from an employer or reputable job board. Add a feed and select “Check feeds now” to collect vacancy entries.</p></div> :
        <div className="jobs-list">{sources.map((source) => <article className="job-card" key={source.id}>
          <div className="job-card-head"><div><p className="job-location">{source.country} · {source.source_type.toUpperCase()}</p><h2>{source.source_name}</h2><p className="job-employer">{source.feed_url}</p></div><span className={source.is_active ? "tag tag-verified" : "tag"}>{source.is_active ? "Active" : "Paused"}</span></div>
          <div className="job-meta"><span>Last check: {source.last_checked_at ? new Date(source.last_checked_at).toLocaleString() : "Not checked"}</span><span>Status: {source.last_check_status}</span>{source.last_check_message && <span>{source.last_check_message}</span>}</div>
          <div className="job-management"><button type="button" disabled={pending} onClick={() => toggle(source)}>{source.is_active ? "Pause" : "Activate"}</button><button type="button" className="delete-job" disabled={pending} onClick={() => remove(source)}>Delete</button></div>
        </article>)}</div>}
    </section>
    <section className="source-section">
      <div className="source-section-heading"><div><p className="eyebrow">DISCOVERY QUEUE</p><h2>Vacancy candidates</h2></div></div>
      {findings.length === 0 ? <div className="empty-state"><h2>No candidates collected yet</h2><p>Run “Check feeds now” after registering an active feed. Collected entries remain unverified until employer evidence is reviewed.</p></div> :
        <div className="jobs-list">{findings.map((item) => <article className="job-card" key={item.id}>
          <div className="job-card-head"><div><p className="job-location">{item.role_match ? "Target-role keyword match" : "Role not confirmed"}</p><h2>{item.title}</h2><p className="job-employer">First seen: {new Date(item.first_seen_at).toLocaleString()}</p></div><span className="tag">{item.sponsorship_status}</span></div>
          {item.summary && <p className="fit-notes">{item.summary}</p>}
          {item.sponsorship_evidence && <p className="evidence">Evidence note: {item.sponsorship_evidence}</p>}
          <div className="job-card-foot"><div className="job-links"><a href={item.vacancy_url} target="_blank" rel="noreferrer">Open vacancy</a>{item.evidence_url && <a href={item.evidence_url} target="_blank" rel="noreferrer">Sponsorship evidence</a>}</div><span>Candidate only — not verified</span></div>
        </article>)}</div>}
    </section>
  </>;
}
