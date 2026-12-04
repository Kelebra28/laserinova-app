"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { BLOG_DISCARD_MESSAGE, type BlogView } from "@/constants/blog.constants";
import { missingToPublish, readingMinutes } from "@/lib/blog-format";
import type { BlogPostInput } from "@/types/blog";

/** Estado y lógica del editor; los componentes solo pintan. */
export function useBlogEditor(initial: BlogPostInput, onBack: () => void) {
  const [post, setPost] = useState(initial);
  const [view, setView] = useState<BlogView>("write");
  const [uploading, setUploading] = useState(false);
  const dirty = JSON.stringify(post) !== JSON.stringify(initial);

  const set = <K extends keyof BlogPostInput>(key: K, value: BlogPostInput[K]) => setPost((p) => ({ ...p, [key]: value }));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function back() {
    if (!dirty || window.confirm(BLOG_DISCARD_MESSAGE)) onBack();
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      if (!res.ok) throw new Error();
      set("coverImage", (await res.json()).url);
    } catch {
      toast.error("No se pudo subir la imagen (máximo 4 MB).");
    } finally {
      setUploading(false);
    }
  }

  return { post, set, view, setView, uploading, upload, back, dirty, missing: missingToPublish(post), minutes: readingMinutes(post.content) };
}
