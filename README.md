# Cadence.ai Outreach Agent

B2B outreach generation tool for the Rushi's Tech sales and marketing team.
Generates complete outreach packages (4 emails, LinkedIn touches, call script, reply templates)
from LinkedIn prospect data using Claude AI.

## Setup (5 minutes)

### 1. Copy the environment file

```
cp .env.local.example .env.local
```

On Windows (PowerShell), use:
```
Copy-Item .env.local.example .env.local
```

### 2. Add your Anthropic API key

Open `.env.local` in VS Code or Notepad and replace `sk-ant-...` with your real key:

```
ANTHROPIC_API_KEY=sk-ant-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

> The API key is provided by your team. You will receive it separately.
> The key is only stored in `.env.local` on your machine — never in the browser.

### 3. Confirm the system prompt exists

The file `prompts/system-prompt.md` must be present. It contains the AI reasoning logic.
Do **not** delete or rename it. The app reads it at startup.

### 4. Install dependencies

```
npm install
```

### 5. Start the development server

```
npm run dev
```

### 6. Open the app

Visit [http://localhost:3000](http://localhost:3000)

### 7. Test the connection

Go to **Settings** and click **Test Connection**. You should see:
> ✓ Connected (model: claude-opus-4-7, ...)

If you see an error, check that:
- `.env.local` exists and contains your key
- You restarted the server after editing `.env.local` (stop with Ctrl+C, then run `npm run dev` again)
- The key starts with `sk-ant-`

---

## Usage

1. Go to **Manual Entry**
2. Fill in the prospect's Name, Job Designation, and Company (required)
3. Add as much detail as available: About section, recent posts, tenure
4. Click **Generate Outreach Package** (~10–20 seconds on first call)
5. Review the results tabs: Emails, LinkedIn, Voice/Call, Reply Handling
6. Click **Download Excel** to export to your sequencer (Outreach.io, Salesloft, HubSpot)

---

## Cost estimate

| Action | Approx. cost |
|---|---|
| Single prospect (first call) | ~$0.08–0.15 |
| Single prospect (cached repeat) | ~$0.01–0.03 |
| Batch of 10 | ~$0.50–1.00 |

Costs are logged to `logs/usage.jsonl` after each call.

---

## File structure

```
cadence-outreach-agent/
├── prompts/
│   └── system-prompt.md       ← AI reasoning logic (do not delete)
├── src/
│   ├── app/
│   │   ├── manual/            ← Manual Entry page
│   │   ├── settings/          ← Settings page
│   │   ├── results/[id]/      ← Results page
│   │   └── api/               ← Server API routes
│   ├── components/            ← UI components
│   ├── lib/                   ← Business logic
│   ├── store/                 ← Global state
│   └── types/                 ← TypeScript types
├── logs/
│   └── usage.jsonl            ← Cost tracking log (auto-created on first generation)
├── .env.local                 ← Your API key (NOT committed to git)
└── .env.local.example         ← Template — copy this to .env.local
```

---

## Editing the AI prompt

To change how the AI generates outreach, edit `prompts/system-prompt.md` directly.
No code changes needed — the server reads it fresh on every restart.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Not configured — see README" on Settings | Add `ANTHROPIC_API_KEY` to `.env.local` and restart the server |
| "Invalid API key" on Test Connection | Key is wrong or expired — get a new one from your team |
| Generation takes >30s | Normal on first call. Repeat calls are faster after cache warms |
| Excel opens with empty cells | Some fields are optional and blank for skip/nurture delivery modes |
| "Schema validation failed" in console | Model output was malformed — retry; if persistent, file an issue |
