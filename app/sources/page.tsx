import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SourcesManager from "./sources-manager";

export default async function SourcesPage() {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");
  const userId = auth.claims.sub;
  const [{ data: sources, error: sourceError }, { data: findings, error: findingsError }] = await Promise.all([
    supabase.from("job_sources").select("id,source_name,country,feed_url,source_type,is_active,last_checked_at,last_check_status,last_check_message,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("source_findings").select("id,title,vacancy_url,summary,published_at,first_seen_at,role_match,sponsorship_status,sponsorship_evidence,evidence_url,review_notes,source_id").eq("user_id", userId).order("first_seen_at", { ascending: false }).limit(100)
  ]);
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/jobs">Jobs</Link><Link className="quiet-button" href="/search-history">Search history</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / SOURCE MONITORING</p>
        <h1>Job source monitor</h1>
        <p className="subheading">Register official employer or job-board RSS/Atom feeds. New items will enter a review queue; sponsorship is never assumed from a job title or aggregator label.</p>
      </section>
      {sourceError || findingsError ? <section className="panel error-panel"><div><h2>Could not load monitoring data</h2><p>{sourceError?.message ?? findingsError?.message}</p></div></section> :
        <SourcesManager sources={sources ?? []} findings={findings ?? []} />}
      <section className="import-guidance source-guidance">
        <h2>Strict verification rule</h2>
        <ul>
          <li>Feeds are discovery sources only, not proof of sponsorship.</li>
          <li>Every candidate vacancy must be checked against the employer’s own vacancy or careers page.</li>
          <li>Only explicit non-EU eligibility and work-authorisation support can qualify as verified.</li>
          <li>CAPTCHA, login walls, blocked pages and unclear requirements are not bypassed.</li>
        </ul>
      </section>
      <footer>Private source list · RSS/Atom feeds only · Manual feed checks available · sponsorship verification remains manual</footer>
    </main>
  );
}
