"use client";

import ConfirmationModal from "@/components/ui/ConfirmationModal";
import PostEditor from "./organisms/PostEditor";
import PostList from "./organisms/PostList";
import { useBlogPosts } from "@/hooks/useBlogPosts";
import type { BlogPostItem } from "@/types/blog";

export default function BlogClient({ posts }: { posts: BlogPostItem[] }) {
  const blog = useBlogPosts(posts);
  return (
    <>
      {blog.editing ? (
        <PostEditor key={blog.editing.id ?? "new"} initial={blog.editing.values} saving={blog.pending} onSave={blog.save} onBack={blog.close} />
      ) : (
        <PostList posts={blog.visible} counts={blog.counts} filter={blog.filter} query={blog.query} onFilter={blog.setFilter} onQuery={blog.setQuery} onNew={blog.create} onEdit={blog.edit} onDelete={blog.setToDelete} />
      )}
      <ConfirmationModal
        isOpen={!!blog.toDelete}
        onClose={() => blog.setToDelete(null)}
        onConfirm={blog.remove}
        title="Eliminar artículo"
        message={`"${blog.toDelete?.title ?? ""}" dejará de verse en el CRM y en la tienda.`}
        confirmText="Eliminar"
        isLoading={blog.pending}
      />
    </>
  );
}
