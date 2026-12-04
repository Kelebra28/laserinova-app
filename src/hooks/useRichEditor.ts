"use client";

import { useState } from "react";
import { useEditor, useEditorState } from "@tiptap/react";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Redo2, Table, Undo2 } from "lucide-react";
import toast from "react-hot-toast";
import { blogExtensions, isAllowedHref } from "@/lib/blog-editor-extensions";
import { BLOG_COPY, BLOG_PROSE } from "@/constants/blog.constants";
import type { EditorAction, EditorTool } from "@/types/blog-editor";

const IDLE = { h2: false, h3: false, bold: false, italic: false, ul: false, ol: false, link: false, table: false, canUndo: false, canRedo: false };

/** Editor visual que lee y entrega Markdown (el formato que se guarda). */
export function useRichEditor(initial: string, onChange: (markdown: string) => void) {
  const editor = useEditor({
    extensions: blogExtensions,
    content: initial,
    contentType: "markdown",
    immediatelyRender: false,
    editorProps: { attributes: { class: `${BLOG_PROSE} min-h-96 p-5 outline-none`, "aria-label": "Contenido del artículo" } },
    onUpdate: ({ editor }) => onChange(editor.getMarkdown()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor && {
        h2: editor.isActive("heading", { level: 2 }),
        h3: editor.isActive("heading", { level: 3 }),
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        ul: editor.isActive("bulletList"),
        ol: editor.isActive("orderedList"),
        link: editor.isActive("link"),
        table: editor.isActive("table"),
        canUndo: editor.can().undo(),
        canRedo: editor.can().redo(),
      },
  });

  /** null = barra de enlace cerrada. */
  const [link, setLink] = useState<string | null>(null);

  const run = () => editor!.chain().focus();
  const openLink = () => setLink(editor?.getAttributes("link").href ?? "");

  function applyLink() {
    if (!editor || link === null) return;
    const href = link.trim();
    if (!href) return removeLink();
    if (!isAllowedHref(href)) return void toast.error(BLOG_COPY.linkError);
    if (editor.state.selection.empty && !editor.isActive("link")) run().insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    else run().extendMarkRange("link").setLink({ href }).run();
    setLink(null);
  }

  function removeLink() {
    if (editor) run().extendMarkRange("link").unsetLink().run();
    setLink(null);
  }

  const s = state ?? IDLE;
  const groups: EditorTool[][] = [
    [
      { label: "Subtítulo", icon: Heading2, active: s.h2, onClick: () => run().toggleHeading({ level: 2 }).run() },
      { label: "Subtítulo menor", icon: Heading3, active: s.h3, onClick: () => run().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: "Negrita", icon: Bold, active: s.bold, onClick: () => run().toggleBold().run() },
      { label: "Cursiva", icon: Italic, active: s.italic, onClick: () => run().toggleItalic().run() },
      { label: "Enlace", icon: Link2, active: s.link, onClick: openLink },
    ],
    [
      { label: "Lista", icon: List, active: s.ul, onClick: () => run().toggleBulletList().run() },
      { label: "Lista numerada", icon: ListOrdered, active: s.ol, onClick: () => run().toggleOrderedList().run() },
      { label: "Insertar tabla", icon: Table, disabled: s.table, onClick: () => run().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run() },
    ],
    [
      { label: "Deshacer", icon: Undo2, disabled: !s.canUndo, onClick: () => run().undo().run() },
      { label: "Rehacer", icon: Redo2, disabled: !s.canRedo, onClick: () => run().redo().run() },
    ],
  ];
  const tableActions: EditorAction[] = s.table
    ? [
        { label: "+ Fila", onClick: () => run().addRowAfter().run() },
        { label: "+ Columna", onClick: () => run().addColumnAfter().run() },
        { label: "Quitar fila", onClick: () => run().deleteRow().run() },
        { label: "Quitar columna", onClick: () => run().deleteColumn().run() },
        { label: "Quitar tabla", onClick: () => run().deleteTable().run() },
      ]
    : [];

  return { editor, groups, tableActions, link, setLink, applyLink, removeLink };
}
