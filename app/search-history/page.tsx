import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SearchHistoryTable from "./search-history-table";

export default async function SearchHistoryPage() {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");

  const { data: runs, error: runsError } = await supabase.from("search_runs")
    .select("id,started_at,completed_at,run_type,countries_searched,jobs_checked,new_matches,verified_sponsorship_matches,report_text,created_at")
    .eq("user_id", auth.claims.sub).order("started_at", { ascending: false }).limit(200);

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/import">Import report</Link><Link className="quiet-button" href="/jobs">Jobs</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/profile">Profile</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / SEARCH HISTORY</p>
        <h1>Search run history</h1>
        <p className="subheading">Keep a record of when searches ran, which countries were checked, how many vacancies were reviewed and how many had verified sponsorship evidence.</p>
      </section>
      {runsError ? <section className="panel error-panel"><div><h2>Could not load search history</h2><p>{runsError.message}</p></div></section> : <SearchHistoryTable runs={runs ?? []} />}
      <p className="search-history-note">Important: this page records search runs entered here. The scheduled ChatGPT job-search report does not currently write directly into this database, so do not assume a daily run appears here automatically.</p>
      <footer>Private to your account · Maximum 200 recent records shown</footer>
    </main>
  );
}
