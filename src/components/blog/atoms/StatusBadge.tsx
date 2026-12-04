import { BLOG_STATUS, type BlogStatus } from "@/constants/blog.constants";

export default function StatusBadge({ status }: { status: BlogStatus }) {
  const published = status === BLOG_STATUS.PUBLISHED;
  const label = published ? "Publicado" : status === BLOG_STATUS.SCHEDULED ? "Programado" : "Borrador";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${published ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${published ? "bg-emerald-500" : "bg-gray-400"}`} />
      {label}
    </span>
  );
}
