import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ApplicationExecutionPanel from "./application-execution-panel";

export default async function ApplicationCentrePage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const userId = data.claims.sub;
  const [{ data: portals }, { data: policy }, { data: openJobs }, { data: candidateProfile }, { data: masterCv }] = await Promise.all([
    supabase.from("application_portal_connections").select("provider_key,display_name,connection_status,connection_method,connection_checked_at").eq("user_id", userId),
    supabase.from("application_submission_policies").select("enabled,authorized_at,revoked_at").eq("user_id", userId).maybeSingle(),
    supabase.from("jobs").select("id,employer,job_title,country,city,sponsorship_status,international_candidates_accepted,sponsorship_evidence,evidence_url,source_name").eq("user_id", userId).eq("job_status", "Open").order("date_found", { ascending: false }).limit(20),
    supabase.from("candidate_application_profiles").select("full_name,email,current_country").eq("user_id", userId).maybeSingle(),
    supabase.from("documents").select("id").eq("user_id", userId).eq("document_type", "Master CV").not("storage_path", "is", null).limit(1),
  ]);
  const portalRows = portals ?? [];
  const portalStatus = (key: string) => portalRows.find((portal) => portal.provider_key === key)?.connection_status ?? "not_connected";

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/agency-outreach">Agency Outreach</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/readiness">Readiness</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">AUTOMATION WORKSPACE</p>
        <h1>AI Application Centre</h1>
        <p className="subheading">Two routes for finding chef vacancies that match your CV. Channel A keeps the direct-employer sponsorship filter; Channel B verifies recruitment agencies separately from each vacancy's work-permit eligibility.</p>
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
            <li>Keep the strict international-candidate and employer work-permit sponsorship requirements.</li>
            <li>Submit only where the portal permits automation and all required details are verified.</li>
          </ul>
          <div className="channel-status"><span className="status-dot" /> LinkedIn: {portalStatus("linkedin").replaceAll("_", " ")} · Indeed: {portalStatus("indeed-ireland").replaceAll("_", " ")}</div>
          <p className="channel-footnote">Account connections and application automation are not active yet. A portal URL by itself does not grant account access.</p>
        </article>
        <article className="application-channel-card">
          <div className="channel-icon">B</div>
          <p className="eyebrow">EUROPE-WIDE RECRUITMENT AGENCIES</p>
          <h2>Channel B — European Agencies</h2>
          <p>Find genuine, verified recruitment agencies across all eleven target countries, then search their cook and chef vacancies that match your CV.</p>
          <ul>
            <li>Approve only legitimate agencies with official identity and evidence of real recruitment activity.</li>
            <li>Search Cook, Chef de Partie, Appetizer Chef, Junior Sous Chef and suitable small-restaurant Sous Chef roles.</li>
            <li>Compare each vacancy with your 10+ years of kitchen experience and cuisine background.</li>
            <li>Check international eligibility and employer work-permit support separately for every vacancy.</li>
            <li>The agency itself does not need to sponsor visas; employer sponsorship is a separate vacancy-level check.</li>
          </ul>
          <div className="channel-status"><span className="status-dot" /> For Channel B, verify the agency and employer vacancy separately, then add the verified vacancy to the shared Job Tracker to enable the same preparation engine under Channel B</div>
          <p className="channel-footnote">Only verified agencies will enter the approved discovery list. Unverified agencies and non-matching vacancies will not be treated as approved leads.</p>
        </article>
      </section>
      <section className="panel">
        <div><p className="eyebrow">DOCUMENT PREPARATION</p><h2>CV & Cover Letter Generator</h2><p>Create editable drafts tailored to a saved vacancy and country, using confirmed CV facts. Review and save them to your private document library.</p></div><Link className="primary-link" href="/cv-generator">Open document generator</Link>
      </section>
      <section className="panel">
        <div><p className="eyebrow">CHANNEL B WORKSPACE</p><h2>European Agency Directory</h2><p>Verify genuine recruiters, review CV-matched cook and chef vacancies, and assess each employer's international hiring and work-permit evidence separately.</p></div>
        <Link className="primary-link" href="/agencies">Open agency directory</Link>
      </section>
      <section className="panel"><div><p className="eyebrow">PRE-SUBMISSION CHECK</p><h2>Application readiness</h2><p>Check your profile, master CV, vacancy-specific CV, cover letter and employer eligibility evidence before preparing to submit.</p></div><Link className="primary-link" href="/readiness">Open readiness checklist</Link></section>\n      <section className="panel"><div><p className="eyebrow">SHARED APPLICATION HISTORY</p><h2>Application activity timeline</h2><p>Review a chronological history of preparation, confirmed submissions, employer responses, interviews, offers and follow-ups across your application records.</p></div><Link className="primary-link" href="/application-timeline">Open activity timeline</Link></section>
      <section className="panel"><div><p className="eyebrow">AUTOMATIC APPLICATION ENGINE</p><h2>Portal connections & application queue</h2><p>Register supported portals, prepare eligible applications, pause for required human checkpoints and track confirmed submissions.</p></div><Link className="primary-link" href="/automatic-applications">Open Automatic Application Engine</Link></section>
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
      <section className="panel"><div><p className="eyebrow">RECRUITER RELATIONSHIP MANAGEMENT</p><h2>Recruiter Contact Centre</h2><p>Store recruiter contact details and track actual messages, replies, contact history and follow-up dates across Channel A and Channel B.</p></div><Link className="primary-link" href="/recruiter-contacts">Open Recruiter Contact Centre</Link></section>
      <footer>AI Application Centre · Channel A: personal portals · Channel B: verified European agencies</footer>
    </main>
  );
}
