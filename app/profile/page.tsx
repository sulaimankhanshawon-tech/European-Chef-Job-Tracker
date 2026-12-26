import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CandidateProfileForm from "./profile-form";

const defaultCountries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Liechtenstein", "Malta", "Romania", "Hungary", "Germany"];
const defaultRoles = ["Junior Sous Chef", "Chef de Partie", "Appetizer Chef", "Sous Chef (small restaurant)"];

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.getClaims();
  if (error || !auth?.claims?.sub) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, current_location, target_countries, target_roles, international_candidate, requires_work_permit_sponsorship")
    .eq("user_id", auth.claims.sub)
    .maybeSingle();

  const initial = {
    full_name: profile?.full_name ?? "",
    current_location: profile?.current_location ?? "Jeddah, Saudi Arabia",
    target_countries: profile?.target_countries ?? defaultCountries,
    target_roles: profile?.target_roles ?? defaultRoles,
    international_candidate: profile?.international_candidate ?? true,
    requires_work_permit_sponsorship: profile?.requires_work_permit_sponsorship ?? true,
  };

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand brand-link" href="/"><span className="brand-mark">EC</span><span>European Chef Tracker</span></Link>
        <div className="top-actions"><Link className="quiet-button" href="/jobs">Jobs</Link><Link className="quiet-button" href="/applications">Applications</Link><Link className="quiet-button" href="/documents">Documents</Link><Link className="quiet-button" href="/interviews">Interviews</Link><Link className="quiet-button" href="/">Dashboard</Link></div>
      </header>
      <section className="page-heading">
        <p className="eyebrow">CAREER WORKSPACE / CANDIDATE PROFILE</p>
        <h1>Candidate profile & preferences</h1>
        <p className="subheading">Keep your location, target chef roles, countries and work-permit requirements up to date. These preferences guide future vacancy screening.</p>
      </section>
      {profileError ? <section className="panel error-panel"><div><h2>Could not load your profile</h2><p>{profileError.message}</p></div></section> : <CandidateProfileForm initial={initial} />}
      <footer>Private to your account · Preferences can be changed at any time</footer>
    </main>
  );
}
