import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import FollowUpsClient from "./follow-ups-client";

export default async function FollowUpsPage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const [{ data: applications, error: appError }, { data: jobs, error: jobsError }] = await Promise.all([
    supabase.from("applications").select("id,job_id,status,next_follow_up")
      .eq("user_id", userId).not("next_follow_up", "is", null).order("next_follow_up", { ascending: true }).limit(300),
    supabase.from("jobs").select("id,employer,job_title,country").eq("user_id", userId).limit(300),
  ]);
  const error = appError || jobsError;
  const jobMap = new Map((jobs ?? []).map(job => [job.id, job]));
  const reminders = (applications ?? []).filter(app => app.next_follow_up).map(app => ({
    id: app.id, next_follow_up: app.next_follow_up as string, status: app.status,
    job: jobMap.get(app.job_id) ?? null,
  }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  return <main className="shell">
    <header className="topbar">
      <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
      <div className="top-actions"><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/application-timeline">Activity timeline</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
    </header>
    <section className="page-heading"><p className="eyebrow">CAREER WORKSPACE / REMINDERS</p><h1>Application follow-ups</h1><p className="subheading">See overdue, due-today and upcoming follow-ups. Keep recruiter contact tasks visible without assuming a message was sent.</p></section>
    {error ? <section className="panel error-panel"><h2>Could not load follow-ups</h2><p>{error.message}</p></section> : <FollowUpsClient reminders={reminders} today={today} />}
    <footer>Private reminder list · Dates use Asia/Riyadh</footer>
  </main>;
}
