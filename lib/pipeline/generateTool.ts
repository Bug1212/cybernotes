import { groqJSON } from "./groq";
import { supabaseAdmin } from "../supabase";
import { TOOL_CANDIDATES, ToolCandidate, slugOf } from "../toolCandidates";
import { TOOL_CATEGORIES } from "../toolCategories";
import { verifyCommands } from "./verifyCommands";

const GH = "https://api.github.com";
const MAX_ATTEMPTS = 3;
// Only problems with the generated CONTENT count toward the 3 attempts. Outages, a bad API key or
// rate limits are not the tool's fault, so they never use up an attempt.
class ContentError extends Error {}

const DEFENSIVE_NOTE =
  "Use this tool only on systems and networks you own or have explicit written permission to test. " +
  "This page was generated from the project's public README: always confirm commands and options against the official documentation for the version you install.";

async function gh(path: string, raw = false) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(`${GH}${path}`, {
      headers: {
        "User-Agent": "CyberNotesBot/1.0",
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
      },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`GitHub ${path} → HTTP ${res.status}${res.status === 403 ? " (rate limited: set GITHUB_TOKEN)" : ""}`);
    return raw ? await res.text() : await res.json();
  } finally {
    clearTimeout(t);
  }
}

const SYSTEM = `You write factual reference pages about open-source security tools for a learning website.
Use ONLY the GitHub README and metadata provided. NEVER invent commands, flags, options, URLs, package names or version numbers.
If the README does not contain something, return an empty string for that field.
Write in plain, beginner-friendly language with a defensive / authorised-use mindset.
Return ONE JSON object with exactly these keys:
- "description": 1-2 sentences (40-260 chars) saying what the tool is and what it is used for.
- "supported_os": array containing only values from ["Linux","macOS","Windows"] that the README clearly supports.
- "installation": markdown with install steps. Put every command inside a fenced code block, using only commands shown in the README.
- "basic_usage": markdown explaining the simplest first run, with fenced code blocks using only README commands and flags.
- "common_commands": a markdown table with header "| Syntax | Purpose | Example |" and 3-8 rows. Every flag/option must appear in the README.`;

interface Draft { description?: string; supported_os?: string[]; installation?: string; basic_usage?: string; common_commands?: string }

async function recordFailure(repo: string, message: string) {
  const { data } = await supabaseAdmin.from("tool_attempts").select("attempts").eq("repo", repo).maybeSingle();
  await supabaseAdmin.from("tool_attempts").upsert(
    { repo, attempts: (data?.attempts ?? 0) + 1, last_error: message.slice(0, 500), updated_at: new Date().toISOString() },
    { onConflict: "repo" }
  );
}

export async function generateOneTool(cand: ToolCandidate) {
  if (!TOOL_CATEGORIES.includes(cand.category as (typeof TOOL_CATEGORIES)[number])) throw new Error(`Unknown category "${cand.category}"`);
  const meta = await gh(`/repos/${cand.repo}`);
  const readme: string = await gh(`/repos/${cand.repo}/readme`, true);
  const readmeForModel = readme.slice(0, 14_000);

  const draft = await groqJSON<Draft>(
    SYSTEM,
    `Repository: ${meta.full_name}\nGitHub description: ${meta.description ?? ""}\nHomepage: ${meta.homepage ?? ""}\nLicense: ${meta.license?.spdx_id ?? "unknown"}\nPrimary language: ${meta.language ?? ""}\n\nREADME (may be truncated):\n${readmeForModel}`
  );

  const description = (draft.description ?? "").trim();
  const installation = (draft.installation ?? "").trim();
  const basicUsage = (draft.basic_usage ?? "").trim();
  const common = (draft.common_commands ?? "").trim();
  if (description.length < 40) throw new Error("description missing or too short");
  if (installation.length < 30 && basicUsage.length < 30) throw new Error("no installation or usage content in README");

  // Verify against the full README (not just the truncated part sent to the model)
  const check = verifyCommands([installation, basicUsage, common].join("\n\n"), readme);
  if (!check.ok) throw new Error(`unsupported commands: ${check.unsupported.slice(0, 4).join(" | ")}`);
  if (check.checked === 0) throw new Error("no verifiable commands found");

  const os = (draft.supported_os ?? []).filter((o) => ["Linux", "macOS", "Windows"].includes(o));
  const row = {
    slug: slugOf(cand),
    name: cand.name ?? meta.name,
    category: cand.category,
    description,
    supported_os: os,
    installation: installation || null,
    basic_usage: basicUsage || null,
    common_commands: common || null,
    official_docs_url: meta.homepage || meta.html_url,
    learning_resources: [{ title: `${meta.name} on GitHub`, url: meta.html_url }],
    defensive_notes: DEFENSIVE_NOTE,
  };
  const { error } = await supabaseAdmin.from("tools").insert(row);
  if (error) throw new Error(`insert failed: ${error.message}`);
  return row.slug;
}

/** Builds up to `count` new tool pages from the candidate queue. */
export async function addNextTools(count = 1) {
  const { data: have } = await supabaseAdmin.from("tools").select("slug");
  const haveSet = new Set((have ?? []).map((t) => t.slug));
  const { data: att } = await supabaseAdmin.from("tool_attempts").select("repo, attempts");
  const attempts = new Map((att ?? []).map((a) => [a.repo, a.attempts as number]));

  const queue = TOOL_CANDIDATES.filter((c) => !haveSet.has(slugOf(c)) && (attempts.get(c.repo) ?? 0) < MAX_ATTEMPTS);
  const added: string[] = [];
  const failed: string[] = [];
  for (const cand of queue.slice(0, count)) {
    try {
      added.push(await generateOneTool(cand));
    } catch (e) {
      const msg = (e as Error).message;
      failed.push(`${cand.repo}: ${msg}`);
      await recordFailure(cand.repo, msg).catch(() => {});
    }
  }
  return { added, failed, remaining: Math.max(queue.length - added.length, 0) };
}
