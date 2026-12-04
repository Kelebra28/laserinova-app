import type { Editor } from "@tiptap/react";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Redo2, Table, Undo2 } from "lucide-react";
import ToolButton from "../atoms/ToolButton";
import ActionButton from "@/components/ui/atoms/ActionButton";

type State = Record<"h2" | "h3" | "bold" | "italic" | "ul" | "ol" | "link" | "table" | "canUndo" | "canRedo", boolean>;
type Props = { editor: Editor; state: State; onLink: () => void };

export default function EditorMenu({ editor, state, onLink }: Props) {
  const run = () => editor.chain().focus();
  const divider = <span className="mx-1 h-5 w-px bg-gray-200" />;
  const tableActions = [
    { label: "+ Fila", onClick: () => run().addRowAfter().run() },
    { label: "+ Columna", onClick: () => run().addColumnAfter().run() },
    { label: "Quitar fila", onClick: () => run().deleteRow().run() },
    { label: "Quitar columna", onClick: () => run().deleteColumn().run() },
    { label: "Quitar tabla", onClick: () => run().deleteTable().run() },
  ];

  return (
    <div className="sticky top-32 z-[5] rounded-t-xl border-b border-gray-200 bg-gray-50 p-1.5">
      <div className="flex flex-wrap items-center gap-0.5">
        <ToolButton label="Subtítulo" icon={Heading2} active={state.h2} onClick={() => run().toggleHeading({ level: 2 }).run()} />
        <ToolButton label="Subtítulo menor" icon={Heading3} active={state.h3} onClick={() => run().toggleHeading({ level: 3 }).run()} />
        {divider}
        <ToolButton label="Negrita" icon={Bold} active={state.bold} onClick={() => run().toggleBold().run()} />
        <ToolButton label="Cursiva" icon={Italic} active={state.italic} onClick={() => run().toggleItalic().run()} />
        <ToolButton label="Enlace" icon={Link2} active={state.link} onClick={onLink} />
        {divider}
        <ToolButton label="Lista" icon={List} active={state.ul} onClick={() => run().toggleBulletList().run()} />
        <ToolButton label="Lista numerada" icon={ListOrdered} active={state.ol} onClick={() => run().toggleOrderedList().run()} />
        <ToolButton label="Insertar tabla" icon={Table} disabled={state.table} onClick={() => run().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()} />
        {divider}
        <ToolButton label="Deshacer" icon={Undo2} disabled={!state.canUndo} onClick={() => run().undo().run()} />
        <ToolButton label="Rehacer" icon={Redo2} disabled={!state.canRedo} onClick={() => run().redo().run()} />
      </div>
      {state.table && (
        <div className="mt-1 flex flex-wrap gap-1">
          {tableActions.map((a) => <ActionButton key={a.label} tone="secondary" onClick={a.onClick}>{a.label}</ActionButton>)}
        </div>
      )}
    </div>
  );
}
