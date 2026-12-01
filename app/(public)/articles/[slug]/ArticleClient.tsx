"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  Breadcrumb,
  ArticleHeader,
  ArticleTracker,
} from "@/components/article";

import { AdBanner } from "@/components/ui/ad-banner";
import StickyBox from "react-sticky-box";
import { imageSizes, getBlurDataUrl } from "@/lib/imageOptimization";

const ShareButtons = dynamic(() =>
  import("@/components/article/share-buttons").then(
    (module) => module.ShareButtons,
  ),
);
const RelatedArticles = dynamic(() =>
  import("@/components/article/related-articles").then(
    (module) => module.RelatedArticles,
  ),
);
const CommentForm = dynamic(() =>
  import("@/components/article/comment-form").then(
    (module) => module.CommentForm,
  ),
);
const CommentsList = dynamic(() =>
  import("@/components/article/comments-list").then(
    (module) => module.CommentsList,
  ),
);
const TrendingSection = dynamic(() =>
  import("@/components/home/trending-section").then(
    (module) => module.TrendingSection,
  ),
);
const NewsletterSection = dynamic(() =>
  import("@/components/home/newsletter-section").then(
    (module) => module.NewsletterSection,
  ),
);
const StorySection = dynamic(() =>
  import("@/components/home/story-section").then(
    (module) => module.StorySection,
  ),
);

interface ImageDimensions {
  width: number;
  height: number;
}

interface Article {
  id: string;
  title: string;
  excerpt: string | null;
  content: string;
  category: string;
  imageUrl: string | null;
  author: {
    id: string;
    name: string;
    email: string;
    institution: string | null;
    profileImageUrl: string | null;
  };
  publishedDate: Date;
  slug: string;
  comments: Array<{
    id: string;
    name: string;
    content: string;
    createdAt: Date;
  }>;
  tags: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
}

