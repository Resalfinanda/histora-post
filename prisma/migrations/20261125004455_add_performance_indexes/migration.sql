-- CreateIndex
CREATE INDEX "advertisements_placement_is_active_idx" ON "advertisements"("placement", "is_active");

-- CreateIndex
CREATE INDEX "advertisements_is_active_priority_idx" ON "advertisements"("is_active", "priority" DESC);

-- CreateIndex
CREATE INDEX "articles_category_published_date_idx" ON "articles"("category", "published_date" DESC);

-- CreateIndex
CREATE INDEX "articles_is_headline_created_at_idx" ON "articles"("is_headline", "created_at" DESC);

-- CreateIndex
CREATE INDEX "articles_views_idx" ON "articles"("views" DESC);

-- CreateIndex
CREATE INDEX "articles_author_id_created_at_idx" ON "articles"("author_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "comments_article_id_created_at_idx" ON "comments"("article_id", "created_at" DESC);
