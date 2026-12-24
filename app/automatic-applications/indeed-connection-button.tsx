"use client";

import { useState } from "react";

type Result = {
  ok?: boolean;
  error?: string;
  code?: string;
  connection_status?: string;
  signed_in?: boolean;
  terms_action_required?: boolean;
  captcha_or_security_checkpoint?: boolean;
  login_required?: boolean;
  page_title?: string;
  summary?: string;
  note?: string;
};

export default function IndeedConnectionButton() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function verify() {
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/automatic-applications/indeed/verify", { method: "POST" });
      const body = await response.json();
      setResult(body);
    } catch {
      setResult({ error: "Could not reach the tracker connection service." });
    } finally {
      setBusy(false);
    }
  }

  return <div className="indeed-connection-control">
    <button className="primary-button" type="button" onClick={verify} disabled={busy}>
      {busy ? "Checking Indeed session..." : "Verify Indeed connection"}
    </button>
    {result && <div className="fit-notes" role="status">
      {result.error ? <><strong>Connection not verified.</strong><p>{result.error}</p></> : <>
        <strong>Indeed check: {result.connection_status?.replaceAll("_", " ")}</strong>
        <p>{result.summary}</p>
        {result.terms_action_required && <p><strong>Action required:</strong> Review and accept Indeed's updated terms yourself if you agree. The tracker will not accept them for you.</p>}
        {result.captcha_or_security_checkpoint && <p><strong>Security checkpoint:</strong> Complete it yourself in Indeed before continuing.</p>}
        {result.login_required && <p><strong>Sign-in required:</strong> Reconnect your Indeed account.</p>}
        <small>{result.note}</small>
      </>}
    </div>}
  </div>;
}
