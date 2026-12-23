import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import InterviewsTable from "./interviews-table";

export default async function InterviewsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const userId = data.claims.sub;

  const [{ data: interviews, error: interviewError }, { data: applications }, { data: jobs }] = await Promise.all([
    supabase.from("interviews").select("id,application_id,interview_at,timezone,interview_type,interviewer,meeting_url,outcome,preparation_notes,created_at")
      .eq("user_id", userId).order("interview_at", { ascending: true, nullsFirst: false }).limit(300),
    supabase.from("applications").select("id,job_id,status").eq("user_id", userId).limit(300),
    supabase.from("jobs").select("id,employer,job_title,country,city").eq("user_id", userId).limit(300),
  ]);
  const appMap = new Map((applications ?? []).map((app) => [app.id, app]));
  const jobMap = new Map((jobs ?? []).map((job) => [job.id, job]));
  const records = (interviews ?? []).map((interview) => {
    const application = appMap.get(interview.application_id) ?? null;
    return { ...interview, application, job: application ? jobMap.get(application.job_id) ?? null : null };
  });

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/jobs">Job tracker</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/documents">Documents</Link><Link className="quiet-button" href="/">Dashboard</Link><form action="/auth/signout" method="post"><button className="quiet-button">Sign out</button></form></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / INTERVIEWS</p>
        <h1>Interview tracker</h1>
        <p className="subheading">Record interview schedules, time zones, meeting details, practical tests, outcomes and preparation notes against the correct application.</p>
      </section>
      {interviewError ? <section className="panel error-panel"><div><h2>Could not load interviews</h2><p>{interviewError.message}</p></div></section> :
        <InterviewsTable interviews={records} applications={applications ?? []} jobs={jobs ?? []} />}
      <footer>Private to your account · Interview dates are stored with their selected time zone</footer>
    </main>
  );
}
