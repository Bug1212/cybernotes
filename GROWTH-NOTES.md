# Growth update — what to do after applying

1. Supabase SQL editor: run `supabase/growth.sql` (public-read fix for CVEs/Tools, tool_attempts table, 18 new topics). Also run `supabase/seed_tools.sql` if you have not (6 tools).
2. Vercel env vars: add `GITHUB_TOKEN` (GitHub > Settings > Developer settings > Fine-grained token, public repos read-only, no scopes) so the tool generator is not rate-limited. Redeploy.
3. GitHub repo: workflows `add-tool.yml` (daily) and `add-topic.yml` (Mondays) need the same `SITE_URL` + `CRON_SECRET` secrets as the other workflows.
4. Backfill tools now (each call adds up to 2):
   Invoke-RestMethod -Method Post -Uri "https://cybernotes.in/api/pipeline/tools?count=2" -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" } | ConvertTo-Json -Depth 5
   Repeat until `added` is empty. Failures list the reason (e.g. unsupported command).
5. Add one topic now: same call to /api/pipeline/topics.
