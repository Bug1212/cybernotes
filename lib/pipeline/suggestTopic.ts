import { groqJSON } from "./groq";
import { supabaseAdmin } from "../supabase";
import { titleSimilarity } from "./qualityGate";

interface Suggestion { slug?: string; title?: string; description?: string; clearance?: string }

const SYSTEM = `You plan topic hubs for a cybersecurity education website (beginner to advanced).
Propose ONE new topic hub that is NOT already covered by the existing topics, and that is a real, established area of cybersecurity
(for example: a technology, attack class, defensive discipline, certification area or career track).
Return ONE JSON object: {"slug": lowercase-kebab-case (max 4 words), "title": 2-5 words, "description": one plain sentence of 60-180 characters, "clearance": "PUBLIC" | "RESTRICTED" | "CLASSIFIED"}.
PUBLIC = beginner, RESTRICTED = intermediate, CLASSIFIED = advanced.`;

/** Adds at most one new topic hub, only if it passes validation and isn't a near-duplicate. */
export async function addNewTopic() {
  const { data: existing, error } = await supabaseAdmin.from("topics").select("slug, title, sort_order");
  if (error) throw new Error(error.message);
  const slugs = new Set((existing ?? []).map((t) => t.slug));
  const titles = (existing ?? []).map((t) => t.title as string);

  const s = await groqJSON<Suggestion>(
    SYSTEM,
    `Existing topics (do not repeat or closely overlap):\n${(existing ?? []).map((t) => `- ${t.slug}: ${t.title}`).join("\n")}`
  );

  const slug = (s.slug ?? "").trim();
  const title = (s.title ?? "").trim();
  const description = (s.description ?? "").trim();
  const clearance = s.clearance ?? "";
  const problems: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+){0,3}$/.test(slug) || slug.length > 40) problems.push("invalid slug");
  if (slugs.has(slug)) problems.push("slug already exists");
  if (title.length < 4 || title.length > 50) problems.push("title length");
  if (description.length < 50 || description.length > 220) problems.push("description length");
  if (!["PUBLIC", "RESTRICTED", "CLASSIFIED"].includes(clearance)) problems.push("invalid clearance");
  const dup = titles.find((t) => titleSimilarity(title, t) >= 0.5);
  if (dup) problems.push(`too similar to "${dup}"`);
  if (problems.length) return { added: null, rejected: problems.join("; "), suggestion: { slug, title } };

  const sort_order = Math.max(0, ...(existing ?? []).map((t) => t.sort_order ?? 0)) + 1;
  const { error: insErr } = await supabaseAdmin.from("topics").insert({ slug, title, description, clearance, sort_order });
  if (insErr) throw new Error(insErr.message);
  return { added: slug, rejected: null, suggestion: { slug, title } };
}
