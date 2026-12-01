import "server-only";
import { loadTiming } from "../config";
import { classifyReply } from "../llm/classifyReply";
import { Engine } from "./engine";
import { gmailMailer } from "./gmailMailer";
import { supabaseStore } from "./supabaseStore";

export const store = () => supabaseStore();
export const engine = () => new Engine({ store: store(), mail: gmailMailer, timing: loadTiming(), now: () => new Date(), classify: classifyReply });
