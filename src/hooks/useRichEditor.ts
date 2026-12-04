"use client";

import { useEditor, useEditorState } from "@tiptap/react";
import toast from "react-hot-toast";
import { blogExtensions, isAllowedHref } from "@/lib/blog-editor-extensions";
import { BLOG_PROSE } from "@/constants/blog.constants";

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

  function toggleLink() {
    if (!editor) return;
    const current: string = editor.getAttributes("link").href ?? "";
    const href = window.prompt("Enlace (/pagina o https://…). Déjalo vacío para quitarlo.", current);
    if (href === null) return;
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!href.trim()) chain.unsetLink().run();
    else if (!isAllowedHref(href.trim())) toast.error("El enlace debe empezar con / o https://");
    else if (editor.state.selection.empty && !current) chain.insertContent({ type: "text", text: href.trim(), marks: [{ type: "link", attrs: { href: href.trim() } }] }).run();
    else chain.setLink({ href: href.trim() }).run();
  }

  // Hasta el primer cambio el estado puede venir vacío: la barra se muestra igual, sin nada activo.
  return { editor, state: state ?? IDLE, toggleLink };
}
