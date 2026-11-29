-- Additional cybersecurity sources for the CyberNotes pipeline.
-- Safe to run anytime — `on conflict (url) do nothing` means re-running
-- this is a no-op for sources you already have.
--
-- One existing seed source is worth flagging: BleepingComputer
-- (bleepingcomputer.com/feed/) actively blocks requests from datacenter/cloud
-- IPs (returns HTTP 403) — which is exactly where a Vercel cron job runs
-- from. It'll silently fail every fetch. Disabling it below rather than
-- deleting it, in case that changes later.

update sources set enabled = false where url = 'https://www.bleepingcomputer.com/feed/';

insert into sources (name, url, kind) values
  -- News & research — broad coverage, good for general explainer topics
  ('Dark Reading', 'https://www.darkreading.com/rss.xml', 'rss'),
  ('ESET WeLiveSecurity', 'https://www.welivesecurity.com/en/rss/feed/', 'rss'),
  ('Malwarebytes Labs', 'https://www.malwarebytes.com/blog/feed/index.xml', 'rss'),
  ('Mandiant (Google Cloud)', 'https://cloudblog.withgoogle.com/topics/threat-intelligence/rss/', 'rss'),
  ('SANS Internet Storm Center', 'https://isc.sans.edu/rssfeed_full.xml', 'rss'),
  ('Sophos News — Threat Research', 'https://news.sophos.com/en-us/category/threat-research/feed/', 'rss'),
  ('The Record by Recorded Future', 'https://therecord.media/feed/', 'rss'),
  ('SecurityWeek', 'https://www.securityweek.com/feed/', 'rss'),
  ('Cisco Talos Intelligence', 'https://blog.talosintelligence.com/rss/', 'rss'),

  -- Government / national CERT advisories — high-trust, good for CVE/attack topics
  ('CISA Blog', 'https://www.cisa.gov/blog.xml', 'rss'),
  ('CISA Current Activity', 'https://us-cert.cisa.gov/ncas/current-activity.xml', 'rss'),
  ('NCSC UK Reports', 'https://www.ncsc.gov.uk/api/1/services/v1/report-rss-feed.xml', 'rss'),

  -- Vulnerability research & vendor advisories — good for the CVE/attack knowledge base
  ('Google Project Zero', 'https://googleprojectzero.blogspot.com/feeds/posts/default', 'rss'),
  ('Zero Day Initiative — Published Advisories', 'https://www.zerodayinitiative.com/rss/published/', 'rss'),
  ('Rapid7 Blog', 'https://www.rapid7.com/blog/rss/', 'rss'),
  ('Microsoft MSRC (Security Update Guide)', 'https://api.msrc.microsoft.com/update-guide/rss', 'rss'),
  ('Microsoft Security Blog', 'https://www.microsoft.com/en-us/security/blog/feed/', 'rss'),

  -- Threat-actor / campaign research — good for attacks & defense topics
  ('CrowdStrike Blog', 'https://www.crowdstrike.com/blog/feed/', 'rss'),
  ('SentinelLabs', 'https://www.sentinelone.com/labs/feed/', 'rss'),
  ('Elastic Security Labs', 'https://www.elastic.co/security-labs/rss/feed.xml', 'rss')
on conflict (url) do nothing;
