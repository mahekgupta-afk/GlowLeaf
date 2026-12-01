import "server-only";
import { decrypt } from "../crypto";
import { buildMime, type Outgoing } from "./mime";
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

export async function sendMail(m: Omit<Outgoing, "from">): Promise<{ id: string; threadId: string }> {
  const { token, account } = await accessToken();
  const raw = Buffer.from(buildMime({ ...m, from: account })).toString("base64url");
  const res = await fetch(`${API}/messages/send`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  if (!res.ok) throw new Error(`Gmail send failed: HTTP ${res.status}`);
  await markConnection(account, "active", true);
  return res.json();
}
