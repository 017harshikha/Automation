# HSC Automation — Jira Integration App

Single application, 4 pages: **Login → Dashboard → Reports → Settings**,
connected to your real Jira account.

```
jira-app-full/
├── backend/     ← proxy server that talks to Jira (run this first)
└── frontend/    ← the React app (all 4 pages, in src/App.jsx)
```

## Why two folders, one app
Jira Cloud blocks direct browser calls (CORS) when using an API token.
The backend is a thin local proxy: your React app calls `localhost:5000`,
which forwards the request to Jira and sends the result back. It's part
of the same application — just split into two processes you run together.

## Run it

**Terminal 1 — backend**
```bash
cd backend
npm install
npm start
```
You should see: `Jira proxy running on http://localhost:5000`

**Terminal 2 — frontend**
```bash
cd frontend
npm install
npm run dev
```
Open the URL it prints (usually `http://localhost:3000`).

## Get a Jira API token
https://id.atlassian.com/manage-profile/security/api-tokens → Create API token

## Sign in with
- Workspace URL: `your-domain.atlassian.net`
- Your Atlassian email
- The API token

## Pages
| Page | What it does |
|---|---|
| Login | Verifies credentials against Jira's `/myself` endpoint |
| Dashboard | Live counts: total / to do / in progress / done, with refresh |
| Reports | Search by name, issue ID or team; status filter; **Fetch** pulls real-time data; refresh dropdown (Manual / 5 / 10 / 15 min auto-refresh) |
| Settings | Shows connected workspace, sign out |

## Notes
- Your API token stays in memory only (React state) — never written to disk or localStorage, and cleared on page refresh/sign out.
- "Team" in search currently maps to Jira **project name**. If your workspace has a custom Team field, share its field ID (e.g. `customfield_10050`) and it can be swapped in.
