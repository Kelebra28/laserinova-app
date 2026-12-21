import { UserRound, Phone, MessageCircle } from 'lucide-react';
import { parseContactsMessage } from '@/lib/whatsapp-rich-messages';

type Props = { content: string | null };

/** Contacto(s) que compartió el cliente: nombre, teléfonos y botones para llamar o escribir. */
export default function SharedContactCard({ content }: Props) {
  const contacts = parseContactsMessage(content);
  if (contacts.length === 0) return <p className="break-words whitespace-pre-wrap">{content}</p>;

  return (
    <div className="flex flex-col gap-2 min-w-[220px] max-w-[300px] mb-1">
      {contacts.map((c, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3 bg-black/20 p-2.5 rounded-xl">
            <div className="w-10 h-10 rounded-full bg-white/10 text-white/70 flex items-center justify-center shrink-0">
              <UserRound size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-medium break-words">{c.name}</div>
              {c.phones.map((p) => <div key={p.digits} className="text-[12px] text-white/60">{p.label}</div>)}
            </div>
          </div>
          {c.phones[0] && (
            <div className="flex gap-1.5">
              <a href={`tel:+${c.phones[0].digits}`} className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-black/20 hover:bg-black/30 transition-colors py-1.5 text-[12px] font-medium">
                <Phone size={14} /> Llamar
              </a>
              <a href={`https://wa.me/${c.phones[0].digits}`} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-black/20 hover:bg-black/30 transition-colors py-1.5 text-[12px] font-medium">
                <MessageCircle size={14} /> WhatsApp
              </a>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
