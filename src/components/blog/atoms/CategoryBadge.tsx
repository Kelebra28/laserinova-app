import { badgeColor } from "@/lib/blog-format";

export default function CategoryBadge({ name }: { name: string }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeColor(name)}`}>{name}</span>;
}
