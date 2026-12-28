import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { addPortalConnection, enableStandingAuthorization, revokeStandingAuthorization } from "./actions";
import IndeedConnectionButton from "./indeed-connection-button";
import LinkedInConnectionButton from "./linkedin-connection-button";
import CandidateApplicationProfileForm from "./candidate-profile-form";

export default async function AutomaticApplicationsPage({ searchParams }: { searchParams: Promise<{ profile_saved?: string; profile_error?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (authError || !userId) redirect("/login");

  const [{ data: portals }, { data: tasks }, { data: authorization }, { data: candidateProfile }, { data: masterCvs }, { data: authUser }] = await Promise.all([
    supabase.from("application_portal_connections").select("id,display_name,portal_url,connection_status,connection_method,external_profile_label,connection_checked_at,updated_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("application_tasks").select("id,channel,status,eligibility_status,document_status,pause_reason,next_action,confirmation_reference,created_at,jobs(employer,job_title,country)").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("application_submission_policies").select("enabled,authorized_at,revoked_at,authorization_version").eq("user_id", userId).maybeSingle(),
    supabase.from("candidate_application_profiles").select("full_name,email,phone,nationality,current_country,whatsapp_number,salary_expectation,availability").eq("user_id", userId).maybeSingle(),
    supabase.from("documents").select("id,title,document_type,storage_path").eq("user_id", userId).eq("document_type", "Master CV").not("storage_path", "is", null).order("created_at", { ascending: false }).limit(1),
    supabase.auth.getUser(),
  ]);

  return <main className="shell">
    <header className="topbar">
      <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
      <div className="top-actions"><Link className="quiet-button" href="/application-centre">AI Application Centre</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
    </header>
    <section className="page-heading">
      <p className="eyebrow">CONTROLLED APPLICATION WORKFLOW</p>
      <h1>Automatic Application Engine</h1>
      <p className="subheading">Set a standing policy for routine applications, connect supported portals and track every pause and confirmed submission.</p>
    </section>
    <section className="panel application-safety-panel">
      <div><p className="eyebrow">CURRENT CAPABILITY</p><h2>Application policy and secure queue</h2>
      <p>Daily vacancy discovery is active. The application engine is being connected to your saved candidate profile and Master CV. It will prepare eligible applications from verified job evidence, fill only confirmed answers and use your standing authorization only where the employer portal supports the action. It pauses for missing personal data, document upload limitations, security checks and legal consent.</p></div>
    </section>
    <section className="panel">
      <p className="eyebrow">STANDING AUTHORIZATION</p><h2>Routine applications without per-job approval</h2>
      {authorization?.enabled ? <>
        <p><strong>Enabled.</strong> Routine preparation is authorized within the saved criteria without separate approval for each vacancy. Final submission remains gated by the employer portal, required documents, accurate personal answers and legally required consent.</p>
        <p><small>Countries: Ireland, Croatia, Poland, Slovenia, Austria, Switzerland, Liechtenstein, Malta, Romania, Hungary and Germany.</small></p>
        <p><small>Authorized: {authorization.authorized_at ? new Date(authorization.authorized_at).toLocaleString() : "Recorded"}</small></p>
        <form action={revokeStandingAuthorization}><button className="quiet-button" type="submit">Revoke standing authorization</button></form>
      </> : <>
        <p>Enable once to authorize routine applications within this scope. You can revoke it at any time.</p>
        <ul>
          <li>Countries: Ireland, Croatia, Poland, Slovenia, Austria, Switzerland, Liechtenstein, Malta, Romania, Hungary and Germany.</li>
          <li>Roles: Junior Sous Chef, Chef de Partie, Appetizer Chef and Sous Chef in small restaurants, plus genuinely matching cook/chef vacancies.</li>
          <li>Channel A: only direct-employer vacancies with verified international-candidate eligibility and employer work-permit support.</li>
          <li>Channel B: only verified recruitment agencies; employer sponsorship and international eligibility are assessed separately for each vacancy.</li>
          <li>Prepare tailored CVs, cover letters and truthful application answers using your verified profile.</li>
          <li>No routine per-job approval. Do not submit if required information or a legally required declaration is unresolved.</li>
        </ul>
        <form action={enableStandingAuthorization}>
          <label className="full-width"><input type="checkbox" name="standing_authorization" value="yes" required /> I authorize automatic submission of routine applications that meet the criteria above, when the supported integrations are connected. I understand that CAPTCHA/security checks, missing personal information, legally required declarations or consent, and unsupported portals will pause the process.</label>
          <button className="primary-button" type="submit">Enable standing authorization</button>
        </form>
      </>}
    </section>
    {params.profile_error && <p className="jobs-feedback" role="alert">{decodeURIComponent(params.profile_error)}</p>}
    <CandidateApplicationProfileForm
      profile={candidateProfile}
      accountEmail={authUser?.user?.email || ""}
      saved={params.profile_saved === "1"}
    />
    <section className="panel">
      <p className="eyebrow">MASTER CV REQUIRED</p>
      <h2>Upload your original CV</h2>
      <p>{masterCvs?.length ? "A Master CV is saved in your private document library." : "No Master CV file is currently saved. Upload your original CV in Documents before the application engine can attach it to employer forms."}</p>
      <Link className="primary-link" href="/documents">Open private Documents Library</Link>
    </section>
    <section className="panel">
      <div><p className="eyebrow">CHANNEL A — CONNECTED PORTAL</p><h2>Indeed Ireland</h2>
      <p>Link the saved Indeed candidate session to this application centre. The check is read-only and will never accept legal terms or submit an application.</p></div>
      <IndeedConnectionButton />
      <p className="fit-notes">Configure the server-only TinyFish API key and Indeed profile ID in Vercel to enable this connection. See <a href="https://github.com/sulaimankhanshawon-tech/European-Chef-Job-Tracker/blob/main/docs/tinyfish-indeed-setup.md" target="_blank" rel="noreferrer">the setup instructions</a>. The account holder must personally review any updated Indeed terms.</p>
    </section>
    <section className="panel">
      <div><p className="eyebrow">CHANNEL A — LINKEDIN</p><h2>LinkedIn job-search account</h2>
      <p>Verify the LinkedIn session you saved in TinyFish. This read-only check records the connection status in your tracker; it does not message members, change your profile or submit applications.</p></div>
      <LinkedInConnectionButton />
      <p className="fit-notes">Add the server-only TINYFISH_LINKEDIN_PROFILE_ID in Vercel Environment Variables. Use the TinyFish browser profile that contains your saved LinkedIn sign-in. Keep TINYFISH_API_KEY server-only.</p>
    </section>
    <section className="panel">
      <div><p className="eyebrow">CHANNEL A — MY JOB PORTALS</p><h2>Register a job portal</h2>
            <p>Use the official portal URL. This does not connect your account or authorize applications by itself.</p></div>
      <form action={addPortalConnection} className="form-grid">
        <label>Portal name<input name="display_name" required placeholder="Example: Employer careers portal" /></label>
        <label>Provider key<input name="provider_key" required placeholder="example-portal" pattern="[a-z0-9][a-z0-9_-]{1,60}" /></label>
        <label className="full-width">Official HTTPS URL<input name="portal_url" type="url" required placeholder="https://careers.example.com" /></label>
        <label className="full-width">Notes (optional)<textarea name="notes" rows={2} placeholder="Supported application route or account notes" /></label>
        <button className="primary-button" type="submit">Save portal URL</button>
      </form>
      <div className="record-list">{(portals || []).length ? portals!.map((portal) => <article className="record-card" key={portal.id}>
        <div><strong>{portal.display_name}</strong><p><a href={portal.portal_url} target="_blank" rel="noreferrer">{portal.portal_url}</a></p><small>{portal.connection_method.replaceAll("_"," ")} · {portal.connection_status.replaceAll("_"," ")}{portal.external_profile_label ? " · " + portal.external_profile_label : ""}</small>{portal.connection_checked_at && <small>Checked: {new Date(portal.connection_checked_at).toLocaleString()}</small>}</div>
        <span className="status-pill">{portal.connection_status}</span>
      </article>) : <p>No portals registered yet.</p>}</div>
    </section>
    <section className="panel">
      <div><p className="eyebrow">SHARED QUEUE — CHANNEL A & B</p><h2>Application tasks</h2><p>Every vacancy must pass its channel-specific eligibility checks and document preparation gates.</p></div>
      <div className="record-list">{(tasks || []).length ? tasks!.map((task: any) => <article className="record-card" key={task.id}>
        <div><strong>{task.jobs?.job_title || "Vacancy"}</strong><p>{task.jobs?.employer || "Employer"} · {task.jobs?.country || ""} · Channel {task.channel}</p><small>Eligibility: {task.eligibility_status} · Documents: {task.document_status}</small>
        {task.pause_reason && <p>{task.pause_reason}</p>}{task.next_action && <small>Next: {task.next_action}</small>}
        {task.confirmation_reference && <small>Confirmation: {task.confirmation_reference}</small>}</div>
        <span className="status-pill">{task.status}</span>
      </article>) : <p>No application tasks yet. Tasks will appear here after a vacancy passes the eligibility and document gates.</p>}</div>
    </section>
    <section className="panel">
      <p className="eyebrow">NON-WAIVABLE CHECKPOINTS</p><h2>When the engine must pause</h2>
      <ul><li>Portal login, re-authentication or account linking when the session is unavailable.</li><li>CAPTCHA, identity verification or anti-bot challenge.</li><li>Missing personal details or unanswered employer questions.</li><li>Work-permit, salary, relocation or legal declarations requiring your personal confirmation.</li><li>Any portal-required consent that cannot be validly covered by this standing policy.</li></ul>
      <p>“Submitted” is reserved for a portal-confirmed result with a confirmation reference or equivalent evidence.</p>
    </section>
    <footer>Automatic Application Engine · Never store portal passwords, session cookies, access tokens or CAPTCHA answers in this database.</footer>
  </main>;
}
