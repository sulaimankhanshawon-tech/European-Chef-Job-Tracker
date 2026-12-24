import Link from "next/link";
import { redirect } from "next/navigation";
import Link from "next/link";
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
        <div><p className="eyebrow">VACANCY WORKSPACE</p><h2>Your job tracker is ready</h2><p>Open your saved vacancies, search by employer or country, and review sponsorship evidence and work-permit cost coverage.</p></div>
        <Link className="primary-link" href="/jobs">Open job tracker</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">INTERVIEW WORKSPACE</p><h2>Prepare for interviews</h2><p>Keep interview dates, time zones, meeting links, outcomes and preparation notes connected to your applications.</p></div>
        <Link className="primary-link" href="/interviews">Open interview tracker</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">DOCUMENT WORKSPACE</p><h2>Manage CVs and cover letters</h2><p>Store your master CV, tailored versions and supporting documents securely, then link them to vacancies and applications.</p></div>
        <Link className="primary-link" href="/documents">Open document library</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">APPLICATION WORKSPACE</p><h2>Track your applications</h2><p>Connect each vacancy to its CV version, cover letter, preparation date, confirmed submission, employer reference and next follow-up.</p></div>
        <Link className="primary-link" href="/applications">Open applications</Link>
      </section>

      <section className="panel">
        <div><p className="eyebrow">FOLLOW-UP REMINDERS</p><h2>Never lose track of recruiter follow-ups</h2><p>Review overdue and upcoming follow-up dates, reschedule reminders and record completed follow-ups in your activity timeline.</p></div>
        <Link className="primary-link" href="/follow-ups">Open follow-up reminders</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">CANDIDATE PROFILE</p><h2>Manage your job-search preferences</h2><p>Update your target countries, chef roles and international work-permit requirements.</p></div>
        <Link className="primary-link" href="/profile">Open candidate profile</Link>
      </section>

      <section className="panel">
        <div><p className="eyebrow">DAILY REPORT IMPORT</p><h2>Save your daily search results</h2><p>Import the structured report from your scheduled search. Verified vacancies and search history are added to your private database.</p></div>
        <Link className="primary-link" href="/import">Import daily report</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">SOURCE MONITORING</p><h2>Register employer and job-board feeds</h2><p>Build a private list of public RSS/Atom sources. Feed entries remain candidates until employer sponsorship is independently verified.</p></div>
        <Link className="primary-link" href="/sources">Manage job sources</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">SEARCH ACTIVITY</p><h2>Review your search history</h2><p>Review completed searches, countries checked, vacancy counts and verified sponsorship results.</p></div>
        <Link className="primary-link" href="/search-history">Open search history</Link>
      </section>\n      <section className="panel">
        <div><p className="eyebrow">AI APPLICATION CENTRE</p><h2>Apply through two channels</h2><p>Connect your own job portal accounts, and discover European recruitment agencies whose websites and job portals accept applications from international chefs.</p></div>
        <Link className="primary-link" href="/application-centre">Open AI Application Centre</Link>
      </section>
      <section className="panel"><div><p className="eyebrow">RECRUITER CONTACT CENTRE</p><h2>Manage recruiter relationships</h2><p>Keep recruiter names, emails, phone numbers, LinkedIn details, replies, conversation history and follow-up dates in one place across both channels.</p></div><Link className="primary-link" href="/recruiter-contacts">Open Recruiter Contact Centre</Link></section>
      <footer>Private workspace · Europe-wide search · Time zone: Asia/Riyadh</footer>
    </main>
  );
}