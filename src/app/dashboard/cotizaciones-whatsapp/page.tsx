import { requireAuth } from '@/lib/auth';
import WhatsAppQuotesBoard from '@/components/whatsapp/quotes/WhatsAppQuotesBoard';
import { getWhatsAppQuotes } from '@/server/services/whatsapp-quotes.service';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cotizaciones WhatsApp | Laser Inova CRM' };

export default async function WhatsAppQuotesPage() {
  await requireAuth();
  const rows = await getWhatsAppQuotes();
  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <h1 className="mb-1 text-xl font-semibold text-gray-900">Cotizaciones de WhatsApp</h1>
      <p className="mb-5 text-sm text-gray-500">Lo que han pedido por chat y en qué va cada una.</p>
      <WhatsAppQuotesBoard rows={rows} now={new Date()} />
    </div>
  );
}
