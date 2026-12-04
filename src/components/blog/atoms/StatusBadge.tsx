import { BLOG_STATUS_LABEL, BLOG_TONES, type BlogStatus } from "@/constants/blog.constants";

export default function StatusBadge({ status }: { status: BlogStatus }) {
  const tone = BLOG_TONES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${tone.soft}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      {BLOG_STATUS_LABEL[status]}
    </span>
  );
}
