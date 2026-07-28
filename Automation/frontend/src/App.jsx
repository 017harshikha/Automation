import React, { useState, useEffect, useCallback, useRef, createContext, useContext } from "react";
import {
  Home, LayoutGrid, FileText, Settings as SettingsIcon, ChevronDown,
  Search, RefreshCw, Filter, LogOut, Eye, EyeOff, CheckCircle2,
  AlertCircle, Loader2, ArrowRight, Circle,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Config — point this at your local backend proxy (see backend/server.js)
// ---------------------------------------------------------------------------
const API_BASE = "http://localhost:5000/api/jira";

// ---------------------------------------------------------------------------
// Session context (in-memory only — cleared on refresh, by design, since
// tokens should never sit in localStorage)
// ---------------------------------------------------------------------------
const SessionContext = createContext(null);
const useSession = () => useContext(SessionContext);

async function jiraFetch(path, session, extra = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      domain: session.domain,
      email: session.email,
      token: session.token,
      ...extra,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// ---------------------------------------------------------------------------
// Shared UI
// ---------------------------------------------------------------------------
function Logo() {
  return <span className="text-[19px] font-bold tracking-tight text-[#3B2FD9]">HSC Automation</span>;
}

function TopNav({ active, onNavigate }) {
  const session = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = [
    { key: "dashboard", label: "Dashboard", icon: LayoutGrid },
    { key: "reports", label: "Reports", icon: FileText },
    { key: "settings", label: "Settings", icon: SettingsIcon },
  ];
  return (
    <header className="border-b border-gray-100 bg-white sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between">
        <Logo />
        <nav className="hidden md:flex items-center gap-7">
          {items.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => onNavigate(key)}
              className={`flex items-center gap-1.5 text-sm font-medium transition-colors ${
                active === key ? "text-[#3B2FD9]" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 rounded-full pl-1 pr-2 py-1 hover:bg-gray-50"
          >
            <div className="w-7 h-7 rounded-full bg-[#3B2FD9] text-white text-xs font-semibold flex items-center justify-center">
              {session?.email?.[0]?.toUpperCase() || "U"}
            </div>
            <span className="text-sm font-medium text-gray-700 max-w-[140px] truncate">
              {session?.email || "User"}
            </span>
            <ChevronDown size={14} className="text-gray-400" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-44 bg-white border border-gray-100 rounded-xl shadow-lg py-1">
              <button
                onClick={() => onNavigate("settings")}
                className="w-full text-left px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                Settings
              </button>
              <button
                onClick={() => onNavigate("logout")}
                className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50 flex items-center gap-2"
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function StatusPill({ status }) {
  const map = {
    "To Do": "bg-gray-100 text-gray-600",
    "In Progress": "bg-[#FCEEDD] text-[#B9711A]",
    Done: "bg-[#E4F7EE] text-[#1FA971]",
  };
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${map[status] || "bg-gray-100 text-gray-600"}`}>
      {status || "Unknown"}
    </span>
  );
}

// ---------------------------------------------------------------------------
// PAGE 1 — Login
// ---------------------------------------------------------------------------
function LoginPage({ onSignedIn }) {
  const [domain, setDomain] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!domain.trim() || !email.trim() || !token.trim()) {
      setError("Please fill in your workspace URL, email and API token.");
      return;
    }
    setLoading(true);
    try {
      const cleanDomain = domain.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
      const session = { domain: cleanDomain, email: email.trim(), token: token.trim() };
      // Validate credentials against Jira's /myself endpoint via the proxy
      await jiraFetch("/myself", session);
      onSignedIn(session);
    } catch (err) {
      setError(
        err.message?.includes("fetch")
          ? "Could not reach the backend proxy at localhost:5000. Is it running?"
          : err.message || "Sign in failed. Check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FAFAFC] flex items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white border border-gray-100 rounded-2xl shadow-sm p-8">
        <div className="mb-6"><Logo /></div>
        <h1 className="text-2xl font-semibold text-gray-900">Sign in to Jira Workspace</h1>
        <p className="text-sm text-gray-500 mt-1.5">Enter your Atlassian account details to access reports.</p>

        {error && (
          <div className="mt-4 flex items-start gap-2 bg-red-50 text-red-600 text-sm px-3 py-2.5 rounded-lg">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1.5">Jira Workspace URL</label>
            <input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="your-domain.atlassian.net"
              className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#3B2FD9]/20 focus:border-[#3B2FD9]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1.5">Atlassian Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#3B2FD9]/20 focus:border-[#3B2FD9]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-800 mb-1.5">API Token</label>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your Jira API token"
                className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 pr-10 text-sm outline-none focus:ring-2 focus:ring-[#3B2FD9]/20 focus:border-[#3B2FD9]"
              />
              <button
                type="button"
                onClick={() => setShowToken((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showToken ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              Generate one at id.atlassian.com → Security → API tokens.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#3B2FD9] hover:bg-[#3226BE] disabled:opacity-60 text-white text-sm font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
            {loading ? "Verifying..." : "Sign In"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PAGE 2 — Dashboard
// ---------------------------------------------------------------------------
function DashboardPage({ onNavigate }) {
  const session = useSession();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await jiraFetch("/stats", session);
      setStats(data);
    } catch (err) {
      setError(err.message || "Could not load dashboard stats.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  const cards = [
    { label: "Total Issues", value: stats?.total, tint: "bg-[#EEECFD]", color: "text-[#3B2FD9]" },
    { label: "In Progress", value: stats?.inProgress, tint: "bg-[#FCEEDD]", color: "text-[#B9711A]" },
    { label: "Done", value: stats?.done, tint: "bg-[#E4F7EE]", color: "text-[#1FA971]" },
    { label: "To Do", value: stats?.todo, tint: "bg-gray-100", color: "text-gray-600" },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFC]">
      <TopNav active="dashboard" onNavigate={onNavigate} />
      <main className="max-w-6xl mx-auto px-8 py-10">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-serif font-semibold text-gray-900">Dashboard</h1>
          <button
            onClick={load}
            className="flex items-center gap-2 text-sm font-medium text-[#3B2FD9] border border-[#3B2FD9]/20 bg-[#EEECFD] hover:bg-[#E0DCFB] px-3.5 py-2 rounded-lg transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2 bg-red-50 text-red-600 text-sm px-4 py-3 rounded-lg">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-5 mb-8">
          {cards.map((c) => (
            <div key={c.label} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
              <div className={`w-9 h-9 rounded-lg ${c.tint} flex items-center justify-center mb-3`}>
                <Circle size={14} className={c.color} fill="currentColor" />
              </div>
              <p className="text-2xl font-semibold text-gray-900">
                {loading ? "—" : c.value ?? 0}
              </p>
              <p className="text-sm text-gray-500 mt-0.5">{c.label}</p>
            </div>
          ))}
        </div>

        <button
          onClick={() => onNavigate("reports")}
          className="inline-flex items-center gap-2 bg-[#3B2FD9] hover:bg-[#3226BE] text-white text-sm font-semibold px-5 py-3 rounded-lg transition-colors"
        >
          View Reports <ArrowRight size={16} />
        </button>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PAGE 3 — Reports
// ---------------------------------------------------------------------------
const REFRESH_OPTIONS = [
  { label: "Manual", value: 0 },
  { label: "Every 5 min", value: 5 },
  { label: "Every 10 min", value: 10 },
  { label: "Every 15 min", value: 15 },
];

function ReportsPage({ onNavigate }) {
  const session = useSession();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [refreshMins, setRefreshMins] = useState(0);
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastFetched, setLastFetched] = useState(null);
  const intervalRef = useRef(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await jiraFetch("/search", session, {
        query: query.trim(),
        status: statusFilter,
      });
      setIssues(data.issues || []);
      setLastFetched(new Date());
    } catch (err) {
      setError(err.message || "Failed to fetch reports.");
    } finally {
      setLoading(false);
    }
  }, [session, query, statusFilter]);

  // Auto-refresh interval
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (refreshMins > 0) {
      intervalRef.current = setInterval(fetchReports, refreshMins * 60 * 1000);
    }
    return () => intervalRef.current && clearInterval(intervalRef.current);
  }, [refreshMins, fetchReports]);

  const filtered = issues.filter((i) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return (
      i.summary?.toLowerCase().includes(term) ||
      i.key?.toLowerCase().includes(term) ||
      i.team?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="min-h-screen bg-[#FAFAFC]">
      <TopNav active="reports" onNavigate={onNavigate} />
      <main className="max-w-6xl mx-auto px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="text-2xl font-serif font-semibold text-gray-900">Reports</h1>

          <div className="flex items-center gap-2">
            {/* Refresh + interval dropdown */}
            <div className="relative">
              <button
                onClick={() => setRefreshOpen((o) => !o)}
                className="flex items-center gap-2 text-sm font-medium text-gray-700 border border-gray-200 bg-white hover:bg-gray-50 px-3.5 py-2 rounded-lg"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                {REFRESH_OPTIONS.find((o) => o.value === refreshMins)?.label}
                <ChevronDown size={14} className="text-gray-400" />
              </button>
              {refreshOpen && (
                <div className="absolute right-0 mt-2 w-40 bg-white border border-gray-100 rounded-xl shadow-lg py-1 z-10">
                  {REFRESH_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setRefreshMins(opt.value); setRefreshOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${
                        refreshMins === opt.value ? "text-[#3B2FD9] font-medium" : "text-gray-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Fetch button — explicit real-time pull */}
            <button
              onClick={fetchReports}
              disabled={loading}
              className="flex items-center gap-2 bg-[#3B2FD9] hover:bg-[#3226BE] disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {loading ? "Fetching..." : "Fetch"}
            </button>
          </div>
        </div>

        {/* Search + filter */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, ID or team..."
              className="w-full pl-9 pr-3.5 py-2.5 text-sm rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-[#3B2FD9]/20 focus:border-[#3B2FD9]"
            />
          </div>
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none pl-9 pr-8 py-2.5 text-sm rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-[#3B2FD9]/20 focus:border-[#3B2FD9] bg-white"
            >
              <option>All</option>
              <option>To Do</option>
              <option>In Progress</option>
              <option>Done</option>
            </select>
            <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {lastFetched && (
          <p className="text-xs text-gray-400 mb-3">
            Last fetched {lastFetched.toLocaleTimeString()}
          </p>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 bg-red-50 text-red-600 text-sm px-4 py-3 rounded-lg">
            <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Table */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="text-left px-5 py-3 font-medium">ID</th>
                <th className="text-left px-5 py-3 font-medium">Name</th>
                <th className="text-left px-5 py-3 font-medium">Team</th>
                <th className="text-left px-5 py-3 font-medium">Assignee</th>
                <th className="text-left px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-gray-400">
                    No reports yet — click "Fetch" to pull data from Jira.
                  </td>
                </tr>
              )}
              {filtered.map((i) => (
                <tr key={i.key} className="border-t border-gray-50 hover:bg-gray-50/60">
                  <td className="px-5 py-3 font-medium text-[#3B2FD9]">{i.key}</td>
                  <td className="px-5 py-3 text-gray-800">{i.summary}</td>
                  <td className="px-5 py-3 text-gray-500">{i.team || "—"}</td>
                  <td className="px-5 py-3 text-gray-500">{i.assignee || "Unassigned"}</td>
                  <td className="px-5 py-3"><StatusPill status={i.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PAGE 4 — Settings
// ---------------------------------------------------------------------------
function SettingsPage({ onNavigate, onSignOut }) {
  const session = useSession();
  const [saved, setSaved] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAFAFC]">
      <TopNav active="settings" onNavigate={onNavigate} />
      <main className="max-w-2xl mx-auto px-8 py-10">
        <h1 className="text-2xl font-serif font-semibold text-gray-900 mb-6">Settings</h1>

        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm mb-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-4">Connected Workspace</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Workspace URL</span>
              <span className="text-gray-800 font-medium">{session?.domain}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Account Email</span>
              <span className="text-gray-800 font-medium">{session?.email}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-500">API Token</span>
              <span className="text-gray-800 font-medium">•••••••• (hidden)</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#1FA971] pt-1">
              <CheckCircle2 size={14} /> Connected
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm mb-5">
          <h2 className="text-sm font-semibold text-gray-800 mb-1">Danger Zone</h2>
          <p className="text-sm text-gray-500 mb-4">Disconnect your Jira account from this session.</p>
          <button
            onClick={onSignOut}
            className="flex items-center gap-2 text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 px-4 py-2.5 rounded-lg transition-colors"
          >
            <LogOut size={14} /> Disconnect & Sign Out
          </button>
        </div>

        {saved && (
          <div className="flex items-center gap-2 text-sm text-[#1FA971]">
            <CheckCircle2 size={14} /> Preferences saved.
          </div>
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------
export default function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState("login");

  const handleNavigate = (key) => {
    if (key === "logout") {
      setSession(null);
      setPage("login");
      return;
    }
    setPage(key);
  };

  return (
    <SessionContext.Provider value={session}>
      <div className="w-full min-h-screen font-sans">
        <style>{`
          .font-serif { font-family: Georgia, 'Times New Roman', serif; }
          .font-sans { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; }
        `}</style>

        {!session || page === "login" ? (
          <LoginPage
            onSignedIn={(s) => { setSession(s); setPage("dashboard"); }}
          />
        ) : page === "dashboard" ? (
          <DashboardPage onNavigate={handleNavigate} />
        ) : page === "reports" ? (
          <ReportsPage onNavigate={handleNavigate} />
        ) : (
          <SettingsPage onNavigate={handleNavigate} onSignOut={() => { setSession(null); setPage("login"); }} />
        )}
      </div>
    </SessionContext.Provider>
  );
}
