"use client";

import EditorLayout from "../templates/EditorLayout";
import EditorHeader from "./EditorHeader";
import WritingCanvas from "./WritingCanvas";
import PublishPanel from "./PublishPanel";
import DetailsPanel from "./DetailsPanel";
import ExtrasSection from "./ExtrasSection";
import SeoSection from "./SeoSection";
import PreviewPane from "./PreviewPane";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useBlogEditor } from "@/hooks/useBlogEditor";
import { useRichEditor } from "@/hooks/useRichEditor";
import { BLOG_COPY, BLOG_DISCARD_MESSAGE } from "@/constants/blog.constants";
import type { BlogPostInput } from "@/types/blog";

type Props = { initial: BlogPostInput; saving: boolean; onSave: (post: BlogPostInput) => void; onBack: () => void };

/** Contenedor: junta estado y lógica; todo lo que pinta recibe props. */
export default function PostEditor({ initial, saving, onSave, onBack }: Props) {
  const editor = useBlogEditor(initial, onBack);
  const { post, set, view } = editor;
  const rich = useRichEditor(initial.content, (v) => set("content", v));

  return (
    <>
      <EditorLayout
        header={<EditorHeader status={initial.status} dirty={editor.dirty} view={view} onView={editor.setView} onBack={editor.back} />}
        aside={
          <>
            <PublishPanel status={initial.status} saving={saving} missing={editor.missing} minutes={editor.minutes} scheduledAt={post.scheduledAt}
              onSchedule={(v) => set("scheduledAt", v)} onSave={(status) => onSave({ ...post, status })} />
            <DetailsPanel post={post} uploading={editor.uploading} onFile={editor.upload} onChange={set} />
          </>
        }
      >
        {view === "write" ? (
          <>
            <WritingCanvas title={post.title} dek={post.dek} rich={rich} onChange={set} />
            <ExtrasSection post={post} onChange={set} />
            <SeoSection post={post} onChange={set} />
          </>
        ) : (
          <PreviewPane post={post} />
        )}
      </EditorLayout>
      <ConfirmationModal isOpen={editor.leaving} onClose={editor.stay} onConfirm={onBack} title={BLOG_COPY.discardTitle} message={BLOG_DISCARD_MESSAGE} confirmText="Salir sin guardar" variant="warning" />
    </>
  );
}
