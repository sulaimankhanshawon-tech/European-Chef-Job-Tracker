# AI document generator setup

The CV and cover-letter generator uses the OpenAI Responses API from a server-side Next.js route. The API key is never included in browser code.

## Required Vercel environment variable

1. Create an API key in the OpenAI API platform: https://platform.openai.com/api-keys
2. Open the Vercel project for `European-Chef-Job-Tracker`.
3. Go to **Settings → Environment Variables**.
4. Add:
   - Name: `OPENAI_API_KEY`
   - Value: your OpenAI API key
   - Environments: Production (and Preview/Development if you want to test there).
5. Save the variable and redeploy the latest deployment.

Optional model override:

- Name: `OPENAI_MODEL`
- Value: `gpt-6.3-astra`

If `OPENAI_MODEL` is not set, the route uses `gpt-6.3-astra`.

## Security rules

- Never add the key to source code, GitHub, a `NEXT_PUBLIC_*` variable, or a message/chat.
- Do not expose the key to browser code.
- The route requires a signed-in Supabase user and verifies that the selected vacancy belongs to that user.
- The API request sets `store: false` and returns only the generated CV and cover letter.
- The candidate name, location, confirmed career facts and selected vacancy details are sent to the OpenAI API when the user clicks **Generate with AI**. The provider's data-handling terms still apply.
- Generated text must be reviewed against the original CV before use.
- This integration does not submit applications or send documents to employers.

## Document exports

The document editor supports client-side A4 PDF downloads and editable DOCX downloads. Either export can also be saved into the user's private `candidate-documents` Storage bucket and linked to the selected vacancy/application.
