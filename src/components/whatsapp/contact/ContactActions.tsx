import { Copy, MessageCircle, Phone, UserPlus } from 'lucide-react';

const ACTION = 'flex flex-col items-center gap-1.5 rounded-xl bg-[#202c33] px-2 py-3 text-[11px] font-medium text-[#e9edef] hover:bg-[#2a3942] transition-colors';

type Props = { callHref: string; chatHref: string; onCopy: () => void; onSave: () => void };

export default function ContactActions({ callHref, chatHref, onCopy, onSave }: Props) {
  return (
    <div className="grid grid-cols-4 gap-2">
      <a href={callHref} className={ACTION}><Phone size={18} className="text-[#00a884]" />Llamar</a>
      <a href={chatHref} target="_blank" rel="noopener noreferrer" className={ACTION}><MessageCircle size={18} className="text-[#00a884]" />WhatsApp</a>
      <button type="button" onClick={onCopy} className={ACTION}><Copy size={18} className="text-[#8696a0]" />Copiar</button>
      <button type="button" onClick={onSave} className={ACTION}><UserPlus size={18} className="text-[#8696a0]" />Guardar</button>
    </div>
  );
}
