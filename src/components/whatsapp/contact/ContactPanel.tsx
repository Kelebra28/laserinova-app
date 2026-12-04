'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { STATUS_STYLES } from '@/components/quotes/statusStyles';
import { formatPhone } from '@/lib/pending-summary';
import { dialNumber, telLink, vCard, whatsAppLink } from '@/lib/phone-links';
import { getContactProfileAction, type ContactProfile } from '@/server/actions/whatsapp-contact.actions';
import ContactActions from './ContactActions';

type Props = { contact: { id: string; name: string | null; phone: string }; avatar: ReactNode; onClose: () => void };

const money = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

export default function ContactPanel({ contact, avatar, onClose }: Props) {
  const [profile, setProfile] = useState<ContactProfile | null>(null);
  const [failed, setFailed] = useState(false);
  const name = contact.name || formatPhone(contact.phone);

  useEffect(() => {
    let cancelled = false;
    getContactProfileAction(contact.id)
      .then((data) => { if (!cancelled) setProfile(data); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [contact.id]);

  const copy = () =>
    navigator.clipboard.writeText(dialNumber(contact.phone)).then(
      () => toast.success('Número copiado'),
      () => toast.error('No se pudo copiar'),
    );

  const save = () => {
    const url = URL.createObjectURL(new Blob([vCard(name, contact.phone)], { type: 'text/vcard' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/[^\p{L}\p{N} ]/gu, '').trim() || 'contacto'}.vcf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <aside className="h-full w-full max-w-sm overflow-y-auto border-l border-[#222d34] bg-[#111b21] p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full p-1.5 text-[#8696a0] hover:bg-[#202c33] hover:text-[#e9edef]"><X size={20} /></button>
        </div>
        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          {avatar}
          <h2 className="text-lg font-semibold text-[#e9edef] break-words">{name}</h2>
          <a href={telLink(contact.phone)} className="select-all text-xl text-[#e9edef] hover:underline">{formatPhone(contact.phone)}</a>
        </div>

        <ContactActions callHref={telLink(contact.phone)} chatHref={whatsAppLink(contact.phone)} onCopy={copy} onSave={save} />

        {!profile && !failed && <Loader2 size={20} className="mx-auto mt-8 animate-spin text-[#8696a0]" />}
        {failed && <p className="mt-6 text-sm text-red-400">No se pudieron cargar los datos del cliente.</p>}

        {profile?.client && (
          <section className="mt-6">
            <h3 className="mb-2 text-xs font-semibold uppercase text-[#8696a0]">Cliente</h3>
            <Link href={`/dashboard/clients/${profile.client.id}`} className="block rounded-xl bg-[#202c33] px-3 py-2.5 hover:bg-[#2a3942]">
              <p className="text-sm font-medium text-[#e9edef]">{profile.client.name}</p>
              {[profile.client.company, profile.client.email, profile.client.phone].filter(Boolean).map((line) => (
                <p key={line} className="text-xs text-[#8696a0]">{line}</p>
              ))}
            </Link>
          </section>
        )}

        {profile && (
          <section className="mt-6">
            <h3 className="mb-2 text-xs font-semibold uppercase text-[#8696a0]">Cotizaciones</h3>
            {profile.quotes.length === 0 && <p className="text-sm text-[#8696a0]">Todavía no tiene cotizaciones.</p>}
            <ul className="space-y-2">
              {profile.quotes.map((q) => (
                <li key={q.id}>
                  <Link href={`/dashboard/quotes/${q.id}`} className="block rounded-xl bg-[#202c33] px-3 py-2.5 hover:bg-[#2a3942]">
                    <p className="flex justify-between gap-2 text-sm text-[#e9edef]"><span>{q.folio}</span><span>{money(q.total)}</span></p>
                    <p className="flex justify-between gap-2 text-xs text-[#8696a0]"><span className="truncate">{q.project}</span><span>{STATUS_STYLES[q.status]?.label ?? q.status}</span></p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
