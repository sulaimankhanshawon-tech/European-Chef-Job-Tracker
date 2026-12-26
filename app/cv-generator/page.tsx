import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CvGenerator from "./cv-generator";

export default async function CvGeneratorPage({ searchParams }: { searchParams: Promise<{ job?: string; application?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (error || !userId) redirect("/login");

  const [{ data: profile }, { data: jobs }, { data: applications }, { data: documents }] = await Promise.all([
    supabase.from("profiles").select("full_name,current_location").eq("user_id", userId).maybeSingle(),
    supabase.from("jobs").select("id,employer,job_title,country,city,requirements,fit_notes,job_url,application_url").eq("user_id", userId).eq("job_status", "Open").order("date_found", { ascending: false }).limit(300),
    supabase.from("applications").select("id,job_id,status").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
    supabase.from("documents").select("id,title,document_type").eq("user_id", userId).eq("document_type", "Master CV").limit(10),
  ]);

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/application-centre">Application Centre</Link><Link className="quiet-button" href="/documents">Documents</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / DOCUMENT STUDIO</p>
        <h1>CV & Cover Letter Generator</h1>
        <p className="subheading">Prepare editable, vacancy-specific drafts using confirmed experience and achievements. Review every line before saving or sending.</p>
      </section>
      {!documents?.length && <section className="panel"><h2>Master CV reminder</h2><p>No Master CV is saved in your private library yet. This generator uses the confirmed career facts currently on file; upload your original CV as well so you can compare every detail before applying.</p><Link className="primary-link" href="/documents">Open document library</Link></section>}
      <CvGenerator
        candidateName={profile?.full_name?.trim() || "Sulaiman Khan"}
        currentLocation={profile?.current_location?.trim() || "Jeddah, Saudi Arabia"}
        jobs={jobs ?? []}
        applications={applications ?? []}
        aiConfigured={Boolean(process.env.OPENAI_API_KEY)}
        initialJobId={params.job ?? ""}
        initialApplicationId={params.application ?? ""}
      />
      <footer>Draft generator only · No application is submitted · Files are saved privately to your account</footer>
    </main>
  );
}
