import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { addAgency, verifyAgency, rejectAgency, reviewAgencyVacancy } from "./actions";

const targetCountries = ["Ireland","Croatia","Poland","Slovenia","Austria","Switzerland","Liechtenstein","Hungary","Germany"];

export default async function AgenciesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");
  const userId = auth.claims.sub;
  const { data: agencies, error: agencyError } = await supabase.from("recruitment_agencies").select("id,agency_name,country,website_url,careers_url,hospitality_focus,agency_verification_status,agency_verification_evidence,chef_recruitment_status,international_candidate_status,last_checked_at").eq("user_id",userId).order("created_at",{ascending:false});
  const verifiedAgencyIds = (agencies ?? []).filter(a=>a.agency_verification_status==="Verified").map(a=>a.id);
  const { data: vacancies, error: vacancyError } = verifiedAgencyIds.length
    ? await supabase.from("agency_vacancies").select("id,agency_id,job_title,employer_name,country,city,job_url,application_url,international_candidate_status,sponsorship_status,sponsorship_evidence,evidence_url,work_permit_cost_coverage,vacancy_status,review_notes").eq("user_id",userId).in("agency_id",verifiedAgencyIds).order("discovered_at",{ascending:false}).limit(100)
    : { data: [], error: null };
  const params = await searchParams;
  const verifiedAgencies = verifiedAgencyIds.length;
  return <main className="shell">
    <header className="topbar"><Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link><div className="top-actions"><Link className="quiet-button" href="/agency-outreach">Agency Outreach</Link><Link className="quiet-button" href="/agency-contacts">Contact Tracker</Link><Link className="quiet-button" href="/application-centre">AI Application Centre</Link><Link className="quiet-button" href="/">Dashboard</Link></div></header>
    <section className="page-heading"><p className="eyebrow">CHANNEL B / RECRUITMENT NETWORK</p><h1>European Agency Directory</h1><p className="subheading">Find legitimate recruitment agencies in your nine target countries, then search their cook and chef vacancies that genuinely match your CV.</p></section>
    {params.saved === "1" && <p className="jobs-feedback" role="status">Agency saved. It remains unverified until its identity and recruitment activity are checked.</p>}
    {(agencyError || vacancyError) && <section className="panel error-panel"><h2>Could not load agency records</h2><p>{agencyError?.message ?? vacancyError?.message}</p></section>}
    <section className="stats"><article className="stat-card"><span>Agencies saved</span><strong>{agencies?.length ?? 0}</strong><small>All verification states</small></article><article className="stat-card"><span>Verified agencies</span><strong>{verifiedAgencies}</strong><small>Only these qualify for agency vacancy discovery</small></article><article className="stat-card"><span>Chef vacancies saved</span><strong>{vacancies?.length ?? 0}</strong><small>Only from verified agencies</small></article></section>
    <section className="panel"><div><p className="eyebrow">ADD A RECRUITER</p><h2>Register an agency for verification</h2><p>Visa sponsorship is not required from the agency. We verify that it is a genuine recruiter with real recruitment activity. New entries start as unverified.</p></div>
      <form action={addAgency} className="job-editor"><div className="editor-grid">
        <label>Agency name *<input name="agency_name" required maxLength={160} placeholder="Recruitment agency name"/></label>
        <label>Country *<select name="country" defaultValue="Ireland">{targetCountries.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Official website *<input name="website_url" type="url" required placeholder="https://agency.example"/></label>
        <label>Careers / vacancies page<input name="careers_url" type="url" placeholder="https://agency.example/jobs"/></label>
        <label className="wide-field">Agency verification evidence URL<input name="agency_verification_evidence" type="url" placeholder="Official company registration or recruitment evidence URL"/></label>
        <label className="wide-field">Hospitality / chef focus<input name="hospitality_focus" maxLength={500} placeholder="Evidence of cook, chef, hotel or restaurant recruitment"/></label>
      </div><div className="editor-footer"><span>Agency verification and employer visa sponsorship are separate checks.</span><button className="primary-button">Save agency</button></div></form>
    </section>
    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">AGENCY DIRECTORY</p><h2>Saved recruitment agencies</h2></div></div>
      {!agencies?.length ? <div className="empty-state"><h2>No agencies saved yet</h2><p>Agency discovery will include only genuine agencies with official identity and recruitment evidence. Unverified entries will not be treated as approved recruiters.</p></div> :
      <div className="jobs-list">{agencies.map(a=><article className="job-card" key={a.id}><div className="job-card-head"><div><p className="job-location">{a.country} · {a.hospitality_focus || "Hospitality focus not confirmed"}</p><h2>{a.agency_name}</h2><p className="job-employer">{a.website_url}</p></div><span className="tag">Agency: {a.agency_verification_status}</span></div><div className="job-meta"><span>Chef recruitment: {a.chef_recruitment_status}</span><span>International candidate policy: {a.international_candidate_status}</span></div><div className="job-card-foot"><div className="job-links"><a href={a.website_url} target="_blank" rel="noreferrer">Official website</a>{a.careers_url && <a href={a.careers_url} target="_blank" rel="noreferrer">Careers page</a>}{a.agency_verification_evidence && <a href={a.agency_verification_evidence} target="_blank" rel="noreferrer">Agency verification evidence</a>}</div><span>{a.agency_verification_status==="Verified" ? "Eligible for chef-vacancy discovery" : a.agency_verification_status==="Rejected" ? "Excluded from discovery" : "Not yet approved for discovery"}</span></div>
        {a.agency_verification_status==="Unverified" && <div className="job-editor"><form action={verifyAgency}><input type="hidden" name="agency_id" value={a.id}/><label>Evidence URL confirming genuine agency identity and recruitment activity<input name="agency_verification_evidence" type="url" required defaultValue={a.agency_verification_evidence || ""} placeholder="Official registry or regulator / industry evidence URL"/></label><label><input type="checkbox" name="confirm_review" required/> I reviewed the evidence and confirm this is a legitimate recruitment agency.</label><button className="primary-button">Approve verified agency</button></form><form action={rejectAgency}><input type="hidden" name="agency_id" value={a.id}/><button className="quiet-button">Reject agency</button></form></div>}
      </article>)}</div>}
    </section>
    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">AGENCY VACANCIES</p><h2>CV-matched cook and chef vacancies</h2></div></div>
      {!vacancies?.length ? <div className="empty-state"><h2>No verified-agency vacancies yet</h2><p>Only agencies marked Verified can feed this queue. Search will focus on Cook, Chef de Partie, Appetizer Chef, Junior Sous Chef and suitable Sous Chef roles at smaller restaurants. Kitchen duties must match your CV experience.</p></div> :
      <div className="jobs-list">{vacancies.map(v=><article className="job-card" key={v.id}><div className="job-card-head"><div><p className="job-location">{v.country}{v.city ? " · "+v.city : ""}</p><h2>{v.job_title}</h2><p className="job-employer">{v.employer_name || "Employer not identified"}</p></div><span className="tag">{v.vacancy_status}</span></div><div className="job-meta"><span>International applicants: {v.international_candidate_status}</span><span>Employer work-permit support: {v.sponsorship_status}</span><span>Permit costs: {v.work_permit_cost_coverage}</span></div><div className="job-links"><a href={v.job_url} target="_blank" rel="noreferrer">Vacancy page</a>{v.application_url && <a href={v.application_url} target="_blank" rel="noreferrer">Application page</a>}</div>
        <details className="job-editor"><summary>Review eligibility and employer sponsorship</summary><form action={reviewAgencyVacancy} className="job-editor"><input type="hidden" name="vacancy_id" value={v.id}/><div className="editor-grid">
          <label>International / non-EU candidates<select name="international_candidate_status" defaultValue={v.international_candidate_status}><option>Unverified</option><option>Accepted</option><option>Not accepted</option></select></label>
          <label>Employer work-permit support<select name="sponsorship_status" defaultValue={v.sponsorship_status}><option>Unverified</option><option>Verified</option><option>Not offered</option></select></label>
          <label>Work-permit cost coverage<select name="work_permit_cost_coverage" defaultValue={v.work_permit_cost_coverage}><option>Not stated</option><option>Fully covered</option><option>Partially covered</option><option>Not covered</option></select></label>
          <label>Vacancy decision<select name="vacancy_status" defaultValue={v.vacancy_status}><option>Discovered</option><option>Needs review</option><option>Verified match</option><option>Rejected</option><option>Closed</option></select></label>
          <label className="wide-field">Employer evidence URL<input name="evidence_url" type="url" defaultValue={v.evidence_url || ""} placeholder="Official employer statement or vacancy evidence URL"/></label>
          <label className="wide-field">Evidence notes<textarea name="sponsorship_evidence" defaultValue={v.sponsorship_evidence || ""} rows={2} placeholder="Exact evidence for international eligibility and work-permit support"/></label>
          <label className="wide-field">Review notes<textarea name="review_notes" defaultValue={v.review_notes || ""} rows={2} placeholder="Role fit, employer identity, duties, requirements, concerns"/></label>
        </div><div className="editor-footer"><span>Verified match requires accepted international candidates and verified employer permit support with evidence.</span><button className="primary-button">Save vacancy review</button></div></form></details>
      </article>)}</div>}
    </section>
    <section className="import-guidance"><h2>Channel B rules</h2><ul><li>Only verified, legitimate recruitment agencies are approved for vacancy discovery. Agency verification does not depend on the agency offering visa sponsorship.</li><li>Search only cook and chef vacancies matching your CV and target roles.</li><li>For every vacancy, assess international-candidate eligibility and the employer's work-permit support separately.</li><li>Do not claim a vacancy is sponsorship-verified unless the employer's own evidence confirms it.</li><li>Pause applications for CAPTCHA, access restrictions, missing information or required user consent.</li></ul></section>
    <footer>Private agency directory · Nine target countries · Verified agencies only for discovery</footer>
  </main>;
}
