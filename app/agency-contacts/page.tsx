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

  const [{ data: vacancies, error: vacancyError }, { data: agencies }, { data: contacts, error: contactError }, { data: outreachMessages, error: outreachError }] = await Promise.all([
    supabase.from("agency_vacancies").select("id,agency_id,job_title,employer_name,country,city,job_url,vacancy_status").eq("user_id",userId).order("discovered_at",{ascending:false}).limit(100),
    supabase.from("recruitment_agencies").select("id,agency_name").eq("user_id",userId),
    supabase.from("agency_vacancy_contacts").select("*").eq("user_id",userId).order("contact_date",{ascending:false}).limit(250),
    supabase.from("agency_outreach_messages").select("id,agency_id,subject,template_type,status,sent_at,reply_received_at,follow_up_date,contact_email,response_summary,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(250)
  ]);
  const agencyNames = new Map((agencies ?? []).map(a=>[a.id,a.agency_name]));
  const vacancyNames = new Map((vacancies ?? []).map(v=>[v.id, v.job_title + " · " + (agencyNames.get(v.agency_id) || "Agency")]));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const dayNumber = (value:string) => Math.floor(Date.parse(value + "T00:00:00Z") / 86400000);
  const todayNumber = dayNumber(today);
  const reminderItems = [
    ...(contacts ?? []).map(c => ({
      id: "vacancy-" + c.id,
      kind: "Vacancy contact" as const,
      title: vacancyNames.get(c.agency_vacancy_id) || "Agency vacancy",
      detail: c.contact_person || "Recruiter not named",
      date: c.next_follow_up_date,
      status: c.recruiter_response,
      href: "/agency-contacts"
    })),
    ...(outreachMessages ?? [])
      .filter(m => ["Sent", "Reply received", "Follow-up needed"].includes(m.status))
      .map(m => ({
        id: "outreach-" + m.id,
        kind: "Agency outreach" as const,
        title: agencyNames.get(m.agency_id) || "Agency",
        detail: m.subject,
        date: m.follow_up_date,
        status: m.status,
        href: "/agency-outreach"
      }))
  ];
  const datedReminders = reminderItems.filter(item => item.date);
  const overdueReminders = datedReminders.filter(item => dayNumber(item.date!) < todayNumber);
  const dueTodayReminders = datedReminders.filter(item => dayNumber(item.date!) === todayNumber);
  const upcomingReminders = datedReminders.filter(item => dayNumber(item.date!) > todayNumber && dayNumber(item.date!) <= todayNumber + 7);
  const noDateReminders = reminderItems.filter(item => !item.date);
  const followUpGroups = [
    { title: "Overdue", hint: "Follow-up date has passed", items: overdueReminders },
    { title: "Due today", hint: "Contact needs attention today", items: dueTodayReminders },
    { title: "Upcoming · next 7 days", hint: "Prepare the next follow-up", items: upcomingReminders },
    { title: "No date set", hint: "Add a follow-up date when appropriate", items: noDateReminders }
  ];

  return <main className="shell">
    <header className="topbar"><Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link><div className="top-actions"><Link className="quiet-button" href="/agency-outreach">Agency Outreach</Link><Link className="quiet-button" href="/agencies">Agency Directory</Link><Link className="quiet-button" href="/recruiter-contacts">Recruiter Contact Centre</Link><Link className="quiet-button" href="/application-centre">AI Application Centre</Link></div></header>
    <section className="page-heading"><p className="eyebrow">CHANNEL B / FOLLOW-UP</p><h1>Agency Contact & Employer Confirmation</h1><p className="subheading">Log each recruiter conversation, identify the actual employer, and record written answers about non-EU eligibility, permits and costs.</p></section>
    {(vacancyError || contactError || outreachError) && <section className="panel error-panel"><h2>Could not load all reminder records</h2><p>{vacancyError?.message ?? contactError?.message ?? outreachError?.message}</p></section>}
    <section className="stats"><article className="stat-card"><span>Overdue follow-ups</span><strong>{overdueReminders.length}</strong><small>Past their scheduled date</small></article><article className="stat-card"><span>Due today</span><strong>{dueTodayReminders.length}</strong><small>Need attention today</small></article><article className="stat-card"><span>Upcoming · 7 days</span><strong>{upcomingReminders.length}</strong><small>Scheduled ahead</small></article><article className="stat-card"><span>No date set</span><strong>{noDateReminders.length}</strong><small>Active items without a reminder date</small></article></section>

    <section className="source-section"><div className="source-section-heading"><div><p className="eyebrow">REMINDER CENTRE</p><h2>All recruiter follow-ups</h2><p className="subheading">Vacancy contacts and active agency outreach in one list. Today in Saudi Arabia: {today}. Upcoming reminders cover the next seven days.</p></div></div>
      <div className="jobs-list">{followUpGroups.map(group=><article className="job-card" key={group.title}>
        <div className="job-card-head"><div><h2>{group.title} <span className="tag">{group.items.length}</span></h2><p className="job-employer">{group.hint}</p></div></div>
        {!group.items.length ? <p className="empty-hint">Nothing in this group.</p> : <div className="jobs-list">{group.items.map(item=><div className="job-meta" key={item.id}>
          <strong>{item.title}</strong>
          <span>{item.kind} · {item.detail}</span>
          <span>{item.date || "No date"}</span>
          <span>{item.status}</span>
          <Link href={item.href}>Open record</Link>
        </div>)}</div>}
      </article>)}</div>
    </section>

    <section className="source-section">
      <div className="source-section-heading"><div><p className="eyebrow">AGENCY OUTREACH</p><h2>Messages sent and recruiter replies</h2><p className="subheading">This is the shared outreach history from the Agency Outreach Centre.</p></div><Link className="quiet-button" href="/agency-outreach">Open Outreach Centre</Link></div>
      {outreachError && <div className="panel error-panel"><p>{outreachError.message}</p></div>}
      {!outreachError && (!outreachMessages || outreachMessages.length===0) ? <div className="empty-state"><p>No outreach drafts or sent messages have been logged yet.</p><Link className="quiet-button" href="/agency-outreach">Prepare an agency message</Link></div> :
      <div className="jobs-list">{(outreachMessages ?? []).map(message=><article className="job-card" key={message.id}>
        <div className="job-card-head"><div><p className="job-location">{agencyNames.get(message.agency_id) || "Agency"} · {message.template_type}</p><h2>{message.subject}</h2><p className="job-employer">{message.contact_email || "Recipient email not recorded"}</p></div><span className="tag">{message.status}</span></div>
        <div className="job-meta"><span>Sent: {message.sent_at || "Not sent / not recorded"}</span><span>Reply: {message.reply_received_at || "No reply recorded"}</span><span>Follow-up: {message.follow_up_date || "Not scheduled"}</span></div>
        {message.response_summary && <p>{message.response_summary}</p>}
      </article>)}</div>}
    </section>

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
              <label className="wide-field"><span><input type="checkbox" name="employer_confirmed"/> Actual employer identity confirmed</span></label>
              <label>Actual employer name<input name="employer_name" maxLength={200} placeholder="Employer legal / trading name"/></label>
              <label>Employer contact details<input name="employer_contact" maxLength={300} placeholder="Employer contact name, email or phone"/></label>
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
