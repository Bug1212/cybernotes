# CyberNotes update — what to do after extracting

1. Extract this zip OVER your project folder (it only contains changed/new files, same paths).
2. Run `npm install` (new dependency: remark-gfm).
3. Supabase SQL editor: run `supabase/seed_tools.sql` (fixes Nmap, adds 5 tools).
4. Add to .env.local (and Vercel env vars): optional `NVD_API_KEY` (free from nvd.nist.gov — makes CVE sync faster).
5. Restart `npm run dev`.
6. Fill CVEs now:  Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/pipeline/cves" -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" }
7. Run the daily job manually:  Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/pipeline/daily?generate=3" -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" }
