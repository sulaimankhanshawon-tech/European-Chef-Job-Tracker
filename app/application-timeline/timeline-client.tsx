"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { addTimelineNote } from "./actions";

type ApplicationOption = { id: string; label: string };
type TimelineEvent = { id: string; application_id: string; event_type: string; event_at: string; details: string | null; application: { id: string; job: { employer: string; job_title: string; country: string } | null } | null };

const labels: Record<string, string> = {
  created: "Application created", cv_prepared: "CV prepared", cover_letter_prepared: "Cover letter prepared",
  submitted: "Application submitted", confirmation_received: "Confirmation received",
  interview_scheduled: "Interview scheduled", offer_received: "Offer received",
  rejected: "Application rejected", follow_up: "Follow-up", note: "Note",
};

export default function TimelineClient({ events, applications }: { events: TimelineEvent[]; applications: ApplicationOption[] }) {
  const router = useRouter();
  const [applicationId, setApplicationId] = useState(applications[0]?.id ?? "");
  const [eventType, setEventType] = useState("note");
  const [eventAt, setEventAt] = useState("");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    startTransition(async () => {
      const result = await addTimelineNote({ application_id: applicationId, event_type: eventType, event_at: eventAt, details });
      if (result.error) { setMessage(result.error); return; }
      setMessage(result.success ?? "Saved.");
      setDetails("");
      setEventAt("");
      router.refresh();
    });
  }

  return <>
    <section className="panel">
      <p className="eyebrow">ADD ACTIVITY</p><h2>Record a preparation step or follow-up</h2>
      {!applications.length ? <p>Create an application record first to start its timeline.</p> : <form className="job-editor" onSubmit={submit}>
        <div className="editor-grid">
          <label className="wide-field">Application<select required value={applicationId} onChange={e => setApplicationId(e.target.value)}>{applications.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
          <label>Activity type<select value={eventType} onChange={e => setEventType(e.target.value)}><option value="note">Note</option><option value="follow_up">Follow-up</option><option value="cv_prepared">CV prepared</option><option value="cover_letter_prepared">Cover letter prepared</option></select></label>
          <label>Date and time (optional)<input type="datetime-local" value={eventAt} onChange={e => setEventAt(e.target.value)} /></label>
          <label className="wide-field">Details<textarea required rows={3} maxLength={2000} value={details} onChange={e => setDetails(e.target.value)} placeholder="What happened? Add contact, reply summary, next step or document version." /></label>
        </div>
        {message && <p className="jobs-feedback" role="status">{message}</p>}
        <div className="editor-footer"><span>Private to your account. This records an event only; it does not send messages or submit applications.</span><button className="primary-button" disabled={pending}>{pending ? "Saving..." : "Add to timeline"}</button></div>
      </form>}
    </section>
    <section className="source-section">
      <div className="source-section-heading"><div><p className="eyebrow">CHRONOLOGICAL HISTORY</p><h2>Application activity</h2></div><span>{events.length} events</span></div>
      {!events.length ? <div className="empty-state"><h2>No activity recorded yet</h2><p>Creating an application or changing its status will start its timeline.</p></div> :
        <div className="jobs-list">{events.map(event => <article className="job-card" key={event.id}>
          <div className="job-card-head"><div><p className="job-location">{new Date(event.event_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" })} · Asia/Riyadh</p><h2>{labels[event.event_type] ?? event.event_type.replaceAll("_", " ")}</h2><p className="job-employer">{event.application?.job ? event.application.job.job_title + " — " + event.application.job.employer + " (" + event.application.job.country + ")" : "Application record"}</p></div><span className="tag">{event.event_type.replaceAll("_", " ")}</span></div>
          {event.details && <p className="fit-notes">{event.details}</p>}
        </article>)}</div>}
    </section>
  </>;
}
