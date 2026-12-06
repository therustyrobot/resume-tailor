# Resume Tailor

Send in a job listing, get your resume tailored to it by Claude, get a push notification, then edit and export the PDF.

```
job URL or text ──► /api/webhook or the paste box
                     │
                     ▼
        fetch listing ─► Claude (claude-opus-5-5) tailors resume.yaml
                     │
                     ▼
        saved in Redis ─► ntfy push with a link to the editor
                     │
                     ▼
   editor: YAML text + live preview (designed / ATS), Save, "Ask Claude", Undo
                     │
                     ▼
              PDF export (headless Chromium, same HTML/CSS)
```

## Files

| Path | What |
|---|---|
| `resume/resume.yaml` | Base resume (default; edits made in the app are stored in Redis and take over) |
| `resume/rules.md` | Standing tailoring rules sent to Claude (also editable under Settings) |
| `resume/templates.html`, `ats.html`, `style.css` | The designed and ATS layouts (Nunjucks, same as the Jinja originals) |
| `lib/claude.ts` | Tailor / revise / listing-fetch calls |
| `lib/pipeline.ts` | Intake → tailor → save → notify |
| `app/jobs/[id]/Editor.tsx` | The editor (`/jobs/base` edits the base resume) |

## Deploy on Vercel

1. Import this repo in Vercel.
2. Storage tab → add **Upstash Redis** (free) and connect it to the project. It sets `KV_REST_API_URL` / `KV_REST_API_TOKEN`.
3. Environment variables (see `.env.example`): `ANTHROPIC_API_KEY`, `APP_PASSWORD`, `WEBHOOK_SECRET`, `NTFY_TOPIC`.
4. Install the ntfy app on your phone and subscribe to the same topic name. Pick a long random topic, since anyone who knows it can read it.

## Sending jobs in

```
curl -X POST https://<app>/api/webhook \
  -H "Authorization: Bearer $WEBHOOK_SECRET" \
  -d "https://example.com/jobs/123"
```

JSON `{"url": ...}` or `{"text": ...}` also works. On iPhone, a Share Sheet Shortcut with "Get contents of URL" (POST, that header, the shared URL as body) sends a job from any browser.

## Local dev

```
npm install
cp .env.example .env.local   # ANTHROPIC_API_KEY at least
npm run dev
```

Without Redis it uses an in-memory store; without `APP_PASSWORD` there is no login. PDF export uses local Chrome (`CHROME_PATH`, default `/usr/bin/google-chrome`).
