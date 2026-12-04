import RichTextView from "../atoms/RichTextView";
import type { Block } from "@/types/blog";

export default function BlockView({ block }: { block: Block }) {
  if (block.type === "p") return <p><RichTextView text={block.text} /></p>;
  if (block.type === "h3") return <h3 className="font-bold text-gray-900">{block.text}</h3>;
  if (block.type === "table") {
    return (
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr>{block.head.map((c, i) => <th key={i} className="border border-gray-200 bg-gray-50 p-2"><RichTextView text={c} /></th>)}</tr>
        </thead>
        <tbody>
          {block.rows.map((row, r) => (
            <tr key={r}>{row.map((c, i) => <td key={i} className="border border-gray-200 p-2"><RichTextView text={c} /></td>)}</tr>
          ))}
        </tbody>
      </table>
    );
  }
  const List = block.type;
  return (
    <List className={`pl-5 ${block.type === "ul" ? "list-disc" : "list-decimal"}`}>
      {block.items.map((item, i) => <li key={i}><RichTextView text={item} /></li>)}
    </List>
  );
}
