import Link from "next/link";
import ClearanceBadge from "@/components/ClearanceBadge";
import { getTopics } from "@/lib/db/topics";
import { getPublishedArticles } from "@/lib/db/articles";

export const dynamic = "force-dynamic"; // renders per-request; content changes daily via the pipeline

export default async function TopicsIndex() {
  const [topics, articles] = await Promise.all([getTopics(), getPublishedArticles().catch(() => [])]);
  const counts = new Map<string, number>();
  articles.forEach((a) => counts.set(a.topicSlug, (counts.get(a.topicSlug) ?? 0) + 1));
  // hubs with the most case files first, then the original order
  const sorted = [...topics].sort((a, b) => (counts.get(b.slug) ?? 0) - (counts.get(a.slug) ?? 0) || a.sortOrder - b.sortOrder);

  return (
    <div>
      <h1 className="text-3xl mb-2">Topic Hubs</h1>
      <p className="text-ink-soft mb-8 max-w-xl">
        {topics.length} topics and growing. New case files are published daily, and new hubs are added as the library expands.
      </p>
      {sorted.map((t) => {
        const n = counts.get(t.slug) ?? 0;
        return (
          <Link key={t.slug} href={`/topics/${t.slug}`} className="block border-t border-line py-6 first:border-t-0">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-xl">{t.title}</h2>
              <ClearanceBadge level={t.clearance} />
            </div>
            <p className="text-ink-soft line-clamp-2">{t.description}</p>
            <p className="font-mono text-xs text-ink-soft mt-2">{n > 0 ? `${n} case file${n === 1 ? "" : "s"}` : "Coming soon"}</p>
          </Link>
        );
      })}
    </div>
  );
}
