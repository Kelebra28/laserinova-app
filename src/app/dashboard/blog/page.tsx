export const dynamic = "force-dynamic";

import { requireAdminPage } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import BlogClient from "@/components/blog/BlogClient";
import { toBlogPostItem } from "@/lib/blog-item";

export const metadata = { title: "Blog de la tienda | CRM Laser Inova" };

export default async function BlogPage() {
  await requireAdminPage();
  const rows = await prisma.blogPost.findMany({ where: { active: true }, orderBy: { updatedAt: "desc" } });
  return <BlogClient posts={rows.map((row) => toBlogPostItem(row))} />;
}
