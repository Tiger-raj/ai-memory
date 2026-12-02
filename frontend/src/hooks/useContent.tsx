import { useCallback, useEffect, useState } from "react";
import { BACKEND_URL } from "../config";

interface ContentItem {
  _id: string;
  type: string;
  link: string;
  title: string;
  description?: string;
}

export function matchesSearch(item: ContentItem, query: string) {
  return [item.title, item.description, item.link].some(value => value?.toLowerCase().includes(query.trim().toLowerCase()));
}

export function useContent(contentType?: string) {
  const [content, setContent] = useState<ContentItem[]>([]);
  const [revision, setRevision] = useState(0);
  const fetchContent = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const url = new URL("/api/v1/content", BACKEND_URL);
    if (contentType && contentType !== "home") url.searchParams.set("type", contentType);
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        if (!response.ok) throw new Error(`Content request failed with HTTP ${response.status}`);
        const items: ContentItem[] = await response.json();
        if (!controller.signal.aborted) setContent(items);
      } catch (error) {
        if (!controller.signal.aborted) console.error("Error fetching content:", error);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 5000);
      }
    }

    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [contentType, revision]);

  return { content, fetchContent };
}
