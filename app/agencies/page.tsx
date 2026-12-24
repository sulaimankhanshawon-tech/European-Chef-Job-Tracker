import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { addAgency } from "./actions";

export default async function AgenciesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");
  const userId = auth.claims.sub;
  const [{ data: agencies, error: agencyError }, { data: vacancies, error: vacancyError }] = await Promise.all([
    supabase.from("recruitment_agencies").select("id,agency_name,country,website_url,careers_url,hospitality_focus,chef_recruitment_status,international_candidate_status,work_permit_support_status,sponsorship_evidence,evidence_url,last_checked_at").eq("user_id",userId).order("created_at",{ascending:false}),
    supabase.from("agency_vacancies").select("id,agency_id,job_title,employer_name,country,city,job_url,application_url,international_candidate_status,sponsorship_status,work_permit_cost_coverage,vacancy_status").eq("user_id",userId).order("discovered_at",{ascending:false}).limit(100)
  ]);
  const params = await searchParams;
  return <main className="shell">
    <header className="topbar"><Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link><div className="top-actions"><Link className="quiet-button" href="/application-centre">AI Application Centre</Link><Link className="quiet-button" href="/">Dashboard</Link></div></header>
    <section className="page-heading"><p className="eyebrow">CHANNEL B / RECRUITMENT NETWORK</p><h1>European Agency Directory</h1><p className="subheading">Collect official hospitality recruiters across your nine target countries, review their chef vacancies and verify international hiring and work-permit support before applying.</p></section>
    {params.saved === "1" && <p className="jobs-feedback" role="status">Agency saved to your private directory.</p>}
    {(agencyError || vacancyError) && <section className="panel error-panel"><h2>Could not load agency records</h2><p>{agencyError?.message ?? vacancyError?.message}</p></section>}
    <section className="stats"><article className="stat-card"><span>Agencies saved</span><strong>{agencies?.length ?? 0}</strong><small>Across your target countries</small></article><article className="stat-card"><span>Vacancies saved</span><strong>{vacancies?.length ?? 0}</strong><small>Agency vacancy records</small></article><article className="stat-card"><span>Verified sponsorship</span><strong>{vacancies?.filter(v=>v.sponsorship_status==="Verified" && v.international_candidate_status==="Accepted").length ?? 0}</strong><small>Both conditions evidenced</small></article></section>
    <section className="panel"><div><p className="eyebrow">ADD A RECRUITER</p><h2>Save an official agency</h2><p>Start with a real agency website. New entries remain unverified until evidence is checked.</p></div>
      <form action={addAgency} className="job-editor"><div className="editor-grid">
        <label>Agency name *<input name="agency_name" required maxLength={160} placeholder="Recruitment agency name"/></label>
        <label>Country *<select name="country" defaultValue="Ireland">{["Ireland","Croatia","Poland","Slovenia","Austria","Switzerland","Liechtenstein","Hungary","Germany"].map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Official website *<input name="website_url" type="url" required placeholder="https://agency.example"/></label>
        <label>Careers / vacancies page<input name="careers_url" type="url" placeholder="https://agency.example/jobs"/></label>
        <label className="wide-field">Hospitality / chef focus<input name="hospitality_focus" maxLength={500} placeholder="Chef recruitment, hotels, restaurants..."/></label>
      </div><div className="editor-footer"><span>Only HTTPS public websites. Sponsorship starts as unverified.</span><button className="primary-button">Save agency</button></div></form>
    </section>
    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">AGENCY DIRECTORY</p><h2>Saved recruitment agencies</h2></div></div>
      {!agencies?.length ? <div className="empty-state"><h2>No agencies saved yet</h2><p>Add official recruitment agency websites here. Agency discovery automation will be connected in a later step.</p></div> :
      <div className="jobs-list">{agencies.map(a=><article className="job-card" key={a.id}><div className="job-card-head"><div><p className="job-location">{a.country} · {a.hospitality_focus || "Hospitality focus not confirmed"}</p><h2>{a.agency_name}</h2><p className="job-employer">{a.website_url}</p></div><span className="tag">{a.work_permit_support_status} sponsorship</span></div><div className="job-meta"><span>Chef recruitment: {a.chef_recruitment_status}</span><span>International candidates: {a.international_candidate_status}</span></div><div className="job-card-foot"><div className="job-links"><a href={a.website_url} target="_blank" rel="noreferrer">Official website</a>{a.careers_url && <a href={a.careers_url} target="_blank" rel="noreferrer">Careers page</a>}{a.evidence_url && <a href={a.evidence_url} target="_blank" rel="noreferrer">Sponsorship evidence</a>}</div><span>Evidence required before shortlist</span></div></article>)}</div>}
    </section>
    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">AGENCY VACANCIES</p><h2>Vacancy review queue</h2></div></div>
      {!vacancies?.length ? <div className="empty-state"><h2>No agency vacancies yet</h2><p>Vacancy collection and agency-site search will be added after the directory is in place.</p></div> :
      <div className="jobs-list">{vacancies.map(v=><article className="job-card" key={v.id}><div className="job-card-head"><div><p className="job-location">{v.country}{v.city ? " · "+v.city : ""}</p><h2>{v.job_title}</h2><p className="job-employer">{v.employer_name || "Employer not identified"}</p></div><span className="tag">{v.vacancy_status}</span></div><div className="job-meta"><span>International: {v.international_candidate_status}</span><span>Sponsorship: {v.sponsorship_status}</span><span>Permit costs: {v.work_permit_cost_coverage}</span></div><div className="job-links"><a href={v.job_url} target="_blank" rel="noreferrer">Vacancy page</a>{v.application_url && <a href={v.application_url} target="_blank" rel="noreferrer">Apply</a>}</div></article>)}</div>}
    </section>
    <section className="import-guidance"><h2>Strict verification rule</h2><ul><li>Agency recruitment does not automatically mean visa sponsorship.</li><li>Only explicit employer/non-EU work-authorisation support qualifies as verified.</li><li>Unverified agency vacancies cannot be marked as submitted or treated as eligible matches.</li><li>Applications pause if the site requires CAPTCHA, unavailable consent or missing candidate details.</li></ul></section>
    <footer>Private agency directory · Nine target countries · Sponsorship evidence required</footer>
  </main>;
}
