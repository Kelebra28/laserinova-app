import type { RichText } from "@/types/blog";

export default function RichTextView({ text }: { text: RichText }) {
  if (typeof text === "string") return <>{text}</>;
  return (
    <>
      {text.map((part, i) => {
        if (typeof part === "string") return part;
        if ("strong" in part) return <strong key={i}>{part.strong}</strong>;
        if ("em" in part) return <em key={i}>{part.em}</em>;
        return <span key={i} className="underline">{part.link}</span>;
      })}
    </>
  );
}
