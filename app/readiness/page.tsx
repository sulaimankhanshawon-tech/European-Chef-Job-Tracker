import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ReadinessPage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const [{ data: profile, error: profileError }, { data: documents, error: documentsError }, { data: applications, error: applicationsError }, { data: jobs, error: jobsError }] = await Promise.all([
    supabase.from("profiles").select("full_name,current_location").eq("user_id", userId).maybeSingle(),
    supabase.from("documents").select("id,title,document_type,job_id,application_id,version_label,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
    supabase.from("applications").select("id,job_id,status,cv_version,cover_letter_path,confirmation_reference").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
    supabase.from("jobs").select("id,employer,job_title,country,job_status,international_candidates_accepted,sponsorship_status,sponsorship_evidence,evidence_url,work_permit_cost_coverage").eq("user_id", userId).limit(300),
  ]);

  const failed = profileError || documentsError || applicationsError || jobsError;
  const docs = documents ?? [];
  const jobMap = new Map((jobs ?? []).map((job) => [job.id, job]));
  const masterCv = docs.some((doc) => doc.document_type === "Master CV");
  const profileReady = Boolean(profile?.full_name?.trim() && profile?.current_location?.trim());
  const rows = (applications ?? []).map((app) => {
    const job = jobMap.get(app.job_id);
    const linkedDocs = docs.filter((doc) => doc.application_id === app.id || (doc.job_id === app.job_id && !doc.application_id));
    const tailoredCv = linkedDocs.some((doc) => doc.document_type === "Tailored CV");
    const coverLetter = linkedDocs.some((doc) => doc.document_type === "Cover Letter");
    const cvReady = tailoredCv || (masterCv && Boolean(app.cv_version?.trim()));
    const eligibilityReady = Boolean(job && job.job_status === "Open" && job.international_candidates_accepted === true && job.sponsorship_status === "Verified" && job.sponsorship_evidence?.trim() && job.evidence_url && job.work_permit_cost_coverage !== "Not covered");
    const items = [profileReady, masterCv, cvReady, coverLetter, eligibilityReady];
    return { app, job, tailoredCv, coverLetter, cvReady, eligibilityReady, ready: items.every(Boolean), completed: items.filter(Boolean).length };
  });
  const readyCount = rows.filter((row) => row.ready).length;

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/cv-generator">CV Generator</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/documents">Documents</Link><Link className="quiet-button" href="/profile">Profile</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">APPLICATION WORKSPACE / PRE-SUBMISSION CONTROL</p>
        <h1>Application readiness</h1>
        <p className="subheading">Check the candidate profile, CV files, cover letter and vacancy eligibility evidence before preparing an application. This checklist never submits an application or changes its status.</p>
      </section>
      {failed ? <section className="panel error-panel"><h2>Could not load readiness data</h2><p>{failed.message}</p></section> : <>
        <section className="stats">
          <article className="stat-card"><span>Applications checked</span><strong>{rows.length}</strong><small>Saved application records</small></article>
          <article className="stat-card"><span>Ready to prepare</span><strong>{readyCount}</strong><small>All five checks complete</small></article>
          <article className="stat-card"><span>Master CV</span><strong>{masterCv ? "Yes" : "Missing"}</strong><small>Private document library</small></article>
        </section>
        <section className="panel">
          <p className="eyebrow">CANDIDATE-WIDE CHECKS</p><h2>Profile and master documents</h2>
          <ul className="readiness-list">
            <li><strong>{profileReady ? "Complete" : "Missing"}</strong> Candidate full name and current location <Link href="/profile">Review profile</Link></li>
            <li><strong>{masterCv ? "Complete" : "Missing"}</strong> Master CV saved in the private document library <Link href="/documents">Open documents</Link></li>
          </ul>
        </section>
        <section className="source-section">
          <div className="source-section-heading"><div><p className="eyebrow">APPLICATION-BY-APPLICATION</p><h2>Submission preparation checklist</h2></div></div>
          {!rows.length ? <div className="empty-state"><h2>No applications to check yet</h2><p>Save a vacancy and create its application record first.</p><Link className="primary-link" href="/jobs">Open Job Tracker</Link></div> :
            <div className="jobs-list">{rows.map(({ app, job, tailoredCv, coverLetter, cvReady, eligibilityReady, ready, completed }) => <article className="job-card" key={app.id}>
              <div className="job-card-head"><div><p className="job-location">{job ? job.country : "Vacancy unavailable"} · {app.status}</p><h2>{job?.job_title ?? "Unlinked vacancy"}</h2><p className="job-employer">{job?.employer ?? "Employer not found"}</p></div><span className="tag">{ready ? "Ready for manual review" : `${completed}/5 checks complete`}</span></div>
              <ul className="readiness-list">
                <li><strong>{profileReady ? "Complete" : "Missing"}</strong> Candidate profile name and location</li>
                <li><strong>{masterCv ? "Complete" : "Missing"}</strong> Master CV uploaded</li>
                <li><strong>{cvReady ? "Complete" : "Missing"}</strong> CV for this application {tailoredCv ? "(tailored CV linked)" : app.cv_version ? "(version recorded; master CV must exist)" : "(upload a tailored CV or record a CV version with master CV)"}</li>
                <li><strong>{coverLetter ? "Complete" : "Missing"}</strong> Cover letter linked to this vacancy or application</li>
                <li><strong>{eligibilityReady ? "Complete" : "Needs verification"}</strong> Open vacancy, international acceptance and employer permit evidence</li>
              </ul>
              <div className="job-card-foot"><span>{ready ? "Checklist complete — review every answer and employer form before submission." : "Resolve missing items before treating this application as ready."}</span><Link className="quiet-button" href="/documents">Manage documents</Link></div>
            </article>)}</div>}
        </section>
      </>}
      <section className="panel application-safety-panel"><h2>Important</h2><p>“Ready for manual review” is not a submission confirmation. Check that every document is current, every application answer is accurate, and the employer accepts your application route. Only record Submitted after the employer portal confirms receipt.</p></section>
      <footer>Private readiness checklist · No application is submitted automatically from this page</footer>
    </main>
  );
}
