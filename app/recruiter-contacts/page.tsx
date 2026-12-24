import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createRecruiterContact, addRecruiterContactEvent, updateRecruiterContact } from "./actions";

export default async function RecruiterContactsPage() {
  const supabase = await createClient();
  const {data:auth,error:authError} = await supabase.auth.getClaims();
  if (authError || !auth?.claims?.sub) redirect("/login");
  const userId = auth.claims.sub;
  const [{data:contacts,error:contactError},{data:events},{data:jobs},{data:applications},{data:agencies},{data:vacancies}] = await Promise.all([
    supabase.from("recruiter_contacts").select("*").eq("user_id",userId).order("updated_at",{ascending:false}).limit(300),
    supabase.from("recruiter_contact_events").select("*").eq("user_id",userId).order("event_at",{ascending:false}).limit(500),
    supabase.from("jobs").select("id,employer,job_title").eq("user_id",userId).order("created_at",{ascending:false}).limit(150),
    supabase.from("applications").select("id,job_id,status").eq("user_id",userId).order("created_at",{ascending:false}).limit(150),
    supabase.from("recruitment_agencies").select("id,agency_name,country").eq("user_id",userId).order("agency_name").limit(150),
    supabase.from("agency_vacancies").select("id,agency_id,job_title,country").eq("user_id",userId).order("discovered_at",{ascending:false}).limit(150)
  ]);
  const jobMap = new Map((jobs ?? []).map(j=>[j.id, j.job_title+" · "+j.employer]));
  const agencyMap = new Map((agencies ?? []).map(a=>[a.id,a.agency_name]));
  const vacancyMap = new Map((vacancies ?? []).map(v=>[v.id,v.job_title+" · "+(agencyMap.get(v.agency_id) || "Agency")]));
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Riyadh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const day = (d:string) => Math.floor(Date.parse(d+"T00:00:00Z")/86400000);
  const due = (contacts ?? []).filter(c=>c.next_follow_up_date && day(c.next_follow_up_date)<=day(today) && !["Closed","Not interested"].includes(c.contact_status));
  const replies = (events ?? []).filter(e=>e.event_type==="Reply received").length;
  const eventMap = new Map<string,NonNullable<typeof events>>();
  for (const e of events ?? []) eventMap.set(e.recruiter_contact_id,[...(eventMap.get(e.recruiter_contact_id) ?? []),e]);
  const methods = ["Email","Phone","LinkedIn","Website form","Other"];
  const eventTypes = ["Contact made","Email sent","Call made","Message sent","Reply received","Follow-up scheduled","Follow-up completed","Meeting","Note"];

  return <main className="shell">
    <header className="topbar"><Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link><div className="top-actions"><Link className="quiet-button" href="/application-centre">AI Application Centre</Link><Link className="quiet-button" href="/agency-contacts">Agency Contact Log</Link><Link className="quiet-button" href="/applications">Applications</Link></div></header>
    <section className="page-heading"><p className="eyebrow">SHARED RECRUITER RELATIONSHIP MANAGEMENT</p><h1>Recruiter Contact Centre</h1><p className="subheading">One contact book for Channel A job portals, Channel B European agencies and direct employers. Record every real conversation, reply and next step.</p></section>
    {contactError && <section className="panel error-panel"><h2>Could not load recruiter contacts</h2><p>{contactError.message}</p></section>}
    <section className="stats">
      <article className="stat-card"><span>Recruiter contacts</span><strong>{contacts?.length ?? 0}</strong><small>Saved in your private contact book</small></article>
      <article className="stat-card"><span>Replies recorded</span><strong>{replies}</strong><small>From your interaction history</small></article>
      <article className="stat-card"><span>Follow-ups due</span><strong>{due.length}</strong><small>Due today or overdue · Saudi time</small></article>
      <article className="stat-card"><span>Open conversations</span><strong>{(contacts ?? []).filter(c=>!["Closed","Not interested"].includes(c.contact_status)).length}</strong><small>Not marked closed</small></article>
    </section>
    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">ADD A RECRUITER</p><h2>Save recruiter contact details</h2><p className="subheading">Link the person to a direct vacancy, application, agency or agency vacancy when known.</p></div></div>
      <form action={createRecruiterContact} className="job-editor">
        <div className="editor-grid">
          <label>Recruiter full name<input name="full_name" required maxLength={160} placeholder="Contact person"/></label>
          <label>Company / agency<input name="company_name" required maxLength={200} placeholder="Employer or recruitment agency"/></label>
          <label>Channel<select name="channel"><option>Channel A</option><option>Channel B</option><option>Other</option></select></label>
          <label>Recruiter role<input name="job_title" maxLength={160} placeholder="Talent acquisition / chef recruiter"/></label>
          <label>Country<input name="country" maxLength={100} placeholder="Country"/></label>
          <label>Preferred contact method<select name="contact_method">{methods.map(m=><option key={m}>{m}</option>)}</select></label>
          <label>Email<input name="email" type="email" maxLength={254} placeholder="name@company.com"/></label>
          <label>Phone<input name="phone" maxLength={60} placeholder="+..."/></label>
          <label>LinkedIn profile URL<input name="linkedin_url" type="url" placeholder="https://linkedin.com/in/..."/></label>
          <label>Company website<input name="website_url" type="url" placeholder="https://..."/></label>
          <label>Link to saved job<select name="job_id"><option value="">Not linked</option>{(jobs ?? []).map(j=><option key={j.id} value={j.id}>{j.job_title} · {j.employer}</option>)}</select></label>
          <label>Link to application<select name="application_id"><option value="">Not linked</option>{(applications ?? []).map(a=><option key={a.id} value={a.id}>{jobMap.get(a.job_id) || "Application"} · {a.status}</option>)}</select></label>
          <label>Link to agency<select name="agency_id"><option value="">Not linked</option>{(agencies ?? []).map(a=><option key={a.id} value={a.id}>{a.agency_name} · {a.country}</option>)}</select></label>
          <label>Link to agency vacancy<select name="agency_vacancy_id"><option value="">Not linked</option>{(vacancies ?? []).map(v=><option key={v.id} value={v.id}>{v.job_title} · {v.country}</option>)}</select></label>
          <label>Next follow-up date<input name="next_follow_up_date" type="date"/></label>
          <label className="wide-field">Initial notes<textarea name="notes" rows={2} maxLength={5000} placeholder="Where you found this recruiter, relevant vacancy, contact context..."/></label>
        </div>
        <div className="editor-footer"><span>Saving a contact does not send an email or message.</span><button className="primary-button">Save recruiter</button></div>
      </form>
    </section>
    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">CONTACT BOOK & FOLLOW-UP QUEUE</p><h2>Recruiters and conversation history</h2></div><Link className="quiet-button" href="/follow-ups">Open all follow-up reminders</Link></div>
      {!contacts?.length ? <div className="empty-state"><p>No recruiter contacts yet. Add your first contact above.</p></div> : <div className="jobs-list">{(contacts ?? []).map(c=><article className="job-card" key={c.id}>
        <div className="job-card-head"><div><p className="job-location">{c.channel} · {c.country || "Country not set"} · {c.company_name}</p><h2>{c.full_name}</h2><p className="job-employer">{c.job_title || "Recruiter"} · {c.contact_status}</p></div><span className="tag">{c.next_follow_up_date ? "Follow-up: "+c.next_follow_up_date : "No follow-up set"}</span></div>
        <div className="job-meta"><span>{c.email || "No email"}</span><span>{c.phone || "No phone"}</span><span>{c.contact_method}</span>{c.linkedin_url && <a href={c.linkedin_url} target="_blank" rel="noreferrer">LinkedIn</a>}{c.website_url && <a href={c.website_url} target="_blank" rel="noreferrer">Website</a>}</div>
        <div className="job-meta"><span>Job: {c.job_id ? jobMap.get(c.job_id) || "Linked job" : "Not linked"}</span><span>Agency: {c.agency_id ? agencyMap.get(c.agency_id) || "Linked agency" : "Not linked"}</span><span>Agency vacancy: {c.agency_vacancy_id ? vacancyMap.get(c.agency_vacancy_id) || "Linked vacancy" : "Not linked"}</span></div>
        {c.notes && <p>{c.notes}</p>}
        <details className="job-editor"><summary>Update contact details and status</summary><form action={updateRecruiterContact} className="job-editor"><input type="hidden" name="contact_id" value={c.id}/><div className="editor-grid"><label>Status<select name="contact_status" defaultValue={c.contact_status}>{["New","Contacted","Replied","Follow-up due","Positive","Not interested","Closed"].map(s=><option key={s}>{s}</option>)}</select></label><label>Email<input name="email" type="email" defaultValue={c.email || ""}/></label><label>Phone<input name="phone" defaultValue={c.phone || ""}/></label><label>Next follow-up<input name="next_follow_up_date" type="date" defaultValue={c.next_follow_up_date || ""}/></label><label className="wide-field">Notes<textarea name="notes" rows={2} defaultValue={c.notes || ""}/></label></div><div className="editor-footer"><button className="primary-button">Update contact</button></div></form></details>
        <details className="job-editor"><summary>Log contact, message, reply or follow-up</summary><form action={addRecruiterContactEvent} className="job-editor"><input type="hidden" name="recruiter_contact_id" value={c.id}/><div className="editor-grid">
          <label>Activity type<select name="event_type">{eventTypes.map(t=><option key={t}>{t}</option>)}</select></label>
          <label>Date and time<input name="event_at" type="datetime-local"/></label>
          <label>Contact method<select name="contact_method"><option value="">Not specified</option>{methods.map(m=><option key={m}>{m}</option>)}</select></label>
          <label>Subject / topic<input name="subject" maxLength={250} placeholder="Vacancy enquiry / reply subject"/></label>
          <label>Next follow-up date<input name="next_follow_up_date" type="date"/></label>
          <label>Evidence URL<input name="evidence_url" type="url" placeholder="https://..."/></label>
          <label className="wide-field">Interaction details / exact reply<textarea name="details" rows={3} required maxLength={5000} placeholder="Record what was actually sent or what the recruiter actually replied. Keep sponsorship evidence exact."/></label>
        </div><div className="editor-footer"><span>Only record messages after they are actually sent or replies after they are received.</span><button className="primary-button">Save interaction</button></div></form></details>
        <div className="source-section"><h3>Interaction history ({(eventMap.get(c.id) ?? []).length})</h3>{!(eventMap.get(c.id) ?? []).length ? <p className="empty-hint">No interactions recorded yet.</p> : <div className="jobs-list">{(eventMap.get(c.id) ?? []).map(e=><div className="job-meta" key={e.id}><strong>{e.event_type}</strong><span>{new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Riyadh"}).format(new Date(e.event_at))} · Saudi time</span>{e.subject && <span>{e.subject}</span>}<span>{e.details}</span>{e.next_follow_up_date && <span>Next follow-up: {e.next_follow_up_date}</span>}{e.evidence_url && <a href={e.evidence_url} target="_blank" rel="noreferrer">Open evidence</a>}</div>)}</div>}</div>
      </article>)}</div>}
    </section>
    <section className="import-guidance"><h2>Contact safety and evidence rules</h2><ul><li>This centre stores contact details and conversation history; it does not monitor private inboxes or send messages automatically.</li><li>Only record a reply after it has actually arrived. Keep the original message or evidence link where possible.</li><li>Recruiter statements about visa support must be checked against the actual employer and vacancy.</li><li>Never store portal passwords, passport numbers or other unnecessary sensitive identity data in recruiter notes.</li></ul></section>
    <footer>Private recruiter CRM · Channel A + Channel B · Time zone: Asia/Riyadh</footer>
  </main>;
}
