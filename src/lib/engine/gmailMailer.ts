import "server-only";
import { readThread, sendMail } from "../gmail/client";
import { getConnection } from "../repo/gmailConnection";
import type { Mailer } from "./types";

export const gmailMailer: Mailer = {
  send: (m) => sendMail({ to: m.to, subject: m.subject, text: m.text, threadId: m.threadId, inReplyTo: m.inReplyTo, references: m.references }),
  readThread,
  async connected() { return (await getConnection())?.status === "active"; },
};
