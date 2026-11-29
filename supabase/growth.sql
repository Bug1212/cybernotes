-- Run once in the Supabase SQL editor (safe to re-run).

-- 1) Tracks tool pages the generator could not build, so it doesn't retry forever.
create table if not exists tool_attempts (
  repo text primary key,
  attempts int not null default 0,
  last_error text,
  updated_at timestamptz not null default now()
);
alter table tool_attempts enable row level security;

-- 2) Make sure the public site can read every public table (this fixes "No CVEs/tools added yet"
--    when the data exists in the admin but not on the public pages).
alter table public.topics   enable row level security;
alter table public.tools    enable row level security;
alter table public.cves     enable row level security;
alter table public.articles enable row level security;
drop policy if exists "public read topics" on public.topics;
create policy "public read topics" on public.topics for select using (true);
drop policy if exists "public read tools" on public.tools;
create policy "public read tools" on public.tools for select using (true);
drop policy if exists "public read cves" on public.cves;
create policy "public read cves" on public.cves for select using (true);
drop policy if exists "public read published articles" on public.articles;
create policy "public read published articles" on public.articles for select using (status = 'published');
grant select on public.topics, public.tools, public.cves, public.articles to anon, authenticated;

-- 3) 18 more topic hubs (the pipeline spreads new articles across them; a weekly job adds more).
insert into topics (slug, title, description, clearance, sort_order) values
  ('cloud-security', 'Cloud Security', 'Securing AWS, Azure and Google Cloud: identity, storage, networking and the shared responsibility model.', 'RESTRICTED', 5),
  ('cryptography', 'Cryptography', 'Encryption, hashing, keys and certificates explained without the heavy maths.', 'PUBLIC', 6),
  ('malware-analysis', 'Malware Analysis', 'How analysts safely study viruses, trojans and ransomware to understand and stop them.', 'CLASSIFIED', 7),
  ('incident-response', 'Incident Response', 'What to do when something goes wrong: detect, contain, eradicate, recover and learn.', 'RESTRICTED', 8),
  ('soc-and-siem', 'SOC & SIEM', 'How security operations centers use logs, alerts and playbooks to catch attackers.', 'RESTRICTED', 9),
  ('linux-security', 'Linux Security', 'Permissions, hardening and log analysis for Linux servers and workstations.', 'PUBLIC', 10),
  ('application-security', 'Application Security', 'Building software that resists attack: secure coding, code review and testing.', 'RESTRICTED', 11),
  ('devsecops', 'DevSecOps', 'Putting security into CI/CD pipelines, containers and infrastructure as code.', 'RESTRICTED', 12),
  ('phishing-social-engineering', 'Phishing & Social Engineering', 'How attackers manipulate people, and how to spot and stop it.', 'PUBLIC', 13),
  ('ransomware', 'Ransomware', 'How ransomware works, notable cases, and how to prepare and recover.', 'PUBLIC', 14),
  ('vulnerability-management', 'Vulnerability Management', 'Finding, prioritising and fixing weaknesses before attackers use them.', 'RESTRICTED', 15),
  ('digital-forensics', 'Digital Forensics', 'Collecting and analysing evidence from computers, disks and memory.', 'CLASSIFIED', 16),
  ('threat-intelligence', 'Threat Intelligence', 'Turning information about attackers into decisions that protect your organisation.', 'RESTRICTED', 17),
  ('identity-and-access', 'Identity & Access Management', 'Passwords, MFA, single sign-on and least privilege.', 'PUBLIC', 18),
  ('wireless-security', 'Wireless Security', 'Wi-Fi, Bluetooth and IoT radios: how they are attacked and how to secure them.', 'RESTRICTED', 19),
  ('privacy-and-compliance', 'Privacy & Compliance', 'GDPR, India''s DPDP Act, ISO 27001 and what they mean in practice.', 'PUBLIC', 20),
  ('bug-bounty', 'Bug Bounty & Disclosure', 'How to report vulnerabilities legally and get started with bug bounty programs.', 'RESTRICTED', 21),
  ('mobile-security', 'Mobile Security', 'Securing Android and iOS devices and apps.', 'RESTRICTED', 22)
on conflict (slug) do nothing;
