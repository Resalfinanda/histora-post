"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";

interface ArticleHeaderProps {
  title: string;
  category: string;
  author: string;
  publishedDate: Date;
  tags: Array<{ id: string; name: string; slug: string }>;
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("id-ID", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function ArticleHeader({
  title,
  category,
  author,
  publishedDate,
  tags,
}: ArticleHeaderProps) {
  return (
    <div className="mb-6">
      <Badge className="mb-3 bg-blue-900 hover:bg-blue-400">{category}</Badge>
      {tags.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Link key={tag.id} href={`/tags/${tag.slug}`}>
              <Badge variant="outline" className="cursor-pointer hover:bg-muted">
                #{tag.name}
              </Badge>
            </Link>
          ))}
        </div>
      )}

      <h1 className="text-3xl lg:text-4xl md:text-5xl font-bold text-foreground mb-4 leading-10">
        {title}
      </h1>

      <div className="flex flex-wrap gap-4 text-sm text-foreground/50">
        <span>{author}</span>
        <span>•</span>
        <time>{formatDate(publishedDate)}</time>
      </div>
    </div>
  );
}
