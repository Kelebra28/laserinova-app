import { Plus, Search } from "lucide-react";
import SummaryCards from "../molecules/SummaryCards";
import ActionButton from "@/components/ui/atoms/ActionButton";
import SegmentedControl from "@/components/ui/atoms/SegmentedControl";
import PostRow from "../molecules/PostRow";
import { BLOG_FILTERS, type BlogFilter } from "@/constants/blog.constants";
import { UI } from "@/constants/ui.constants";
import type { BlogPostItem } from "@/types/blog";

type Props = {
  posts: BlogPostItem[];
  counts: Record<BlogFilter, number>;
  filter: BlogFilter;
  query: string;
  onFilter: (f: BlogFilter) => void;
  onQuery: (q: string) => void;
  onNew: () => void;
  onEdit: (p: BlogPostItem) => void;
  onDelete: (p: BlogPostItem) => void;
};

export default function PostList({ posts, counts, filter, query, onFilter, onQuery, onNew, onEdit, onDelete }: Props) {
  return (
    <div className={`${UI.page} space-y-5`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={UI.title}>Blog de la <span className="text-red-600">tienda</span></h1>
          <p className="text-sm text-gray-500">Lo publicado aparece en la tienda en unos minutos.</p>
        </div>
        <ActionButton onClick={onNew}><Plus className="h-4 w-4" />Nuevo artículo</ActionButton>
      </div>
      <SummaryCards counts={counts} selected={filter} onSelect={onFilter} />
      {counts.ALL === 0 ? (
        <div className={`${UI.card} flex flex-col items-center gap-3 p-10 text-center`}>
          <p className="text-sm font-bold text-gray-900">Escribe tu primer artículo</p>
          <p className="text-xs text-gray-500">Puedes guardarlo como borrador y publicarlo cuando esté listo.</p>
          <ActionButton onClick={onNew}>Empezar</ActionButton>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl value={filter} onChange={onFilter} options={BLOG_FILTERS} label="Estado" />
            <label className="relative min-w-48 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input type="search" aria-label="Buscar artículo" placeholder="Buscar por título" value={query} onChange={(e) => onQuery(e.target.value)} className={`${UI.control} pl-9`} />
            </label>
          </div>
          {posts.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">Nada coincide con el filtro.</p>
          ) : (
            <ul className={`${UI.card} divide-y divide-gray-100 overflow-hidden`}>
              {posts.map((p) => <PostRow key={p.id} post={p} onEdit={() => onEdit(p)} onDelete={() => onDelete(p)} />)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