export default function ArticleClient({ slug }: { slug: string }) {
  const [article, setArticle] = useState<Article | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<Article[]>([]);
  const [articleImageDimensions, setArticleImageDimensions] =
    useState<ImageDimensions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setArticleImageDimensions(null);
  }, [slug]);

  useEffect(() => {
    const fetchArticle = async () => {
      try {
        const response = await fetch(`/api/articles/${slug}`);
        if (!response.ok) throw new Error("Article not found");
        const data = await response.json();
        setArticle(data);

        const queryParams = new URLSearchParams({
          category: data.category,
          limit: "10",
        });

        const relatedResponse = await fetch(
          `/api/articles?${queryParams.toString()}`,
        );
        const relatedData = await relatedResponse.json();

        const articlesArray = Array.isArray(relatedData)
          ? relatedData
          : relatedData.articles || [];

        const related = articlesArray
          .filter((a: Article) => a.id !== data.id)
          .slice(0, 5);

        setRelatedArticles(related);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to fetch article",
        );
      } finally {
        setIsLoading(false);
      }
    };

    if (slug) fetchArticle();
  }, [slug]);

  const handleCommentAdded = async () => {
    try {
      const response = await fetch(`/api/articles/${slug}`);
      const updatedArticle = await response.json();
      setArticle(updatedArticle);
    } catch (error) {
      console.error("Failed to refresh comments:", error);
    }
  };

  const renderArticleContent = useMemo(() => {
    if (!article?.content) return null;

    if (typeof window === "undefined") {
      return (
        <div
          className="prose prose-sm md:prose-lg max-w-none text-foreground prose-headings:text-[#0f172a] prose-a:text-blue-600 hover:prose-a:text-[#0f172a] article-content"
          dangerouslySetInnerHTML={{ __html: article.content }}
        />
      );
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(article.content, "text/html");
    const nodes: React.ReactNode[] = [];
    let paragraphCount = 0;

    Array.from(doc.body.childNodes).forEach((child, index) => {
      const html =
        child instanceof HTMLElement
          ? child.outerHTML
          : child.textContent || "";

      if (!html.trim()) return;

      nodes.push(
        <div
          key={`content-${index}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );

      if (child.nodeName.toLowerCase() === "p") {
        paragraphCount += 1;

        if (paragraphCount === 2) {
          nodes.push(
            <div key="ad-after-paragraph-2" className="my-6 md:my-8">
              <AdBanner
                size="medium"
                placement="ARTICLE_MIDDLE"
                topic={article?.category}
              />
            </div>,
          );
        }
      }
    });

    return (
      <div className="prose prose-sm md:prose-lg max-w-none mb-8 md:mb-12 text-foreground prose-headings:text-[#0f172a] prose-a:text-blue-600 hover:prose-a:text-[#0f172a] article-content">
        {nodes}
      </div>
    );
  }, [article?.category, article?.content]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="space-y-8">
          <div className="h-8 bg-gray-200 rounded animate-pulse" />
          <div className="h-96 bg-gray-200 rounded animate-pulse" />
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-4 bg-gray-200 rounded animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error || "Article not found"}
        </div>
      </div>
    );
  }

  const articleUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/articles/${slug}`;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
      <div className="mb-6 md:mb-8">
        <AdBanner
          size="large"
          placement="ARTICLE_HEADER"
          topic={article?.category}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8 relative items-start">
        {/* Main Article Column */}
        <article className="lg:col-span-2">
          <ArticleTracker slug={article.slug} />

          <Breadcrumb
            items={[{ label: "Beranda", href: "/" }]}
            currentPage={article.title}
          />

          <ArticleHeader
            title={article.title}
            category={article.category}
            author={article.author.name}
            publishedDate={article.publishedDate}
            tags={article.tags}
          />

          {article.imageUrl && (
            <div
              className="relative w-full rounded-lg overflow-hidden mb-6 md:mb-8 bg-gray-200"
              style={
                articleImageDimensions
                  ? {
                      paddingTop: `${Math.min(
                        (articleImageDimensions.height /
                          articleImageDimensions.width) *
                          100,
                        100,
                      )}%`,
                    }
                  : undefined
              }
            >
              <div className="absolute inset-0">
                <Image
                  src={article.imageUrl}
                  alt={article.title}
                  fill
                  sizes={imageSizes.articleHeader}
                  className="object-contain"
                  priority
                  placeholder="blur"
                  blurDataURL={getBlurDataUrl()}
                  onLoad={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (img.naturalWidth && img.naturalHeight) {
                      setArticleImageDimensions({
                        width: img.naturalWidth,
                        height: img.naturalHeight,
                      });
                    }
                  }}
                />
              </div>
            </div>
          )}

          <ShareButtons title={article.title} url={articleUrl} />

          {renderArticleContent}

          <div className="border-t border-b border-gray-200 py-4 md:py-6 my-6 md:my-8">
            <div className="flex flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {article.author.profileImageUrl ? (
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200">
                    <Image
                      src={article.author.profileImageUrl}
                      alt={article.author.name}
                      width={48}
                      height={48}
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-sm font-semibold text-foreground/70">
                    {article.author.name
                      .split(" ")
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="font-bold text-sm md:text-base text-foreground">
                    {article.author.name}
                  </p>
                  {article.author.institution && (
                    <p className="text-xs md:text-sm text-foreground/70">
                      {article.author.institution}
                    </p>
                  )}
                </div>
              </div>
              <div className="md:text-right">
                <p className="text-xs md:text-sm text-foreground/50">
                  Dipublikasikan pada
                </p>
                <p className="font-bold text-sm md:text-base text-foreground">
                  {new Date(article.publishedDate).toLocaleDateString("id-ID", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </div>
            </div>
          </div>

          <div className="my-6 md:my-8">
            <AdBanner
              size="medium"
              placement="ARTICLE_FOOTER"
              topic={article?.category}
            />
          </div>

          <RelatedArticles articles={relatedArticles} />

          <div className="my-8 md:my-12">
            <CommentsList
              comments={article.comments}
              count={article.comments.length}
            />
            <CommentForm
              articleId={article.id}
              onCommentAdded={handleCommentAdded}
            />
          </div>
        </article>

        {/* Sidebar Column */}
        <aside className="space-y-6 md:space-y-8 h-full">
          <StickyBox offsetTop={32} offsetBottom={32}>
            <StorySection />
            <TrendingSection />
            <AdBanner size="medium" placement="SIDEBAR_MIDDLE" />
            <NewsletterSection />
            <AdBanner size="small" placement="SIDEBAR_BOTTOM" />
          </StickyBox>
        </aside>
      </div>
    </div>
  );
}
