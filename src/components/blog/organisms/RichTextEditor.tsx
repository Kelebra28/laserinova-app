"use client";

import { EditorContent } from "@tiptap/react";
import EditorMenu from "../molecules/EditorMenu";
import { useRichEditor } from "@/hooks/useRichEditor";
import { UI } from "@/constants/ui.constants";

type Props = { initial: string; minutes: number; onChange: (markdown: string) => void };

export default function RichTextEditor({ initial, minutes, onChange }: Props) {
  const { editor, state, toggleLink } = useRichEditor(initial, onChange);
  return (
    <div className="space-y-1">
      <div className="flex justify-between">
        <span className={UI.label}>Contenido</span>
        {minutes > 0 && <span className={UI.hint}>Lectura: {minutes} min</span>}
      </div>
      <div className="rounded-xl border border-gray-200 bg-white focus-within:border-gray-900">
        {editor && <EditorMenu editor={editor} state={state} onLink={toggleLink} />}
        <div className="overflow-x-auto">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
