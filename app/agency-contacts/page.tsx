import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { addAgencyVacancyContact } from "./actions";

const payers = ["Employer","Candidate","Shared","Not stated"];

export default async function AgencyContactsPage() {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");
  const userId = auth.claims.sub;

  const [{ data: vacancies, error: vacancyError }, { data: agencies }, { data: contacts, error: contactError }] = await Promise.all([
    supabase.from("agency_vacancies").select("id,agency_id,job_title,employer_name,country,city,job_url,vacancy_status").eq("user_id",userId).order("discovered_at",{ascending:false}).limit(100),
    supabase.from("recruitment_agencies").select("id,agency_name").eq("user_id",userId),
    supabase.from("agency_vacancy_contacts").select("*").eq("user_id",userId).order("contact_date",{ascending:false}).limit(250)
  ]);
  const agencyNames = new Map((agencies ?? []).map(a=>[a.id,a.agency_name]));
  const vacancyNames = new Map((vacancies ?? []).map(v=>[v.id, v.job_title + " · " + (agencyNames.get(v.agency_id) || "Agency")]));
  const payerSelect = (name:string, label:string) => <label>{label}<select name={name} defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>;

  return <main className="shell">
    <header className="topbar"><Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link><div className="top-actions"><Link className="quiet-button" href="/agencies">Agency Directory</Link><Link className="quiet-button" href="/application-centre">AI Application Centre</Link></div></header>
    <section className="page-heading"><p className="eyebrow">CHANNEL B / FOLLOW-UP</p><h1>Agency Contact & Employer Confirmation</h1><p className="subheading">Log each recruiter conversation, identify the actual employer, and record written answers about non-EU eligibility, permits and costs.</p></section>
    {(vacancyError || contactError) && <section className="panel error-panel"><h2>Could not load contact records</h2><p>{vacancyError?.message ?? contactError?.message}</p></section>}
    <section className="stats"><article className="stat-card"><span>Vacancies to follow up</span><strong>{vacancies?.length ?? 0}</strong><small>Saved agency vacancy records</small></article><article className="stat-card"><span>Contact records</span><strong>{contacts?.length ?? 0}</strong><small>Recruiter and employer interactions</small></article><article className="stat-card"><span>Next follow-ups scheduled</span><strong>{(contacts ?? []).filter(c=>c.next_follow_up_date && c.next_follow_up_date >= new Date().toISOString().slice(0,10)).length}</strong><small>Dates recorded in the tracker</small></article></section>

    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">RECORD A CONTACT</p><h2>Agency vacancy follow-up log</h2></div></div>
      {!vacancies?.length ? <div className="empty-state"><h2>No agency vacancies to follow up</h2><p>Add a vacancy under the Agency Directory first.</p><Link className="quiet-button" href="/agencies">Open Agency Directory</Link></div> :
      <div className="jobs-list">{vacancies.map(v=><article className="job-card" key={v.id}>
        <div className="job-card-head"><div><p className="job-location">{v.country}{v.city ? " · "+v.city : ""} · {agencyNames.get(v.agency_id) || "Agency"}</p><h2>{v.job_title}</h2><p className="job-employer">{v.employer_name || "Employer not identified"} · {v.vacancy_status}</p></div><a href={v.job_url} target="_blank" rel="noreferrer">Open vacancy</a></div>
        <details className="job-editor"><summary>Log recruiter contact / employer response</summary>
          <form action={addAgencyVacancyContact} className="job-editor"><input type="hidden" name="agency_vacancy_id" value={v.id}/>
            <div className="editor-grid">
              <label>Contact date<input type="date" name="contact_date" defaultValue={new Date().toISOString().slice(0,10)}/></label>
              <label>Contact method<select name="contact_method" defaultValue="Email"><option>Email</option><option>Phone</option><option>Website form</option><option>LinkedIn</option><option>Other</option></select></label>
              <label>Recruiter / contact person<input name="contact_person" maxLength={160} placeholder="Name, if known"/></label>
              <label>Contact email<input name="contact_email" type="email" maxLength={254} placeholder="Recruiter email"/></label>
              <label>Contact phone<input name="contact_phone" maxLength={60} placeholder="Phone number"/></label>
              <label>Recruiter response<select name="recruiter_response" defaultValue="No response"><option>No response</option><option>Responded</option><option>Offer received</option><option>Declined</option><option>More information requested</option></select></label>
              <label>International / non-EU applicants<select name="international_candidate_status" defaultValue="Unverified"><option>Unverified</option><option>Accepted</option><option>Not accepted</option></select></label>
              <label>Employer work-permit support<select name="employer_work_permit_support" defaultValue="Unverified"><option>Unverified</option><option>Verified</option><option>Not offered</option></select></label>
              <label className="wide-field"><span><input type="checkbox" name="employer_confirmed"/> Actual employer identity confirmed</span><input name="employer_name" maxLength={200} placeholder="Actual employer legal / trading name"/></label>
              <label className="wide-field">Employer contact details<input name="employer_contact" maxLength={300} placeholder="Employer contact name, email or phone"/></label>
              <label>Work-permit fee paid by<select name="permit_fee_payer" defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Visa fee paid by<select name="visa_fee_payer" defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Travel paid by<select name="travel_fee_payer" defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Relocation paid by<select name="relocation_fee_payer" defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Medical paid by<select name="medical_fee_payer" defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>
              <label>Recruitment fee paid by<select name="recruitment_fee_payer" defaultValue="Not stated">{payers.map(p=><option key={p}>{p}</option>)}</select></label>
              <label className="wide-field">Written evidence / exact response<textarea name="evidence_notes" rows={3} maxLength={5000} placeholder="Record the exact written confirmation. Do not mark as verified based on an assumption."/></label>
              <label className="wide-field">Evidence URL<input name="evidence_url" type="url" placeholder="https:// official vacancy / employer / recruiter confirmation"/></label>
              <label>Next follow-up date<input type="date" name="next_follow_up_date"/></label>
              <label className="wide-field">Contact notes<textarea name="contact_notes" rows={3} maxLength={5000} placeholder="Questions asked, reply summary, blockers, next action"/></label>
            </div>
            <div className="editor-footer"><span>Permit support can be marked Verified only with written evidence and an evidence link. Each contact is saved as a separate dated record.</span><button className="primary-button">Save contact record</button></div>
          </form>
        </details>
      </article>)}</div>}
    </section>

    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">CONTACT HISTORY</p><h2>Recorded recruiter and employer replies</h2></div></div>
      {!contacts?.length ? <div className="empty-state"><p>No contact records yet. Use the form above after contacting an agency or receiving a response.</p></div> :
      <div className="jobs-list">{contacts.map(c=><article className="job-card" key={c.id}>
        <div className="job-card-head"><div><p className="job-location">{c.contact_date} · {c.contact_method} · {vacancyNames.get(c.agency_vacancy_id) || "Agency vacancy"}</p><h2>{c.recruiter_response}</h2><p className="job-employer">{c.contact_person || "Contact person not recorded"}{c.contact_email ? " · "+c.contact_email : ""}</p></div><span className="tag">{c.employer_work_permit_support} permit support</span></div>
        <div className="job-meta"><span>Non-EU: {c.international_candidate_status}</span><span>Employer confirmed: {c.employer_confirmed ? "Yes" : "No"}</span><span>Employer: {c.employer_name || "Not confirmed"}</span></div>
        <div className="job-meta"><span>Permit: {c.permit_fee_payer}</span><span>Visa: {c.visa_fee_payer}</span><span>Travel: {c.travel_fee_payer}</span><span>Relocation: {c.relocation_fee_payer}</span><span>Medical: {c.medical_fee_payer}</span><span>Recruitment: {c.recruitment_fee_payer}</span></div>
        {c.evidence_notes && <p>{c.evidence_notes}</p>}{c.contact_notes && <p>{c.contact_notes}</p>}
        <div className="job-card-foot">{c.evidence_url && <a href={c.evidence_url} target="_blank" rel="noreferrer">Open written evidence</a>}<span>{c.next_follow_up_date ? "Next follow-up: "+c.next_follow_up_date : "No follow-up date set"}</span></div>
      </article>)}</div>}
    </section>
    <section className="import-guidance"><h2>Evidence rules</h2><ul><li>Agency promises do not prove that the employer will sponsor a work permit.</li><li>Only record Accepted or Verified when written evidence supports the exact vacancy and employer.</li><li>Keep permit, visa, travel, relocation, medical and recruitment costs separate.</li><li>Do not send applications or messages from this tracker; it records contacts only.</li></ul></section>
    <footer>Private contact history · User-owned records · Evidence-led eligibility checks</footer>
  </main>;
}
