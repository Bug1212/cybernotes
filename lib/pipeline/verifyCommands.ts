// Anti-hallucination check for auto-generated tool pages: every command in the generated markdown
// must be backed by the project's own README. We pull commands out of code blocks and inline code,
// then require that the executable, every --flag, and every URL/package-style argument really
// appears in the README text.

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

export function extractCommands(md: string): string[] {
  const cmds: string[] = [];
  for (const m of md.matchAll(/```[^\n]*\n([\s\S]*?)```/g)) {
    for (const raw of m[1].split("\n")) {
      const line = raw.replace(/^\s*\$\s+/, "").trim();
      if (!line || line.startsWith("#") || line.startsWith("//")) continue;
      cmds.push(line);
    }
  }
  const outsideBlocks = md.replace(/```[\s\S]*?```/g, "");
  for (const m of outsideBlocks.matchAll(/`([^`\n]+)`/g)) {
    const c = m[1].trim().replace(/^\$\s+/, "");
    if (/\s/.test(c) || c.startsWith("-")) cmds.push(c); // multi-word commands or bare flags
  }
  return cmds;
}

export function verifyCommands(generatedMd: string, readme: string): { ok: boolean; unsupported: string[]; checked: number } {
  const R = readme;
  const unsupported: string[] = [];
  const cmds = extractCommands(generatedMd);
  for (const cmd of cmds) {
    const tokens = norm(cmd).split(" ").filter(Boolean);
    let i = 0;
    while (tokens[i] === "sudo") i++;
    const exe = tokens[i];
    const bad: string[] = [];
    if (exe && !exe.startsWith("-") && !/^[<\[{]/.test(exe) && !R.includes(exe)) bad.push(exe);
    for (const t of tokens.slice(i)) {
      if (/[<>{}\[\]]/.test(t)) continue; // placeholders like <target>
      if (t.startsWith("-")) {
        const flag = t.replace(/[=,;:].*$/, "").replace(/[)"'`]+$/, "");
        if (flag.length > 1 && !R.includes(flag)) bad.push(flag);
      } else if (/@|:\/\/|[a-z0-9-]+\.[a-z]{2,}\/\w/i.test(t)) {
        const arg = t.replace(/^["'`]|["'`,;]+$/g, "");
        if (!R.includes(arg)) bad.push(arg);
      }
    }
    if (bad.length) unsupported.push(`${cmd}  [not in README: ${bad.join(", ")}]`);
  }
  return { ok: unsupported.length === 0, unsupported, checked: cmds.length };
}
