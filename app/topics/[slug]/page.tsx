import Link from "next/link";
import { notFound } from "next/navigation";
import ClearanceBadge from "@/components/ClearanceBadge";
import CaseFileCard from "@/components/CaseFileCard";
import { getTopicBySlug } from "@/lib/db/topics";
import { getArticlesByTopic } from "@/lib/db/articles";

export const dynamic = "force-dynamic"; // renders per-request; content changes daily via the pipeline, so build-time prerendering isn't useful here

export default async function TopicPage({ params }: { params: { slug: string } }) {
  const topic = await getTopicBySlug(params.slug);
  if (!topic) notFound();

  const topicArticles = await getArticlesByTopic(topic.slug);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-3xl">{topic.title}</h1>
        <ClearanceBadge level={topic.clearance} />
      </div>
      <p className="text-ink-soft mb-8 max-w-xl">{topic.description}</p>
      <div className="redaction-bar-thin" />
      {topicArticles.length > 0 ? (
        topicArticles.map((a) => <CaseFileCard key={a.slug} article={a} />)
      ) : (
        <div className="border border-line bg-paper-dark rounded p-5 text-sm">
          <p className="mb-2">No case files on <strong>{topic.title}</strong> yet &mdash; new case files are published every day, so this hub fills up over time.</p>
          <p className="text-ink-soft">
            Meanwhile: <Link href="/glossary" className="underline">browse the glossary</Link>,{" "}
            <Link href="/quizzes" className="underline">take a quiz</Link> or follow a{" "}
            <Link href="/learning-paths" className="underline">learning path</Link>.
          </p>
        </div>
      )}
    </div>
  );
}
