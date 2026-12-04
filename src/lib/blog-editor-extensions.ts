import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";

/** Enlaces permitidos: los mismos que acepta la tienda (https o ruta del sitio). */
export const isAllowedHref = (url: string) => /^(https?:\/\/|\/(?!\/))\S*$/.test(url);

/** Solo lo que el blog sabe mostrar: lo demás ni se puede escribir ni sobrevive al pegar. */
export const blogExtensions = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    hardBreak: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    link: { openOnClick: false, isAllowedUri: (url) => isAllowedHref(url) },
  }),
  TableKit.configure({ table: { resizable: false } }),
  Markdown,
];
