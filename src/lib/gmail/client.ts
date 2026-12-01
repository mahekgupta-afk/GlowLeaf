import "server-only";
import { decrypt } from "../crypto";
import { buildMime, type Outgoing } from "./mime";
import { parseMessage, type GmailMessage, type ParsedMessage } from "./parse";
import { OAuthError, refreshAccessToken } from "./oauth";
import { getConnection, markConnection } from "../repo/gmailConnection";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export class GmailNotConnected extends Error { constructor() { super("Gmail is not connected"); } }

/** Short-lived access token from the stored refresh token. invalid_grant marks the connection revoked. */
export async function accessToken(): Promise<{ token: string; account: string }> {
  const conn = await getConnection();
  if (!conn || conn.status !== "active") throw new GmailNotConnected();
  try {
    const t = await refreshAccessToken(decrypt(conn.refresh_token_enc));
    return { token: t.access_token, account: conn.account_email };
  } catch (e) {
    if (e instanceof OAuthError && e.code === "invalid_grant") await markConnection(conn.account_email, "revoked");
    throw e;
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const { token } = await accessToken();
  const res = await fetch(`${API}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init?.headers } });
  if (!res.ok) throw new Error(`Gmail API ${init?.method ?? "GET"} ${path.split("?")[0]} failed: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export interface Sent { id: string; threadId: string; messageIdHeader: string | null }

/**
 * Sends one email. Pass `threadId` plus `inReplyTo`/`references` to continue a thread so the creator's
 * client and Gmail both keep it together. Returns the RFC Message-ID so later replies can quote it.
 */
export async function sendMail(m: Omit<Outgoing, "from"> & { threadId?: string }): Promise<Sent> {
  const { account } = await accessToken();
  const raw = Buffer.from(buildMime({ ...m, from: account })).toString("base64url");
  const sent = await api<{ id: string; threadId: string }>("/messages/send", {
    method: "POST", body: JSON.stringify({ raw, ...(m.threadId ? { threadId: m.threadId } : {}) }),
  });
  await markConnection(account, "active", true);
  const meta = await api<GmailMessage>(`/messages/${sent.id}?format=metadata&metadataHeaders=Message-ID`);
  return { ...sent, messageIdHeader: meta.payload?.headers?.find((h) => h.name.toLowerCase() === "message-id")?.value ?? null };
}

/** All messages on a thread, parsed. Our own messages are flagged `fromMe`. */
export async function readThread(threadId: string): Promise<ParsedMessage[]> {
  const { account } = await accessToken();
  const t = await api<{ messages?: GmailMessage[] }>(`/threads/${encodeURIComponent(threadId)}?format=full`);
  return (t.messages ?? []).map((m) => parseMessage(m, account))
    .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
}
