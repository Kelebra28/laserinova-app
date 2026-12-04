import { ImageIcon, Pencil, Trash2 } from "lucide-react";
import ActionButton from "@/components/ui/atoms/ActionButton";
import StatusBadge from "../atoms/StatusBadge";
import { formatBlogDate } from "@/lib/blog-format";
import type { BlogPostItem } from "@/types/blog";

type Props = { post: BlogPostItem; onEdit: () => void; onDelete: () => void };

export default function PostRow({ post, onEdit, onDelete }: Props) {
  return (
    <li className="flex items-center gap-3 p-3 hover:bg-gray-50">
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        {post.coverImage ? (
          <img src={post.coverImage} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
        ) : (
          <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-400"><ImageIcon className="h-5 w-5" /></span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-gray-900">{post.title}</span>
          <span className="block truncate text-xs text-gray-500">{post.excerpt || "Sin resumen"}</span>
          <span className="mt-1 flex items-center gap-2 text-[11px] text-gray-400">
            <StatusBadge status={post.status} />
            Editado {formatBlogDate(post.updatedAt)}
          </span>
        </span>
      </button>
      <ActionButton onClick={onEdit}><Pencil className="h-3.5 w-3.5" />Editar</ActionButton>
      <ActionButton tone="danger" onClick={onDelete} aria-label={`Eliminar ${post.title}`}>
        <Trash2 className="h-4 w-4" />
      </ActionButton>
    </li>
  );
}
