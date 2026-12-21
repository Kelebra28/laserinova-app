import { MapPin, ExternalLink } from 'lucide-react';
import { parseLocationMessage } from '@/lib/whatsapp-rich-messages';

type Props = { content: string | null; mapUrl: string | null };

/** Ubicación que compartió el cliente, con botón para abrirla en Google Maps. */
export default function SharedLocationCard({ content, mapUrl }: Props) {
  const { name, address } = parseLocationMessage(content);
  return (
    <div className="flex flex-col gap-1.5 min-w-[220px] max-w-[300px] mb-1">
      <div className="flex items-start gap-3 bg-black/20 p-2.5 rounded-xl">
        <div className="w-10 h-10 rounded-lg bg-red-500/20 text-red-300 flex items-center justify-center shrink-0">
          <MapPin size={20} />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium break-words">{name || 'Ubicación compartida'}</div>
          {address && <div className="text-[12px] text-white/60 break-words">{address}</div>}
        </div>
      </div>
      {mapUrl && (
        <a href={mapUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-black/20 hover:bg-black/30 transition-colors py-1.5 text-[12px] font-medium">
          <ExternalLink size={14} /> Abrir en Google Maps
        </a>
      )}
    </div>
  );
}
