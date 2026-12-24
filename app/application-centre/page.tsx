import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ApplicationCentrePage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">AUTOMATION WORKSPACE</p>
        <h1>AI Application Centre</h1>
        <p className="subheading">Two routes for finding suitable European chef vacancies and managing applications. Both use your strict international-candidate and verified work-permit sponsorship requirements.</p>
      </section>
      <section className="application-channel-grid">
        <article className="application-channel-card">
          <div className="channel-icon">A</div>
          <p className="eyebrow">PERSONAL JOB PORTAL ACCOUNTS</p>
          <h2>Channel A — My Job Portals</h2>
          <p>Connect your own job portal accounts through supported and secure account-connection methods. The agent can then look for matching vacancies, compare requirements with your CV and help complete applications.</p>
          <ul>
            <li>Connect supported portal accounts without sharing passwords in this dashboard.</li>
            <li>Match vacancies against your chef roles, target countries and CV.</li>
            <li>Check international eligibility and employer work-permit evidence.</li>
            <li>Submit only where the portal permits automation and all required details are verified.</li>
          </ul>
          <div className="channel-status"><span className="status-dot" /> Not connected yet</div>
          <p className="channel-footnote">Account connections and application automation are not active yet. A portal URL by itself does not grant account access.</p>
        </article>
        <article className="application-channel-card">
          <div className="channel-icon">B</div>
          <p className="eyebrow">EUROPE-WIDE RECRUITMENT AGENCIES</p>
          <h2>Channel B — European Agencies</h2>
          <p>Discover recruitment agencies across your nine target countries, inspect their official websites and job portals, and find suitable chef vacancies that accept international applicants.</p>
          <ul>
            <li>Build a directory of European hospitality recruitment agencies.</li>
            <li>Search agency websites and candidate registration portals for relevant roles.</li>
            <li>Verify whether the agency or employer supports non-EU work permits.</li>
            <li>Prepare and submit applications through permitted agency forms, then track confirmations.</li>
          </ul>
          <div className="channel-status"><span className="status-dot" /> Agency discovery not started</div>
          <p className="channel-footnote">Agency discovery and application workflows are not active yet. An agency is not treated as a sponsor unless the employer's support is evidenced.</p>
        </article>
      </section>
      <section className="panel">
        <div><p className="eyebrow">CHANNEL B WORKSPACE</p><h2>European Agency Directory</h2><p>Save official recruitment agencies across your target countries, then review chef vacancies and verify international hiring and work-permit evidence.</p></div>
        <Link className="primary-link" href="/agencies">Open agency directory</Link>
      </section>
      <section className="panel application-safety-panel">
        <div>
          <p className="eyebrow">APPLICATION SAFETY & ACCURACY</p>
          <h2>You stay in control of every submission</h2>
          <p>The agent will not guess personal information, claim qualifications you do not have, bypass CAPTCHA or access controls, or mark an application as submitted without confirmation. If a site requires a manual step, missing information or consent, it will pause and ask you.</p>
        </div>
      </section>
      <section className="panel">
        <div><p className="eyebrow">SHARED TRACKING</p><h2>One application history for both channels</h2><p>Applications from connected portals and recruitment agencies will be tracked together, with source, employer, vacancy link, status and submission confirmation. Duplicate employer/vacancy applications should be flagged.</p></div>
        <Link className="primary-link" href="/applications">Open application tracker</Link>
      </section>
      <footer>AI Application Centre · Channel A: personal portals · Channel B: European agencies</footer>
    </main>
  );
}
