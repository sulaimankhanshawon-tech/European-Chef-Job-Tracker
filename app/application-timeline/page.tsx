import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TimelineClient from "./timeline-client";

export default async function ApplicationTimelinePage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const [{ data: events, error: eventsError }, { data: applications, error: appsError }, { data: jobs, error: jobsError }] = await Promise.all([
    supabase.from("application_events").select("id,application_id,event_type,event_at,details")
      .eq("user_id", userId).order("event_at", { ascending: false }).limit(500),
    supabase.from("applications").select("id,job_id").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
    supabase.from("jobs").select("id,employer,job_title,country").eq("user_id", userId).limit(300),
  ]);
  const failed = eventsError || appsError || jobsError;
  const jobMap = new Map((jobs ?? []).map(job => [job.id, job]));
  const applicationMap = new Map((applications ?? []).map(app => [app.id, app]));
  const options = (applications ?? []).map(app => {
    const job = jobMap.get(app.job_id);
    return { id: app.id, label: job ? job.job_title + " — " + job.employer + " (" + job.country + ")" : "Application " + app.id.slice(0, 8) };
  });
  const records = (events ?? []).map(event => {
    const app = applicationMap.get(event.application_id);
    return { ...event, application: app ? { id: app.id, job: jobMap.get(app.job_id) ?? null } : null };
  });

  return <main className="shell">
    <header className="topbar">
      <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
      <div className="top-actions"><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/readiness">Readiness</Link><Link className="quiet-button" href="/interviews">Interviews</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
    </header>
    <section className="page-heading"><p className="eyebrow">CAREER WORKSPACE / HISTORY</p><h1>Application activity timeline</h1><p className="subheading">A chronological record of application creation, preparation, confirmed submission, employer responses, interviews, offers and follow-ups. All dates are displayed in Saudi Arabia time.</p></section>
    {failed ? <section className="panel error-panel"><h2>Could not load activity history</h2><p>{failed.message}</p></section> : <TimelineClient events={records} applications={options} />}
    <footer>Private activity history · Events are linked to your application records</footer>
  </main>;
}
