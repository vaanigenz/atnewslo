import React from "react";
import { NewsApp } from "@/components/NewsApp";
import { loadPublishedArticles } from "@/lib/articles-repo";

export const revalidate = 60;

export default async function HomePage() {
  const initialArticles = await loadPublishedArticles();
  return <NewsApp initialArticles={initialArticles} />;
}
