// Minimal proxy server for the HSC Automation React app.
// Why this exists: Jira Cloud's REST API does not allow direct browser
// (CORS) calls with Basic Auth. This tiny server sits between your React
// app and Jira, forwards requests with your API token, and returns clean
// JSON. Nothing here is stored — the token comes in on each request and
// is used only for that one call.

const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");

const app = express();
app.use(cors());
app.use(express.json());

function authHeader(email, token) {
  const encoded = Buffer.from(`${email}:${token}`).toString("base64");
  return `Basic ${encoded}`;
}

function jiraUrl(domain, path) {
  const clean = domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `https://${clean}${path}`;
}

// Verify credentials
app.post("/api/jira/myself", async (req, res) => {
  const { domain, email, token } = req.body;
  if (!domain || !email || !token) {
    return res.status(400).json({ error: "domain, email and token are required." });
  }
  try {
    const r = await fetch(jiraUrl(domain, "/rest/api/3/myself"), {
      headers: { Authorization: authHeader(email, token), Accept: "application/json" },
    });
    if (!r.ok) {
      const text = await r.text();
      return res.status(r.status).json({ error: `Jira rejected the credentials (${r.status}). ${text.slice(0, 200)}` });
    }
    const data = await r.json();
    res.json({ ok: true, displayName: data.displayName });
  } catch (err) {
    res.status(500).json({ error: "Could not reach Jira. Check the workspace URL." });
  }
});

// Dashboard stat counts
app.post("/api/jira/stats", async (req, res) => {
  const { domain, email, token } = req.body;
  try {
    const countFor = async (jql) => {
      const r = await fetch(
        jiraUrl(domain, `/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=0`),
        { headers: { Authorization: authHeader(email, token), Accept: "application/json" } }
      );
      if (!r.ok) throw new Error(`Jira error ${r.status}`);
      const data = await r.json();
      return data.total || 0;
    };

    const [total, todo, inProgress, done] = await Promise.all([
      countFor("order by created DESC"),
      countFor('statusCategory = "To Do"'),
      countFor('statusCategory = "In Progress"'),
      countFor('statusCategory = "Done"'),
    ]);

    res.json({ total, todo, inProgress, done });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to load stats." });
  }
});

// Reports search — supports free-text (name/id/team) + status filter
app.post("/api/jira/search", async (req, res) => {
  const { domain, email, token, query, status } = req.body;
  try {
    const clauses = [];
    if (query && query.trim()) {
      const q = query.trim().replace(/"/g, '\\"');
      clauses.push(`(summary ~ "${q}*" OR key = "${q.toUpperCase()}" OR project = "${q}")`);
    }
    if (status && status !== "All") {
      clauses.push(`status = "${status}"`);
    }
    const jql = clauses.length ? clauses.join(" AND ") + " order by updated DESC" : "order by updated DESC";

    const r = await fetch(
      jiraUrl(domain, `/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=50&fields=summary,status,assignee,project`),
      { headers: { Authorization: authHeader(email, token), Accept: "application/json" } }
    );
    if (!r.ok) {
      const text = await r.text();
      return res.status(r.status).json({ error: `Jira search failed (${r.status}). ${text.slice(0, 200)}` });
    }
    const data = await r.json();
    const issues = (data.issues || []).map((i) => ({
      key: i.key,
      summary: i.fields.summary,
      status: i.fields.status?.name,
      assignee: i.fields.assignee?.displayName,
      team: i.fields.project?.name,
    }));
    res.json({ issues });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch reports." });
  }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Jira proxy running on http://localhost:${PORT}`));
