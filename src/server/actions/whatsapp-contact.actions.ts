'use server';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type ContactProfile = {
  client: { id: string; name: string; company: string | null; email: string | null; phone: string | null } | null;
  quotes: { id: string; folio: string; project: string; status: string; total: number; createdAt: Date }[];
};

/** Datos del panel de contacto: cliente ligado y sus últimas cotizaciones. */
export async function getContactProfileAction(contactId: string): Promise<ContactProfile> {
  await requireAuth();
  const contact = await prisma.whatsAppContact.findUnique({
    where: { id: contactId },
    select: {
      client: { select: { id: true, name: true, company: true, email: true, phone: true } },
      quotes: {
        where: { active: true },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, folio: true, project: true, status: true, total: true, createdAt: true },
      },
    },
  });
  return { client: contact?.client ?? null, quotes: contact?.quotes ?? [] };
}
