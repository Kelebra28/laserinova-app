import { EditorContent } from "@tiptap/react";
import EditorMenu from "../molecules/EditorMenu";
import LinkBar from "../molecules/LinkBar";
import { BLOG_COPY, BLOG_LIMITS as L } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { useRichEditor } from "@/hooks/useRichEditor";

type Props = {
  title: string;
  dek: string;
  rich: ReturnType<typeof useRichEditor>;
  onChange: (key: "title" | "dek", value: string) => void;
};

const PLAIN = "w-full resize-none bg-transparent px-5 outline-none placeholder:text-gray-300";

/** Se escribe como se lee: título, entradilla y cuerpo en una sola hoja. */
export default function WritingCanvas({ title, dek, rich, onChange }: Props) {
  return (
    <section className={UI.card}>
      {rich.editor && (
        <EditorMenu groups={rich.groups} tableActions={rich.tableActions}>
          {rich.link !== null && <LinkBar value={rich.link} onChange={rich.setLink} onApply={rich.applyLink} onRemove={rich.removeLink} onCancel={() => rich.setLink(null)} />}
        </EditorMenu>
      )}
      <textarea rows={1} aria-label="Título" autoFocus placeholder={BLOG_COPY.titlePlaceholder} maxLength={L.title} value={title}
        onChange={(e) => onChange("title", e.target.value.replace(/\n/g, " "))} className={`${PLAIN} pt-6 text-3xl !font-black leading-tight tracking-tight [field-sizing:content]`} />
      <textarea rows={1} aria-label="Entradilla" placeholder={BLOG_COPY.dekPlaceholder} maxLength={L.dek} value={dek}
        onChange={(e) => onChange("dek", e.target.value)} className={`${PLAIN} pt-2 text-base [field-sizing:content]`} />
      <div className="overflow-x-auto">
        <EditorContent editor={rich.editor} />
      </div>
    </section>
  );
}
