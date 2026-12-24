# Indeed browser integration

The application uses TinyAgent's authenticated browser profile to perform a read-only Indeed connection check. The API key is server-only and must never be prefixed with NEXT_PUBLIC_ or committed to Git.

## Vercel environment variables

Add these under the Vercel project Settings → Environment Variables, then redeploy:

- `TINYFISH_API_KEY`: create a key from https://agent.tinyfish.ai/api-keys
- `TINYFISH_INDEED_PROFILE_ID`: the existing Indeed browser profile identifier supplied by the account owner

The current profile identifier for the connected Indeed session is:

```text
prof_476d413ee502495e
```

Use the same TinyFish account that owns this saved browser profile. Never paste the API key into chat, source code, or a client-side variable.

## What the connection check does

The authenticated endpoint `POST /api/automatic-applications/indeed/verify` opens Indeed My Jobs using the saved profile, checks signed-in state and blocking notices, and saves non-sensitive connection metadata to the signed-in user's `application_portal_connections` row.

It is strictly read-only. It does not accept terms, change profile data, save jobs, fill forms, or submit applications.

If Indeed shows updated Terms of Service or an arbitration agreement, the user must review and accept it personally if they agree. CAPTCHA, identity verification, and login challenges also remain user actions.

## Current boundary

This integration verifies that the website can reach the saved browser session. It is not yet the application-form filling or submission worker. Do not mark a vacancy as submitted without an actual Indeed confirmation and reference.
