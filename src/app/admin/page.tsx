"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { Check, Spinner } from "@/components/Icons";

type Status = { connected: boolean; status: string; account?: string; lastOkAt?: string | null };
type Health = { scheduler?: { alive: boolean; seconds_ago: number | null } } | null;

export default function Admin() {
  const sbRef = useRef<SupabaseClient | null>(null);
  const getSb = () => (sbRef.current ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!));
  const [email, setEmail] = useState("");
  const [me, setMe] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [health, setHealth] = useState<Health>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad" | "warn"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [thread, setThread] = useState("");
  const [out, setOut] = useState("");
  const [tickOut, setTickOut] = useState("");

  async function load() {
    const r = await fetch("/api/gmail/status");
    if (r.ok) setStatus(await r.json()); else setMsg({ tone: "warn", text: r.status === 401 ? "You are signed in, but this email is not on the admin list." : "Could not load the Gmail status." });
    try { setHealth(await (await fetch("/api/health")).json()); } catch { /* ignore */ }
  }

  useEffect(() => {
    const apply = (token: string | null, who: string | null) => {
      setMe(who);
      document.cookie = token ? `gl-admin-token=${encodeURIComponent(token)}; Path=/; Max-Age=3600; SameSite=Lax; Secure` : "gl-admin-token=; Path=/; Max-Age=0";
      if (token) void load();
    };
    const sb = getSb();
    sb.auth.getSession().then(({ data }) => apply(data.session?.access_token ?? null, data.session?.user.email ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => apply(s?.access_token ?? null, s?.user.email ?? null));
    const q = new URLSearchParams(location.search);
    if (q.get("connected")) setMsg({ tone: "ok", text: "Gmail connected." });
    if (q.get("oauth_error")) setMsg({ tone: "bad", text: `Gmail connection failed (${q.get("oauth_error")}). Try again.` });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn() {
    setBusy("signin");
    const { error } = await getSb().auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/admin` } });
    setMsg(error ? { tone: "bad", text: "Could not send the sign-in link." } : { tone: "ok", text: "Check your inbox for the sign-in link." });
    setBusy(null);
  }
  async function testSend() {
    setBusy("test");
    const r = await fetch("/api/gmail/test-send", { method: "POST" });
    setMsg(r.ok ? { tone: "ok", text: "Test email sent to your own address." } : { tone: "bad", text: "Test send failed." });
    setBusy(null); void load();
  }
  async function runTick() {
    setBusy("tick");
    const j = await (await fetch("/api/tick", { method: "POST" })).json().catch(() => ({}));
    setTickOut(`${new Date().toLocaleTimeString()}  ${JSON.stringify(j)}`);
    setBusy(null);
  }
  async function sendInvite() {
    const j = await (await fetch("/api/gmail/roundtrip", { method: "POST", body: JSON.stringify({ to }) })).json();
    if (j.threadId) setThread(j.threadId);
    setOut(JSON.stringify(j, null, 2));
  }
  async function readThread() { setOut(JSON.stringify(await (await fetch(`/api/gmail/roundtrip?thread=${encodeURIComponent(thread)}`)).json(), null, 2)); }

  const alive = health?.scheduler?.alive;
  return (
    <main className="wrap" style={{ maxWidth: 760 }}>
      <p className="eyebrow">Admin</p>
      <h1>Settings</h1>
      <p className="lead">Connect the sending mailbox and check that the scheduler is running.</p>

      {msg && <div className={`alert ${msg.tone === "bad" ? "bad" : msg.tone}`} role="status" style={{ marginBottom: 16 }}>{msg.text}</div>}

      {!me ? (
        <section className="card stack" aria-labelledby="si">
          <h2 id="si">Sign in</h2>
          <p className="muted small" style={{ margin: 0 }}>Only listed admin emails can sign in. We&apos;ll email you a one-time link.</p>
          <div className="row">
            <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Admin email" style={{ flex: 1, minWidth: 220 }} />
            <button className="btn primary" onClick={signIn} disabled={!email || busy === "signin"}>{busy === "signin" ? <Spinner /> : null} Email me a sign-in link</button>
          </div>
        </section>
      ) : (
        <div className="stack">
          <section className="card" aria-labelledby="gm">
            <div className="card-h"><h2 id="gm">Sending mailbox (Gmail)</h2><span className={`badge ${status?.connected ? "ok" : "warn"}`}>{status ? (status.connected ? "Connected" : "Not connected") : "Checking…"}</span></div>
            <p className="muted small" style={{ marginTop: 0 }}>Signed in as {me}.{status?.connected ? ` Invitations and summaries are sent from ${status.account}.` : " Connect the mailbox that will send invitations and read replies."}</p>
            <div className="row">
              <a className="btn primary" href="/api/oauth/google/start">{status?.connected ? "Reconnect Gmail" : "Connect Gmail"}</a>
              {status?.connected && <button className="btn" onClick={testSend} disabled={busy === "test"}>{busy === "test" ? <Spinner /> : <Check size={16} />} Send a test email to me</button>}
            </div>
          </section>

          <section className="card" aria-labelledby="sc">
            <div className="card-h"><h2 id="sc">Scheduler</h2><span className={`badge ${alive ? "ok live" : "bad"}`}>{health ? (alive ? "Running" : "Not running") : "Checking…"}</span></div>
            <p className="muted small" style={{ marginTop: 0 }}>{health?.scheduler?.seconds_ago != null ? `Last run ${health.scheduler.seconds_ago}s ago. ` : ""}It runs every minute: sends invitations, reads replies, sends reminders and the summary.</p>
            <button className="btn sm" onClick={runTick} disabled={busy === "tick"}>{busy === "tick" ? <Spinner /> : null} Run once now</button>
            {tickOut && <pre className="summary" style={{ marginTop: 10, whiteSpace: "pre-wrap" }}>{tickOut}</pre>}
          </section>

          <section className="card">
            <details className="dev">
              <summary>Developer tools</summary>
              <div className="stack" style={{ marginTop: 14 }}>
                <p className="muted small" style={{ margin: 0 }}>Round-trip test: sends a sample invitation to a mailbox listed in TEST_CREATOR_EMAILS, then reads the thread back.</p>
                <div className="row"><input type="email" placeholder="test mailbox" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Test mailbox" /><button className="btn sm" onClick={sendInvite} disabled={!to}>Send sample invitation</button></div>
                <div className="row"><input type="text" placeholder="thread id" value={thread} onChange={(e) => setThread(e.target.value)} aria-label="Thread id" /><button className="btn sm" onClick={readThread} disabled={!thread}>Read thread</button></div>
                {out && <pre className="summary" style={{ whiteSpace: "pre-wrap" }}>{out}</pre>}
              </div>
            </details>
          </section>
        </div>
      )}
    </main>
  );
}
