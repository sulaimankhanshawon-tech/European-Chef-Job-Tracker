import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ApplicationsTable from "./applications-table";

export default async function ApplicationsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const userId = data.claims.sub;

  const [{ data: applications, error: appError }, { data: jobs, error: jobsError }] = await Promise.all([
    supabase.from("applications")
      .select("id, job_id, status, date_prepared, date_submitted, cv_version, cover_letter_path, confirmation_reference, next_follow_up, notes, created_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
    supabase.from("jobs")
      .select("id, employer, job_title, country, city, job_status, sponsorship_status")
      .eq("user_id", userId).order("date_found", { ascending: false }).limit(300),
  ]);

  const jobMap = new Map((jobs ?? []).map((job) => [job.id, job]));
  const records = (applications ?? []).map((application) => ({
    ...application,
    job: jobMap.get(application.job_id) ?? null,
  }));

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/jobs">Job tracker</Link><Link className="quiet-button" href="/documents">Documents</Link><Link className="quiet-button" href="/readiness">Readiness</Link><Link className="quiet-button" href="/application-timeline">Activity timeline</Link><Link className="quiet-button" href="/follow-ups">Follow-ups</Link><Link className="quiet-button" href="/interviews">Interviews</Link><Link className="quiet-button" href="/">Dashboard</Link><form action="/auth/signout" method="post"><button className="quiet-button">Sign out</button></form></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / APPLICATIONS</p>
        <h1>Applications tracker</h1>
        <p className="subheading">Track preparation separately from confirmed submissions. Add a submission date and confirmation reference only after the employer's application system confirms receipt.</p>
      </section>
      {appError || jobsError ? (
        <section className="panel error-panel"><div><h2>Could not load your records</h2><p>{appError?.message ?? jobsError?.message}</p></div></section>
      ) : <ApplicationsTable applications={records} jobs={jobs ?? []} />}
      <footer>Private to your account · Application records are linked to your saved vacancies</footer>
    </main>
  );
}
