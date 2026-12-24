import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DocumentsLibrary from "./documents-library";

export default async function DocumentsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const userId = data.claims.sub;

  const [{ data: documents, error: documentsError }, { data: jobs }, { data: applications }] = await Promise.all([
    supabase.from("documents").select("id,title,document_type,version_label,storage_path,job_id,application_id,notes,created_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
    supabase.from("jobs").select("id,employer,job_title,country").eq("user_id", userId).order("date_found", { ascending: false }).limit(300),
    supabase.from("applications").select("id,job_id,status").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
  ]);

  const jobMap = new Map((jobs ?? []).map((job) => [job.id, job]));
  const appMap = new Map((applications ?? []).map((app) => [app.id, app]));
  const records = (documents ?? []).map((doc) => ({
    ...doc,
    job: doc.job_id ? jobMap.get(doc.job_id) ?? null : null,
    application: doc.application_id ? appMap.get(doc.application_id) ?? null : null,
  }));

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/jobs">Job tracker</Link><Link className="quiet-button" href="/cv-generator">CV Generator</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/">Dashboard</Link><form action="/auth/signout" method="post"><button className="quiet-button">Sign out</button></form></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / PRIVATE FILES</p>
        <h1>CV & document library</h1>
        <p className="subheading">Keep your master CV, job-tailored CVs, cover letters and supporting documents in one private place. Link each file to the vacancy or application it belongs to.</p>
      </section>
      {documentsError ? <section className="panel error-panel"><div><h2>Could not load your documents</h2><p>{documentsError.message}</p></div></section> :
        <DocumentsLibrary documents={records} jobs={jobs ?? []} applications={applications ?? []} />}
      <footer>Private to your account · Files are stored in a private bucket and are not public links</footer>
    </main>
  );
}
