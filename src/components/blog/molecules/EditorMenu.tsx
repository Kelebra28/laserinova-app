import { Fragment, type ReactNode } from "react";
import ToolButton from "../atoms/ToolButton";
import ActionButton from "@/components/ui/atoms/ActionButton";
import type { EditorAction, EditorTool } from "@/types/blog-editor";

type Props = { groups: EditorTool[][]; tableActions: EditorAction[]; children?: ReactNode };

/** Barra de formato: solo pinta los botones que le pasan. */
export default function EditorMenu({ groups, tableActions, children }: Props) {
  return (
    <div className="sticky top-14 z-10 rounded-t-2xl border-b border-violet-100 bg-violet-50/95 p-2 backdrop-blur">
      <div className="flex flex-wrap items-center gap-0.5">
        {groups.map((group, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="mx-1 h-5 w-px bg-gray-200" />}
            {group.map((tool) => <ToolButton key={tool.label} {...tool} />)}
          </Fragment>
        ))}
      </div>
      {tableActions.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {tableActions.map((a) => <ActionButton key={a.label} tone="secondary" onClick={a.onClick}>{a.label}</ActionButton>)}
        </div>
      )}
      {children}
    </div>
  );
}
