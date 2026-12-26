import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import JobsTable from "./jobs-table";

export default async function JobsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");

  const { data: jobs, error: jobsError } = await supabase
    .from("jobs")
    .select("id, employer, job_title, country, city, salary_text, contract_type, job_status, international_candidates_accepted, sponsorship_status, sponsorship_evidence, work_permit_cost_coverage, evidence_url, job_url, application_url, requirements, fit_notes, date_found, last_checked, source_name")
    .eq("user_id", data.claims.sub)
    .order("date_found", { ascending: false })
    .limit(200);

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/import">Import report</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/documents">Documents</Link><Link className="quiet-button" href="/interviews">Interviews</Link><Link className="quiet-button" href="/">Dashboard</Link><form action="/auth/signout" method="post"><button className="quiet-button">Sign out</button></form></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / VACANCIES</p>
        <h1>Job tracker</h1>
        <p className="subheading">Search and review saved opportunities. Sponsorship evidence stays visible beside each vacancy so unsuitable roles are easy to spot.</p>
      </section>
      {jobsError ? (
        <section className="panel error-panel"><div><h2>Could not load your vacancies</h2><p>{jobsError.message}</p></div></section>
      ) : (
        <JobsTable jobs={jobs ?? []} />
      )}
      <footer>Private to your account · Target countries: Ireland, Croatia, Poland, Slovenia, Austria, Switzerland, Liechtenstein, Malta, Romania, Hungary and Germany</footer>
    </main>
  );
}
