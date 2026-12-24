"use client";

import { useState } from "react";
import { saveAgencyOutreachMessage } from "./actions";

type Agency = {
  id: string;
  agency_name: string;
  country: string;
  website_url: string;
  careers_url: string | null;
};
type TemplateKind = "initial" | "followup" | "permit";

function subjectFor(kind: TemplateKind) {
  return kind === "initial"
    ? "Experienced Chef Seeking Suitable European Opportunities – International Applicant"
    : kind === "followup"
      ? "Follow-up: Chef Opportunities and International Applicant Eligibility"
      : "Clarification Required: Employer Work-Permit Support and Relocation Costs";
}

function buildTemplate(agency: Agency, kind: TemplateKind) {
  const subject = subjectFor(kind);
  const opening = kind === "initial"
    ? `Dear ${agency.agency_name} Recruitment Team,

I am contacting you to ask whether you currently recruit experienced chefs for suitable positions in ${agency.country} or other European locations you cover.`
    : kind === "followup"
      ? `Dear Recruitment Team,

I am following up on my enquiry about suitable chef opportunities and whether your current clients consider qualified applicants who are based outside the EU.`
      : `Dear Recruitment Team,

Before proceeding with any vacancy, I would appreciate written clarification of the actual employer's arrangements for hiring a non-EU chef and supporting the required work authorisation.`;
  const experience = kind === "permit" ? "" : `
My background:
- 10+ years of professional kitchen experience.
- Current Sous Chef in Jeddah, Saudi Arabia.
- Previous Junior Sous Chef experience in Jeddah and Beirut.
- Lebanese, Mediterranean, Arabic, grill and international cuisine.
- Led a team of 9 kitchen staff, served 400+ guests daily and helped reduce food costs by 12%.
- Experience in kitchen operations, team supervision, food costing, inventory and food hygiene.

I am interested in Chef de Partie, Junior Sous Chef, Appetizer Chef and suitable Sous Chef positions in smaller restaurants. I can share my CV for review.`;
  const questions = kind === "permit" ? `
Could you please confirm the following for the specific vacancy:
1. What is the actual employing company's legal name and work location?
2. Does that employer accept applicants currently living in Saudi Arabia who do not already hold EU/EEA/Swiss work authorisation?
3. Will the employer apply for or support the required work permit / residence authorisation?
4. Who pays the permit application fee, visa fee, travel, relocation and medical costs?
5. Are there any recruitment, placement or other candidate-paid fees? Please identify them clearly.
6. What are the salary, gross/net basis, weekly hours, contract duration, accommodation arrangements and interview process?

I would appreciate written confirmation from the employer or an official vacancy document where possible.`
    : `
Could you please clarify:
1. Do you currently have chef vacancies matching this experience?
2. Are applicants based in Saudi Arabia and requiring a new work permit considered?
3. For any suitable vacancy, will the actual employer support the work permit?
4. Which costs are covered by the employer and which, if any, are paid by the candidate (permit, visa, travel, relocation and medical)?
5. What are the salary, contract, working hours and accommodation arrangements?`;
  const closing = `
Thank you for your time. Please let me know if I may send my CV or complete your candidate registration process.

Kind regards,
Sulaiman Khan
Jeddah, Saudi Arabia
[Your phone number]
[Your email address]`;
  return `To: [Official agency contact email]
Subject: ${subject}

${opening}${experience}

${questions}

${closing}`;
}

export default function OutreachTemplates({ agencies }: { agencies: Agency[] }) {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(agency: Agency, kind: TemplateKind) {
    const key = agency.id + "-" + kind;
    try {
      await navigator.clipboard.writeText(buildTemplate(agency, kind));
      setCopied(key);
      window.setTimeout(() => setCopied(current => current === key ? null : current), 2200);
    } catch {
      setCopied("error");
    }
  }
  const kinds: { key: TemplateKind; label: string }[] = [
    {key:"initial",label:"Initial enquiry"},
    {key:"followup",label:"Follow-up"},
    {key:"permit",label:"Permit & cost questions"}
  ];

  return <div className="jobs-list">
    {agencies.map(agency => <article className="job-card" key={agency.id}>
      <div className="job-card-head">
        <div><p className="job-location">{agency.country} · Verified agency</p><h2>{agency.agency_name}</h2><p className="job-employer">Use the agency's official contact channel; no email address is assumed.</p></div>
        <a href={agency.website_url} target="_blank" rel="noreferrer">Official website</a>
      </div>
      {agency.agency_name === "Clanna Talents" && <p className="review-note">Its published application guidance says applicants must already have the legal right to work in Ireland. Ask whether any alternative employer-sponsored route exists; do not assume it does.</p>}
      {agency.agency_name === "Osborne Hospitality" && <p className="review-note">Its published temporary-chef vacancy required candidates already living in Ireland with a valid work permit. Ask only whether it has different roles with employer permit support.</p>}
      {agency.agency_name === "Gassner Personalberatung Est. / Gassner Personalmanagement Anstalt" && <p className="review-note">Its published hospitality focus includes temporary and event staffing. Ask whether it has longer-term chef roles suitable for an international applicant.</p>}
      {agency.agency_name === "CA Recruitment" && <p className="review-note">Priority enquiry: its hospitality information describes overseas chef recruitment and employer permit processes. Confirm the specific vacancy and all current terms directly.</p>}
      <div className="job-links">{agency.careers_url && <a href={agency.careers_url} target="_blank" rel="noreferrer">Careers / hospitality page</a>}</div>
      <div className="jobs-list">
        {kinds.map(kind => {
          const body = buildTemplate(agency,kind.key);
          return <div className="panel" key={kind.key}>
            <h3>{kind.label}</h3>
            <div className="editor-grid">
              <button type="button" className="quiet-button" onClick={() => copy(agency,kind.key)}>{copied === agency.id+"-"+kind.key ? "Copied" : "Copy message"}</button>
              <form action={saveAgencyOutreachMessage}>
                <input type="hidden" name="agency_id" value={agency.id}/>
                <input type="hidden" name="template_type" value={kind.key}/>
                <input type="hidden" name="subject" value={subjectFor(kind.key)}/>
                <input type="hidden" name="message_body" value={body}/>
                <button className="primary-button">Save as draft</button>
              </form>
            </div>
          </div>;
        })}
      </div>
      {copied === "error" && <p role="alert">Clipboard access was blocked. You can still open the official website and compose the message manually.</p>}
    </article>)}
  </div>;
}
