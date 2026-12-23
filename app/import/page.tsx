import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DailyReportImport from "./daily-report-import";

export default async function ImportPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/jobs">Jobs</Link><Link className="quiet-button" href="/search-history">Search history</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / DAILY REPORT IMPORT</p>
        <h1>Import your daily search report</h1>
        <p className="subheading">Paste the machine-readable JSON block from your scheduled job-search report. Verified vacancies and the search run will be saved to your private tracker.</p>
      </section>
      <section className="import-guidance">
        <h2>Before importing</h2>
        <ul>
          <li>Only import roles that match your approved chef titles.</li>
          <li>Every vacancy must explicitly accept international candidates and include a source link plus sponsorship evidence.</li>
          <li>Unverified near-matches and jobs requiring an existing European work permit must not be included.</li>
          <li>Importing never submits a job application or changes an application to Submitted.</li>
        </ul>
      </section>
      <DailyReportImport />
      <footer>Private to your account · Duplicate reports are detected · No application is submitted by importing</footer>
    </main>
  );
}
