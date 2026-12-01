"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";

type Status = { connected: boolean; status: string; account?: string; lastOkAt?: string | null };

export default function Admin() {
  // Created lazily in the browser so the build does not need env vars.
  const sbRef = useRef<SupabaseClient | null>(null);
  const getSb = () => (sbRef.current ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!));
  const [email, setEmail] = useState("");
  const [me, setMe] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [msg, setMsg] = useState("");
  const [to, setTo] = useState("");
  const [thread, setThread] = useState("");
  const [out, setOut] = useState("");
  const [auto, setAuto] = useState(false);
  const [tickOut, setTickOut] = useState("");

  async function load() {
    const r = await fetch("/api/gmail/status");
    if (r.ok) setStatus(await r.json()); else setMsg(r.status === 401 ? "Signed in, but this email is not on the admin list." : "Could not load status.");
  }

  useEffect(() => {
    const apply = (token: string | null, who: string | null) => {
      setMe(who);
      document.cookie = token
        ? `gl-admin-token=${encodeURIComponent(token)}; Path=/; Max-Age=3600; SameSite=Lax; Secure`
        : "gl-admin-token=; Path=/; Max-Age=0";
      if (token) void load();
    };
    const sb = getSb();
    sb.auth.getSession().then(({ data }) => apply(data.session?.access_token ?? null, data.session?.user.email ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => apply(s?.access_token ?? null, s?.user.email ?? null));
    const q = new URLSearchParams(location.search);
    if (q.get("connected")) setMsg("Gmail connected.");
    if (q.get("oauth_error")) setMsg(`Gmail connection failed (${q.get("oauth_error")}).`);
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn() {
    const { error } = await getSb().auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/admin` } });
    setMsg(error ? "Could not send the link." : "Check your inbox for the sign-in link.");
  }
  async function testSend() {
    const r = await fetch("/api/gmail/test-send", { method: "POST" });
    setMsg(r.ok ? "Test email sent to your own address." : "Test send failed.");
    void load();
  }

  async function runTick() {
    const r = await fetch("/api/tick", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    setTickOut(`${new Date().toLocaleTimeString()}  ${JSON.stringify(j)}`);
  }
  useEffect(() => {
    if (!auto) return;
    void runTick();
    const t = setInterval(runTick, 15000);
    return () => clearInterval(t);
  }, [auto]);

  async function sendInvite() {
    const r = await fetch("/api/gmail/roundtrip", { method: "POST", body: JSON.stringify({ to }) });
    const j = await r.json();
    if (j.threadId) setThread(j.threadId);
    setOut(JSON.stringify(j, null, 2));
  }
  async function readThread() {
    const r = await fetch(`/api/gmail/roundtrip?thread=${encodeURIComponent(thread)}`);
    setOut(JSON.stringify(await r.json(), null, 2));
  }

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 16 }}>
      <h1>Admin</h1>
      {msg && <p role="status">{msg}</p>}
      {!me ? (
        <>
          <label>Admin email <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>{" "}
          <button onClick={signIn} disabled={!email}>Email me a sign-in link</button>
        </>
      ) : (
        <>
          <p>Signed in as {me}</p>
          <p>Gmail: {status ? (status.connected ? `connected as ${status.account}` : `not connected (${status.status})`) : "…"}</p>
          <a href="/api/oauth/google/start"><button>{status?.connected ? "Reconnect Gmail" : "Connect Gmail"}</button></a>{" "}
          {status?.connected && <button onClick={testSend}>Send test email to me</button>}
          {status?.connected && (
            <section style={{ marginTop: 24 }}>
              <h2>Worker</h2>
              <p>Until the scheduler is wired up (Phase 8), run the engine from here.</p>
              <button onClick={runTick}>Run tick now</button>{" "}
              <label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> auto-run every 15 s while this page is open</label>
              {tickOut && <pre style={{ whiteSpace: "pre-wrap", background: "#f4f4f4", padding: 12 }}>{tickOut}</pre>}
            </section>
          )}
          {status?.connected && (
            <section style={{ marginTop: 24 }}>
              <h2>Round-trip test</h2>
              <p>Sends a sample invitation to one of your TEST_CREATOR_EMAILS mailboxes. Reply from there, then read the thread.</p>
              <input type="email" placeholder="test mailbox" value={to} onChange={(e) => setTo(e.target.value)} />{" "}
              <button onClick={sendInvite} disabled={!to}>Send sample invitation</button>
              <p><input placeholder="thread id" value={thread} onChange={(e) => setThread(e.target.value)} />{" "}
                <button onClick={readThread} disabled={!thread}>Read thread</button></p>
              {out && <pre style={{ whiteSpace: "pre-wrap", background: "#f4f4f4", padding: 12 }}>{out}</pre>}
            </section>
          )}
        </>
      )}
    </main>
  );
}
