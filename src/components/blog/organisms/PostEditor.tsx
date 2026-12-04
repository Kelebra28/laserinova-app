"use client";

import CoverDropzone from "../molecules/CoverDropzone";
import ContentEditor from "../molecules/ContentEditor";
import EditorToolbar from "./EditorToolbar";
import ExtrasSection from "./ExtrasSection";
import SeoSection from "./SeoSection";
import PreviewPane from "./PreviewPane";
import FormField from "@/components/ui/molecules/FormField";
import { useBlogEditor } from "@/hooks/useBlogEditor";
import { BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogPostInput } from "@/types/blog";

type Props = { initial: BlogPostInput; saving: boolean; onSave: (post: BlogPostInput) => void; onBack: () => void };

export default function PostEditor({ initial, saving, onSave, onBack }: Props) {
  const editor = useBlogEditor(initial, onBack);
  const { post, set, view } = editor;

  return (
    <div className={`${UI.pageWide} space-y-4`}>
      <EditorToolbar status={post.status} dirty={editor.dirty} saving={saving} missing={editor.missing} view={view} onView={editor.setView} onBack={editor.back} scheduledAt={post.scheduledAt} onSchedule={(v) => set("scheduledAt", v)} onSave={(status) => onSave({ ...post, status })} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className={`space-y-4 ${view === "write" ? "" : "hidden lg:block"}`}>
          <div className={`${UI.card} space-y-4 p-5`}>
            <FormField label="Título" htmlFor="blog-title" count={post.title.length} max={L.title}>
              <input id="blog-title" autoFocus className={`${UI.control} text-lg`} maxLength={L.title} value={post.title} onChange={(e) => set("title", e.target.value)} />
            </FormField>
            <FormField label="Resumen" htmlFor="blog-excerpt" hint="Texto corto de la tarjeta del blog." count={post.excerpt.length} max={L.excerpt}>
              <textarea id="blog-excerpt" rows={2} className={UI.control} maxLength={L.excerpt} value={post.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
            </FormField>
            <FormField label="Entradilla" htmlFor="blog-dek" hint="Una o dos líneas bajo el título." count={post.dek.length} max={L.dek}>
              <textarea id="blog-dek" rows={2} className={UI.control} maxLength={L.dek} value={post.dek} onChange={(e) => set("dek", e.target.value)} />
            </FormField>
            <FormField label="Categoría" htmlFor="blog-badge" hint="Ejemplo: Promocionales.">
              <input id="blog-badge" className={UI.control} maxLength={L.badge} value={post.badge} onChange={(e) => set("badge", e.target.value)} />
            </FormField>
            <CoverDropzone value={post.coverImage} uploading={editor.uploading} onFile={editor.upload} onRemove={() => set("coverImage", "")} />
            {post.coverImage && (
              <FormField label="Descripción de la portada" htmlFor="blog-cover-alt" hint="Para Google y lectores de pantalla.">
                <input id="blog-cover-alt" className={UI.control} maxLength={L.coverAlt} value={post.coverAlt} onChange={(e) => set("coverAlt", e.target.value)} />
              </FormField>
            )}
            <ContentEditor value={post.content} minutes={editor.minutes} inputRef={editor.contentRef} onChange={(v) => set("content", v)} onFormat={editor.format} />
          </div>
          <ExtrasSection post={post} onChange={set} />
          <SeoSection post={post} onChange={set} />
        </div>
        <div className={`lg:sticky lg:top-28 ${view === "preview" ? "" : "hidden lg:block"}`}>
          <PreviewPane post={post} />
        </div>
      </div>
    </div>
  );
}
