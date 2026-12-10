import React, { useRef, useState } from 'react';
import { Upload, Camera, Link as LinkIcon, AlertCircle, CheckCircle2, Image as ImageIcon, Loader2 } from 'lucide-react';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (newValue: string) => void;
  shape?: 'square' | 'circle';
  maxSizePx?: number;
  fallbackUrl?: string;
  placeholder?: string;
  accentColor?: 'indigo' | 'purple';
  compact?: boolean;
}

const DEFAULT_FALLBACK =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&auto=format&fit=crop&q=80';

function estimateDataUrlKb(dataUrl: string): number {
  if (!dataUrl.startsWith('data:')) return 0;
  const base64Part = dataUrl.split(',')[1] || '';
  return Math.round((base64Part.length * 3) / 4 / 1024);
}

async function compressImageFile(file: File, maxSizePx: number): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('El archivo seleccionado no es una imagen válida (JPG, PNG, WEBP, etc.).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('La imagen supera el límite de 15 MB. Elige un archivo más liviano.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen seleccionado.'));
    reader.readAsDataURL(file);
  });

  // For small SVG or tiny images (< 40KB), keep directly
  if (file.type === 'image/svg+xml' || file.size <= 40 * 1024) {
    return rawDataUrl;
  }

  return await new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxSizePx || height > maxSizePx) {
          if (width >= height) {
            height = Math.round((height * maxSizePx) / width);
            width = maxSizePx;
          } else {
            width = Math.round((width * maxSizePx) / height);
            height = maxSizePx;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        // Fill white background for JPEG transparency safety unless PNG/WebP
        const isTransparentType = file.type === 'image/png' || file.type === 'image/webp';
        if (!isTransparentType) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Try WebP first; fallback to JPEG if browser returns PNG (e.g., older Safari)
        let output = canvas.toDataURL('image/webp', 0.82);
        if (!output.startsWith('data:image/webp')) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          output = canvas.toDataURL('image/jpeg', 0.82);
        }

        // If still large (> 180KB), recompress at lower quality
        if (estimateDataUrlKb(output) > 180) {
          output = canvas.toDataURL('image/jpeg', 0.68);
        }

        resolve(output);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('No se pudo procesar la imagen. Intenta con JPG o PNG.'));
    img.src = rawDataUrl;
  });
}

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  label,
  value,
  onChange,
  shape = 'square',
  maxSizePx = 720,
  fallbackUrl = DEFAULT_FALLBACK,
  placeholder = 'https://... o sube una imagen desde tu dispositivo',
  accentColor = 'indigo',
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const isDataUrl = Boolean(value && value.startsWith('data:image/'));
  const sizeKb = isDataUrl ? estimateDataUrlKb(value) : 0;

  const btnAccent =
    accentColor === 'purple'
      ? 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200'
      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200';

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setUploadError(null);
    setIsProcessing(true);
    try {
      const compressed = await compressImageFile(file, maxSizePx);
      onChange(compressed);
    } catch (err: any) {
      setUploadError(err?.message || 'Error al cargar la imagen.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block font-bold text-slate-700 text-xs">{label}</label>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex items-center space-x-1 text-[10px] font-semibold text-slate-500 hover:text-indigo-600 transition cursor-pointer"
        >
          <LinkIcon className="w-3 h-3" />
          <span>{showUrlInput ? 'Ocultar URL' : 'Pegar URL'}</span>
        </button>
      </div>

      {/* Dropzone + Preview + PC/Mobile Action Buttons */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`p-2.5 rounded-2xl border-2 border-dashed transition flex flex-col sm:flex-row items-center gap-3 ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
        }`}
      >
        {/* Preview */}
        <div
          className={`relative shrink-0 overflow-hidden bg-slate-200 border border-slate-300 flex items-center justify-center ${
            shape === 'circle'
              ? 'w-14 h-14 rounded-full'
              : compact
              ? 'w-16 h-16 rounded-xl'
              : 'w-20 h-20 rounded-xl'
          }`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = fallbackUrl;
              }}
            />
          ) : (
            <ImageIcon className="w-6 h-6 text-slate-400" />
          )}
          {isProcessing && (
            <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          )}
        </div>

        {/* Upload Buttons (PC File + Mobile Camera) */}
        <div className="flex-1 w-full space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${btnAccent}`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir de PC / Galería</span>
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
              title="Tomar foto directamente desde la cámara del móvil o webcam"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-600" />
              <span>Cámara</span>
            </button>
          </div>

          <div className="text-[10px] text-slate-500 flex items-center gap-1.5 flex-wrap">
            {isDataUrl ? (
              <span className="inline-flex items-center space-x-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Imagen optimizada ({sizeKb} KB) • Se guarda en Supabase</span>
              </span>
            ) : (
              <span>Arrastra una imagen aquí o elige desde tu PC / celular (JPG, PNG, WEBP).</span>
            )}
          </div>
        </div>

        {/* Hidden Inputs: Gallery/PC & Mobile Camera */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {/* Optional URL input (safe type="text" so Data URLs never fail HTML5 validation) */}
      {(showUrlInput || (!isDataUrl && !value)) && (
        <input
          type="text"
          value={isDataUrl ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isDataUrl ? 'Imagen local cargada (puedes pegar una URL para reemplazarla)' : placeholder}
          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-[11px] bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-900 font-mono"
        />
      )}

      {uploadError && (
        <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center space-x-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}
    </div>
  );
};
