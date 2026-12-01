import "server-only";
import { db } from "./supabase";

export interface Connection { account_email: string; refresh_token_enc: string; scopes: string[]; status: string; last_ok_at: string | null }

export async function getConnection(): Promise<Connection | null> {
  const { data, error } = await db().from("gmail_connections").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

/** One shared mailbox (decision D4): connecting replaces any previous connection. */
export async function saveConnection(account: string, refreshTokenEnc: string, scopes: string[]) {
  const { error: delErr } = await db().from("gmail_connections").delete().neq("account_email", account);
  if (delErr) throw delErr;
  const { error } = await db().from("gmail_connections").upsert(
    { account_email: account, refresh_token_enc: refreshTokenEnc, scopes, status: "active", last_ok_at: new Date().toISOString() },
    { onConflict: "account_email" });
  if (error) throw error;
}

export async function markConnection(account: string, status: "active" | "revoked" | "error", ok = false) {
  await db().from("gmail_connections").update({ status, ...(ok ? { last_ok_at: new Date().toISOString() } : {}) }).eq("account_email", account);
}
