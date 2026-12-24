import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import OutreachTemplates from "./outreach-templates";
import { updateAgencyOutreachMessage } from "./actions";

export default async function AgencyOutreachPage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  if (authError || !auth?.claims?.sub) redirect("/login");
  const userId = auth.claims.sub;
  const [{ data: agencies, error: agencyError }, { data: messages, error: messageError }] = await Promise.all([
    supabase.from("recruitment_agencies")
      .select("id,agency_name,country,website_url,careers_url")
      .eq("user_id",userId).eq("agency_verification_status","Verified")
      .order("country",{ascending:true}).order("agency_name",{ascending:true}),
    supabase.from("agency_outreach_messages")
      .select("*").eq("user_id",userId).order("created_at",{ascending:false}).limit(250)
  ]);
  const agencyNames = new Map((agencies ?? []).map(a=>[a.id,a.agency_name]));
  const sentCount = (messages ?? []).filter(m=>m.status !== "Draft").length;
  const replyCount = (messages ?? []).filter(m=>m.status === "Reply received").length;
  const draftCount = (messages ?? []).filter(m=>m.status === "Draft").length;

  return <main className="shell">
    <header className="topbar">
      <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
      <div className="top-actions"><Link className="quiet-button" href="/agencies">Agency Directory</Link><Link className="quiet-button" href="/recruiter-contacts">Recruiter Contact Centre</Link><Link className="quiet-button" href="/agency-contacts">Contact Tracker</Link><Link className="quiet-button" href="/application-centre">AI Application Centre</Link></div>
    </header>
    <section className="page-heading">
      <p className="eyebrow">CHANNEL B / RECRUITER COMMUNICATION</p>
      <h1>Agency Outreach Centre</h1>
      <p className="subheading">Prepare enquiries for verified agencies, save drafts, then record the actual send date and any recruiter response. Messages are never sent by this page.</p>
    </section>
    <section className="stats">
      <article className="stat-card"><span>Verified agencies</span><strong>{agencies?.length ?? 0}</strong><small>Only verified directory entries appear here</small></article>
      <article className="stat-card"><span>Saved drafts</span><strong>{draftCount}</strong><small>Ready for your review</small></article>
      <article className="stat-card"><span>Sent / in progress</span><strong>{sentCount}</strong><small>Marked sent by you</small></article>
      <article className="stat-card"><span>Replies received</span><strong>{replyCount}</strong><small>Replies you recorded</small></article>
    </section>
    <section className="panel application-safety-panel">
      <div><p className="eyebrow">CANDIDATE SUMMARY</p><h2>Chef profile included in drafts</h2>
        <p>10+ years' kitchen experience · Sous Chef in Jeddah · previous Junior Sous Chef roles · Lebanese, Mediterranean, Arabic, grill and international cuisine · led 9 kitchen staff · served 400+ guests daily · reduced food costs by 12%.</p>
        <p>Target roles: Chef de Partie, Junior Sous Chef, Appetizer Chef and suitable Sous Chef positions at smaller restaurants.</p>
      </div>
    </section>
    <section className="import-guidance"><h2>Before sending</h2><ul>
      <li>Confirm the agency's official contact address on its own website.</li>
      <li>Attach your latest CV yourself and check that every statement is accurate.</li>
      <li>Ask about the actual employer and vacancy, not just general agency policy.</li>
      <li>Do not pay recruitment or permit-related fees without independently checking the legal requirements and written terms.</li>
      <li>Record replies here. A recruiter statement alone is not proof of employer sponsorship.</li>
    </ul></section>
    {agencyError && <section className="panel error-panel"><h2>Could not load verified agencies</h2><p>{agencyError.message}</p></section>}
    {!agencyError && (!agencies || agencies.length===0) ? <section className="empty-state"><h2>No verified agencies available</h2><p>Verify an agency in the Agency Directory before preparing an outreach message.</p><Link className="quiet-button" href="/agencies">Open Agency Directory</Link></section> : <OutreachTemplates agencies={agencies ?? []}/>}
    <section className="source-section">
      <div className="source-section-heading"><div><p className="eyebrow">OUTREACH HISTORY</p><h2>Saved drafts, sent messages and replies</h2><p className="subheading">Update a record only after you have actually sent the message or received the reply.</p></div></div>
      {messageError && <section className="panel error-panel"><h2>Could not load outreach history</h2><p>{messageError.message}</p></section>}
      {!messageError && (!messages || messages.length===0) ? <div className="empty-state"><p>No outreach messages saved yet. Use “Save as draft” above to add one to this history.</p></div> :
      <div className="jobs-list">{(messages ?? []).map(message=><article className="job-card" key={message.id}>
        <div className="job-card-head"><div><p className="job-location">{agencyNames.get(message.agency_id) || "Agency"} · {message.template_type}</p><h2>{message.subject}</h2><p className="job-employer">Created {new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeZone:"Asia/Riyadh"}).format(new Date(message.created_at))}</p></div><span className="tag">{message.status}</span></div>
        <details className="job-editor"><summary>View saved message</summary><pre className="outreach-message-preview">{message.message_body}</pre></details>
        <form action={updateAgencyOutreachMessage} className="job-editor">
          <input type="hidden" name="message_id" value={message.id}/>
          <div className="editor-grid">
            <label>Status<select name="status" defaultValue={message.status}><option>Draft</option><option>Sent</option><option>Reply received</option><option>Follow-up needed</option><option>Closed</option></select></label>
            <label>Official recipient email<input type="email" name="contact_email" maxLength={254} defaultValue={message.contact_email || ""} placeholder="Address you actually sent it to"/></label>
            <label>Actual sent date<input type="date" name="sent_at" defaultValue={message.sent_at || ""}/></label>
            <label>Reply received date<input type="date" name="reply_received_at" defaultValue={message.reply_received_at || ""}/></label>
            <label>Next follow-up date<input type="date" name="follow_up_date" defaultValue={message.follow_up_date || ""}/></label>
            <label className="wide-field">Reply summary<textarea name="response_summary" rows={2} maxLength={5000} defaultValue={message.response_summary || ""} placeholder="Summarise what the recruiter actually said, including evidence and any conditions."/></label>
            <label className="wide-field">Notes<textarea name="contact_notes" rows={2} maxLength={5000} defaultValue={message.contact_notes || ""} placeholder="Next step, requested documents, vacancy link or reminder notes."/></label>
          </div>
          <div className="editor-footer"><span>Mark Sent only after you send it yourself. Mark Reply received only after a reply arrives.</span><button className="primary-button">Update outreach record</button></div>
        </form>
      </article>)}</div>}
    </section>
    <footer>Private outreach log · Drafts only · No email sent from this dashboard</footer>
  </main>;
}
