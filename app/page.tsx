import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) redirect("/login");

  const userId = data.claims.sub;
  const [{ count: jobsCount }, { count: applicationsCount }, { count: interviewCount }] =
    await Promise.all([
      supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("applications").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("interviews").select("id", { count: "exact", head: true }).eq("user_id", userId)
    ]);

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">EC</span><span>European Chef Tracker</span></div>
        <form action="/auth/signout" method="post"><button className="quiet-button">Sign out</button></form>
      </header>
      <section className="welcome">
        <p className="eyebrow">YOUR CAREER WORKSPACE</p>
        <h1>Good opportunities start with verified information.</h1>
        <p className="subheading">Track European chef vacancies, confirm work-permit support, and manage every application in one place.</p>
      </section>
      <section className="stats">
        <article className="stat-card"><span>Tracked jobs</span><strong>{jobsCount ?? 0}</strong><small>Vacancies saved to your tracker</small></article>
        <article className="stat-card"><span>Applications</span><strong>{applicationsCount ?? 0}</strong><small>Saved through submitted</small></article>
        <article className="stat-card"><span>Interviews</span><strong>{interviewCount ?? 0}</strong><small>Scheduled and recorded</small></article>
      </section>
      <section className="panel">
        <div><p className="eyebrow">STRICT ELIGIBILITY FILTER</p><h2>International candidates only</h2><p>We keep jobs only when the employer’s international-candidate and work-permit sponsorship position can be evidenced. Jobs requiring an existing EU/EEA or local permit are excluded.</p></div>
        <span className="status-pill">Sponsorship required</span>
      </section>
      <section className="panel">
        <div><p className="eyebrow">NEXT MODULE</p><h2>Job tracker is being connected</h2><p>Your secure database is ready. The next build step is the searchable vacancy table, sponsorship evidence links, and application workflow.</p></div>
        <Link className="primary-link" href="/login">Account settings</Link>
      </section>
      <footer>Private workspace · Europe-wide search · Time zone: Asia/Riyadh</footer>
    </main>
  );
}