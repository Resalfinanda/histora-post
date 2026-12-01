import { notFound } from "next/navigation";
import { ArticleGrid } from "@/components/home/article-grid";
import { Breadcrumb } from "@/components/article";
import { prisma } from "@/lib/prisma";

export default async function TagPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tag = await prisma.tag.findUnique({
    where: { slug },
    include: {
      articles: {
        orderBy: { publishedDate: "desc" },
        select: {
          id: true,
          title: true,
          excerpt: true,
          category: true,
          imageUrl: true,
          slug: true,
          publishedDate: true,
          createdAt: true,
        },
      },
    },
  });

  if (!tag) notFound();

  const articles = tag.articles.map((article) => ({
    ...article,
    publishedDate: article.publishedDate ?? article.createdAt,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }]}
        currentPage={`Tag: #${tag.name}`}
      />
      <ArticleGrid
        articles={articles}
        title={`Artikel dengan tag #${tag.name}`}
      />
    </div>
  );
}
