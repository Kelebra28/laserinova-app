import { ImagePlus, Loader2 } from "lucide-react";
import ActionButton from "@/components/ui/atoms/ActionButton";
import { UI } from "@/constants/ui.constants";

type Props = { value: string; uploading: boolean; onFile: (file: File) => void; onRemove: () => void };

export default function CoverDropzone({ value, uploading, onFile, onRemove }: Props) {
  return (
    <div className="space-y-1">
      <span className={UI.label}>Portada</span>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) onFile(file);
        }}
        className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border-2 border-dashed border-gray-200 text-gray-500 focus-within:border-gray-900 hover:border-gray-400"
      >
        {uploading ? (
          <Loader2 className="h-6 w-6 animate-spin" />
        ) : value ? (
          <img src={value} alt="" className="max-h-56 w-full object-cover" />
        ) : (
          <>
            <ImagePlus className="h-6 w-6" />
            <span className="text-xs font-bold">Arrastra una imagen o haz clic</span>
            <span className={UI.hint}>Horizontal, máximo 4 MB</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          disabled={uploading}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = "";
          }}
        />
      </label>
      {value && !uploading && <ActionButton tone="danger" onClick={onRemove}>Quitar portada</ActionButton>}
    </div>
  );
}
