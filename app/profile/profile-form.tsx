"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveCandidateProfile, type CandidateProfileInput } from "./actions";

const countries = ["Ireland", "Croatia", "Poland", "Slovenia", "Austria", "Switzerland", "Malta", "Romania", "Hungary", "Germany"];
const roles = ["Junior Sous Chef", "Chef de Partie", "Appetizer Chef", "Sous Chef (small restaurant)"];

export default function CandidateProfileForm({ initial }: { initial: CandidateProfileInput }) {
  const router = useRouter();
  const [form, setForm] = useState<CandidateProfileInput>(initial);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function toggle(key: "target_countries" | "target_roles", value: string, checked: boolean) {
    setForm((current) => ({ ...current, [key]: checked ? [...current[key], value] : current[key].filter((item) => item !== value) }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    startTransition(async () => {
      const result = await saveCandidateProfile(form);
      setMessage(result.error ?? result.success ?? "Saved.");
      if (result.success) router.refresh();
    });
  }

  return (
    <form className="job-editor profile-editor" onSubmit={submit}>
      <div className="editor-heading"><div><p className="eyebrow">YOUR DETAILS</p><h2>Candidate information</h2></div></div>
      <div className="editor-grid">
        <label>Full name<input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Enter your full name" /></label>
        <label>Current location *<input required value={form.current_location} onChange={(e) => setForm({ ...form, current_location: e.target.value })} /></label>
      </div>

      <div className="profile-choice-section">
        <h2>Target countries</h2>
        <p>Choose where you want us to look for eligible jobs.</p>
        <div className="profile-check-grid">{countries.map((country) => <label className="profile-check" key={country}><input type="checkbox" checked={form.target_countries.includes(country)} onChange={(e) => toggle("target_countries", country, e.target.checked)} />{country}</label>)}</div>
      </div>

      <div className="profile-choice-section">
        <h2>Target chef roles</h2>
        <p>Only these roles and genuinely equivalent kitchen positions should be considered.</p>
        <div className="profile-check-grid">{roles.map((role) => <label className="profile-check" key={role}><input type="checkbox" checked={form.target_roles.includes(role)} onChange={(e) => toggle("target_roles", role, e.target.checked)} />{role}</label>)}</div>
      </div>

      <div className="profile-choice-section">
        <h2>Work eligibility</h2>
        <label className="profile-check"><input type="checkbox" checked={form.international_candidate} onChange={(e) => setForm({ ...form, international_candidate: e.target.checked })} />I am applying as an international / non-EU candidate.</label>
        <label className="profile-check"><input type="checkbox" checked={form.requires_work_permit_sponsorship} onChange={(e) => setForm({ ...form, requires_work_permit_sponsorship: e.target.checked })} />I require employer work-permit sponsorship or support.</label>
      </div>

      {message && <p className="jobs-feedback" role="status">{message}</p>}
      <div className="editor-footer"><span>Changes are saved to your private candidate profile. No work-permit status or qualification is assumed.</span><button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving..." : "Save profile"}</button></div>
    </form>
  );
}
