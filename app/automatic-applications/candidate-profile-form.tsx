import { saveCandidateApplicationProfile } from "./actions";

type CandidateProfile = {
  full_name: string;
  email: string;
  phone: string | null;
  nationality: string | null;
  current_country: string;
  whatsapp_number: string | null;
  salary_expectation: string | null;
  availability: string | null;
};

export default function CandidateApplicationProfileForm({
  profile, accountEmail, saved
}: {
  profile: CandidateProfile | null;
  accountEmail: string;
  saved: boolean;
}) {
  return (
    <section className="panel">
      <div>
        <p className="eyebrow">ONE-TIME CANDIDATE DETAILS</p>
        <h2>Application profile</h2>
        <p>Save accurate details once so the agent can reuse them on employer forms. Unknown fields stay blank; the system will never guess nationality, phone number, salary or availability.</p>
      </div>
      {saved && <p className="success-note" role="status">Candidate application details saved.</p>}
      <form action={saveCandidateApplicationProfile} className="form-grid">
        <label>Full name *<input name="full_name" required maxLength={160} defaultValue={profile?.full_name || "Sulaiman Khan"} /></label>
        <label>Email *<input name="email" type="email" required maxLength={254} defaultValue={profile?.email || accountEmail} /></label>
        <label>Phone number<input name="phone" type="tel" maxLength={40} defaultValue={profile?.phone || ""} placeholder="Include country code" /></label>
        <label>Nationality<input name="nationality" maxLength={100} defaultValue={profile?.nationality || ""} placeholder="Enter exactly as on your passport" /></label>
        <label>Current country *<input name="current_country" required maxLength={100} defaultValue={profile?.current_country || "Saudi Arabia"} /></label>
        <label>WhatsApp number<input name="whatsapp_number" type="tel" maxLength={40} defaultValue={profile?.whatsapp_number || ""} placeholder="Include country code" /></label>
        <label>Salary expectation (optional)<input name="salary_expectation" maxLength={100} defaultValue={profile?.salary_expectation || ""} placeholder="Leave blank if flexible" /></label>
        <label>Availability / notice period (optional)<input name="availability" maxLength={100} defaultValue={profile?.availability || ""} placeholder="Enter your actual notice period" /></label>
        <div className="full-width">
          <p className="fit-notes">Work-permit requirement is set from your saved job-search criteria: you need employer work-permit sponsorship. Legal declarations on individual employer forms will still require your own review.</p>
          <button className="primary-button" type="submit">Save candidate details</button>
        </div>
      </form>
    </section>
  );
}
