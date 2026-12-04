import type { ReactNode } from "react";

type Props = { header: ReactNode; aside: ReactNode; children: ReactNode };

/** Encabezado a todo lo ancho, lienzo al centro y panel lateral. */
export default function EditorLayout({ header, aside, children }: Props) {
  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
      {header}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <main className="min-w-0 space-y-4">{children}</main>
        <aside className="space-y-4">{aside}</aside>
      </div>
    </div>
  );
}
