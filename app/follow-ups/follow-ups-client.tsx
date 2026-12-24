"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateFollowUp } from "./actions";

type Reminder = { id: string; next_follow_up: string; status: string; job: { employer: string; job_title: string; country: string } | null };

function dateLabel(value: string) {
  return new Date(value + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Riyadh" });
}

export default function FollowUpsClient({ reminders, today }: { reminders: Reminder[]; today: string }) {
  const router = useRouter();
  const [dates, setDates] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [pending, startTransition] = useTransition();

  function save(id: string, completed: boolean) {
    setMessage("");
    setPendingId(id);
    startTransition(async () => {
      const result = await updateFollowUp({ application_id: id, next_follow_up: dates[id] ?? "", completed });
      setPendingId("");
      if (result.error) { setMessage(result.error); return; }
      setMessage(result.success ?? "Saved.");
      router.refresh();
    });
  }

  const overdue = reminders.filter(item => item.next_follow_up < today);
  const dueToday = reminders.filter(item => item.next_follow_up === today);
  const upcoming = reminders.filter(item => item.next_follow_up > today);

  return <>
    <section className="application-overview">
      <div><strong>{overdue.length}</strong><span>Overdue</span></div>
      <div><strong>{dueToday.length}</strong><span>Due today</span></div>
      <div><strong>{upcoming.length}</strong><span>Upcoming</span></div>
    </section>
    {message && <p className="jobs-feedback" role="status">{message}</p>}
    {!reminders.length ? <section className="empty-state"><h2>No follow-ups scheduled</h2><p>Add a next follow-up date to an application record and it will appear here automatically.</p><a className="primary-link" href="/applications">Open applications</a></section> :
      <div className="jobs-list">{reminders.map(item => {
        const late = item.next_follow_up < today;
        const due = item.next_follow_up === today;
        return <article className="job-card" key={item.id}>
          <div className="job-card-head"><div>
            <p className="job-location">{late ? "OVERDUE" : due ? "DUE TODAY" : "UPCOMING"} · {dateLabel(item.next_follow_up)}</p>
            <h2>{item.job?.job_title ?? "Application follow-up"}</h2>
            <p className="job-employer">{item.job ? item.job.employer + " · " + item.job.country : "Application record"} · {item.status}</p>
          </div><span className={late ? "tag" : "tag tag-verified"}>{late ? "Action needed" : due ? "Today" : "Scheduled"}</span></div>
          <div className="job-management follow-up-controls">
            <label>Reschedule to <input aria-label="New follow-up date" type="date" min={today} value={dates[item.id] ?? item.next_follow_up} onChange={e => setDates(current => ({ ...current, [item.id]: e.target.value }))} /></label>
            <button disabled={pending} onClick={() => save(item.id, false)}>{pending && pendingId === item.id ? "Saving..." : "Save date"}</button>
            <button disabled={pending} onClick={() => save(item.id, true)}>Mark completed</button>
          </div>
        </article>;
      })}</div>}
    <p className="jobs-note">These reminders use the next follow-up dates saved in your application records. Marking one complete adds a dated event to your activity timeline and clears the pending date. It does not send an email or contact the employer.</p>
  </>;
}
