"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { deleteBlogPostAction, saveBlogPostAction } from "@/server/actions/blog.actions";
import { BLOG_EMPTY_POST, BLOG_SAVED_MESSAGE, type BlogFilter } from "@/constants/blog.constants";
import type { BlogPostInput, BlogPostItem } from "@/types/blog";

type Editing = { id: string | null; values: BlogPostInput };

export function useBlogPosts(posts: BlogPostItem[]) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toDelete, setToDelete] = useState<BlogPostItem | null>(null);
  const [filter, setFilter] = useState<BlogFilter>("ALL");
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  const needle = query.trim().toLowerCase();
  const visible = posts.filter((p) => (filter === "ALL" || p.status === filter) && p.title.toLowerCase().includes(needle));

  const counts: Record<BlogFilter, number> = { ALL: posts.length, DRAFT: 0, SCHEDULED: 0, PUBLISHED: 0 };
  for (const p of posts) counts[p.status]++;

  const create = () => setEditing({ id: null, values: { ...BLOG_EMPTY_POST, faqs: [], related: [] } });
  const edit = ({ id, publishedAt: _publishedAt, updatedAt: _updatedAt, ...values }: BlogPostItem) => setEditing({ id, values });

  function save(values: BlogPostInput) {
    startTransition(async () => {
      try {
        const scheduledAt = values.scheduledAt ? new Date(values.scheduledAt).toISOString() : "";
        const result = await saveBlogPostAction(editing?.id ?? null, { ...values, scheduledAt });
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success(BLOG_SAVED_MESSAGE[values.status]);
        setEditing(null);
        router.refresh();
      } catch {
        toast.error("No se pudo guardar. Tu texto sigue en pantalla.");
      }
    });
  }

  function remove() {
    if (!toDelete) return;
    startTransition(async () => {
      try {
        await deleteBlogPostAction(toDelete.id);
        setToDelete(null);
        router.refresh();
      } catch {
        toast.error("No se pudo eliminar");
      }
    });
  }

  return { editing, close: () => setEditing(null), create, edit, save, remove, toDelete, setToDelete, filter, setFilter, query, setQuery, visible, counts, pending };
}
