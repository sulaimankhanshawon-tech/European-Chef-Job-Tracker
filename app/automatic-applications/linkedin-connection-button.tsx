"use client";

import { useState } from "react";

type Result = {
  error?: string;
  connection_status?: string;
  terms_action_required?: boolean;
  captcha_or_security_checkpoint?: boolean;
  login_required?: boolean;
  summary?: string;
  note?: string;
};

export default function LinkedInConnectionButton() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function verify() {
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/automatic-applications/linkedin/verify", { method: "POST" });
      setResult(await response.json());
    } catch {
      setResult({ error: "Could not reach the tracker connection service." });
    } finally {
      setBusy(false);
    }
  }

  return <div className="indeed-connection-control">
    <button className="primary-button" type="button" onClick={verify} disabled={busy}>
      {busy ? "Checking LinkedIn session..." : "Verify LinkedIn connection"}
    </button>
    {result && <div className="fit-notes" role="status">
      {result.error ? <><strong>Connection not verified.</strong><p>{result.error}</p></> : <>
        <strong>LinkedIn check: {result.connection_status?.replaceAll("_", " ")}</strong>
        <p>{result.summary}</p>
        {result.terms_action_required && <p><strong>Action required:</strong> Review any LinkedIn terms or consent prompt yourself. The tracker will not accept it for you.</p>}
        {result.captcha_or_security_checkpoint && <p><strong>Security checkpoint:</strong> Complete it yourself in LinkedIn before continuing.</p>}
        {result.login_required && <p><strong>Sign-in required:</strong> Reconnect LinkedIn in TinyFish.</p>}
        <small>{result.note}</small>
      </>}
    </div>}
  </div>;
}
