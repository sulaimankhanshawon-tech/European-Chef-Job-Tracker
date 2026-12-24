import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { addPortalConnection } from "./actions";

export default async function AutomaticApplicationsPage() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const [{ data: portals }, { data: tasks }] = await Promise.all([
    supabase.from("application_portal_connections").select("id,display_name,portal_url,connection_status,connection_method,updated_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("application_tasks").select("id,channel,status,eligibility_status,document_status,pause_reason,next_action,confirmation_reference,created_at,jobs(employer,job_title,country)").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);

  return <main className="shell">
    <header className="topbar">
      <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
      <div className="top-actions"><Link className="quiet-button" href="/application-centre">AI Application Centre</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
    </header>
    <section className="page-heading">
      <p className="eyebrow">CONTROLLED APPLICATION WORKFLOW</p>
      <h1>Automatic Application Engine</h1>
      <p className="subheading">Register supported portals, prepare eligible applications and track every pause, approval and confirmed submission.</p>
    </section>
    <section className="panel application-safety-panel">
      <div><p className="eyebrow">CURRENT CAPABILITY</p><h2>Portal registry and secure application queue</h2>
      <p>The database foundation is ready. Portal registration below saves the public portal URL only. Live account connection and browser actions require a supported integration to be connected and tested. No credentials, cookies or CAPTCHA answers are stored here.</p></div>
    </section>
    <section className="panel">
      <div><p className="eyebrow">CHANNEL A — MY JOB PORTALS</p><h2>Register a job portal</h2>
      <p>Use the official portal URL. This does not connect your account or authorize applications.</p></div>
      <form action={addPortalConnection} className="form-grid">
        <label>Portal name<input name="display_name" required placeholder="Example: Employer careers portal" /></label>
        <label>Provider key<input name="provider_key" required placeholder="example-portal" pattern="[a-z0-9][a-z0-9_-]{1,60}" /></label>
        <label className="full-width">Official HTTPS URL<input name="portal_url" type="url" required placeholder="https://careers.example.com" /></label>
        <label className="full-width">Notes (optional)<textarea name="notes" rows={2} placeholder="Supported application route or account notes" /></label>
        <button className="primary-button" type="submit">Save portal URL</button>
      </form>
      <div className="record-list">{(portals || []).length ? portals!.map((portal) => <article className="record-card" key={portal.id}>
        <div><strong>{portal.display_name}</strong><p><a href={portal.portal_url} target="_blank" rel="noreferrer">{portal.portal_url}</a></p><small>{portal.connection_method.replaceAll("_"," ")} · {portal.connection_status.replaceAll("_"," ")}</small></div>
        <span className="status-pill">{portal.connection_status}</span>
      </article>) : <p>No portals registered yet.</p>}</div>
    </section>
    <section className="panel">
      <div><p className="eyebrow">SHARED QUEUE — CHANNEL A & B</p><h2>Application tasks</h2><p>Every vacancy must pass its channel-specific eligibility checks and document review. A task pauses when human action is required.</p></div>
      <div className="record-list">{(tasks || []).length ? tasks!.map((task: any) => <article className="record-card" key={task.id}>
        <div><strong>{task.jobs?.job_title || "Vacancy"}</strong><p>{task.jobs?.employer || "Employer"} · {task.jobs?.country || ""} · Channel {task.channel}</p><small>Eligibility: {task.eligibility_status} · Documents: {task.document_status}</small>
        {task.pause_reason && <p>{task.pause_reason}</p>}{task.next_action && <small>Next: {task.next_action}</small>}
        {task.confirmation_reference && <small>Confirmation: {task.confirmation_reference}</small>}</div>
        <span className="status-pill">{task.status}</span>
      </article>) : <p>No application tasks yet. Tasks will appear here after a vacancy passes the eligibility and document gates.</p>}</div>
    </section>
    <section className="panel">
      <p className="eyebrow">HUMAN CHECKPOINTS</p><h2>When the engine must pause</h2>
      <ul><li>Portal login, re-authentication or account linking.</li><li>CAPTCHA, identity verification or anti-bot challenge.</li><li>Missing personal details or unanswered employer questions.</li><li>Work-permit, salary, relocation or legal declarations needing your confirmation.</li><li>Final review and explicit approval before submission.</li></ul>
      <p>“Submitted” is reserved for a portal-confirmed result with a confirmation reference or equivalent evidence.</p>
    </section>
    <footer>Automatic Application Engine · Credentials stay with the supported secure connection provider, never in this database.</footer>
  </main>;
}
