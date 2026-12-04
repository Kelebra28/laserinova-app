import type { Block, Inline, RichText, Section } from "@/types/blog";

/**
 * Markdown sencillo → secciones y bloques que lee la tienda. Nunca produce HTML.
 * "## " abre una sección; lo escrito antes del primero va en una sección sin encabezado.
 */
const TOKEN = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((?:https?:\/\/|\/(?!\/))[^\s)]*\))/g;

export function parseInline(text: string): RichText {
  const parts: Inline[] = text.split(TOKEN).filter(Boolean).map((part) => {
    const link = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/(?!\/))[^\s)]*)\)$/);
    if (link) return { link: link[1], href: link[2] };
    if (/^\*\*[^*]+\*\*$/.test(part)) return { strong: part.slice(2, -2) };
    if (/^\*[^*]+\*$/.test(part)) return { em: part.slice(1, -1) };
    return part;
  });
  return parts.every((p) => typeof p === "string") ? parts.join("") : parts;
}

const cells = (line: string) => line.replace(/^\||\|$/g, "").split("|").map((c) => parseInline(c.trim()));

function toBlock(lines: string[]): Block {
  if (lines.every((l) => l.startsWith("- "))) return { type: "ul", items: lines.map((l) => parseInline(l.slice(2))) };
  if (lines.every((l) => /^\d+\. /.test(l))) return { type: "ol", items: lines.map((l) => parseInline(l.replace(/^\d+\. /, ""))) };
  if (lines.length > 1 && lines.every((l) => l.startsWith("|")) && /^\|[\s:|-]+$/.test(lines[1])) {
    return { type: "table", head: cells(lines[0]), rows: lines.slice(2).map(cells) };
  }
  return { type: "p", text: parseInline(lines.join(" ")) };
}

const anchor = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "seccion";

export function markdownToSections(markdown: string): Section[] {
  const sections: Section[] = [];
  const used = new Map<string, number>();
  let lines: string[] = [];

  const current = () => {
    if (!sections.length) sections.push({ id: "introduccion", heading: "", body: [] });
    return sections[sections.length - 1];
  };
  const flush = () => {
    if (lines.length) current().body.push(toBlock(lines));
    lines = [];
  };
  const kind = (l: string) => (l.startsWith("- ") ? "ul" : /^\d+\. /.test(l) ? "ol" : l.startsWith("|") ? "table" : "p");

  for (const raw of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const heading = line.match(/^(#{2,3}) (.+)$/);
    if (!line) flush();
    else if (heading) {
      flush();
      if (heading[1] === "###") current().body.push({ type: "h3", text: heading[2] });
      else {
        const base = anchor(heading[2]);
        const n = (used.get(base) ?? 0) + 1;
        used.set(base, n);
        sections.push({ id: n > 1 ? `${base}-${n}` : base, heading: heading[2], body: [] });
      }
    } else {
      if (lines.length && kind(lines[0]) !== kind(line)) flush();
      lines.push(line);
    }
  }
  flush();
  return sections;
}
