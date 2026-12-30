import { useRef, useState } from 'react';
import type { ClipboardEvent, DragEvent } from 'react';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';

interface ImageUploadProps {
  value: string;
  onChange: (url: string) => void;
  bucket: 'product-images' | 'banners';
  label?: string;
  aspect?: 'square' | 'wide' | 'banner' | 'banner-mobile' | 'logo' | 'collection';
}

const MAX_INPUT_BYTES = 12 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 1.5 * 1024 * 1024;

function imageDimensions(aspect: NonNullable<ImageUploadProps['aspect']>) {
  switch (aspect) {
    case 'banner': return { width: 1920, height: 600 };
    case 'banner-mobile': return { width: 1080, height: 1350 };
    case 'square': return { width: 1600, height: 1600 };
    case 'logo': return { width: 1600, height: 600 };
    case 'collection': return { width: 1600, height: 1000 };
    default: return { width: 1600, height: 1200 };
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be decoded. Please use JPG, PNG or WebP.')); };
    image.src = url;
  });
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Your browser could not compress this image. Try another image or browser.'));
      } else if (blob.type !== 'image/webp') {
        reject(new Error('This browser does not support WebP image export. Please use a modern browser.'));
      } else {
        resolve(blob);
      }
    }, 'image/webp', quality);
  });
}

async function compressImage(file: File, aspect: NonNullable<ImageUploadProps['aspect']>): Promise<Blob> {
  const image = await loadImage(file);
  if (image.naturalWidth * image.naturalHeight > 40_000_000) {
    throw new Error('Image dimensions are too large. Please resize it before uploading.');
  }
  const bounds = imageDimensions(aspect);
  const scale = Math.min(1, bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
  let width = Math.max(1, Math.round(image.naturalWidth * scale));
  let height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image compression is not supported in this browser.');

  for (let attempt = 0; attempt < 7; attempt += 1) {
    canvas.width = width;
    canvas.height = height;
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const quality = [0.84, 0.80, 0.76, 0.72, 0.68, 0.65, 0.62][attempt];
    const blob = await canvasBlob(canvas, quality);
    if (blob.size <= MAX_OUTPUT_BYTES) return blob;
    width = Math.max(1, Math.round(width * 0.88));
    height = Math.max(1, Math.round(height * 0.88));
  }
  throw new Error('Image is still too large after compression. Please choose a smaller image.');
}

export default function ImageUpload({ value, onChange, bucket, label = 'Image', aspect = 'wide' }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const aspectClass = aspect === 'square' ? 'aspect-square' : aspect === 'banner' ? 'aspect-[16/5]' : aspect === 'banner-mobile' ? 'aspect-[4/5]' : aspect === 'logo' ? 'aspect-[10/3]' : aspect === 'collection' ? 'aspect-[16/10]' : 'aspect-[4/3]';
  const imageFitClass = aspect === 'logo' ? 'object-contain p-3' : 'object-cover';
  const recommendation = aspect === 'square' ? 'Recommended: 1200 × 1200 px (1:1 square).' : aspect === 'banner' ? 'Recommended: 1920 × 600 px (16:5 desktop banner).' : aspect === 'banner-mobile' ? 'Recommended: 1080 × 1350 px (4:5 mobile banner).' : aspect === 'logo' ? 'Recommended: 600 × 180 px (transparent PNG/WebP).' : aspect === 'collection' ? 'Recommended: 1200 × 750 px (16:10 landscape).' : 'Recommended: 1200 × 900 px (4:3 landscape).';

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_INPUT_BYTES) {
      toast.error('Choose an image smaller than 12 MB. It will be compressed automatically.');
      return;
    }

    setUploading(true);
    try {
      const compressed = await compressImage(file, aspect);
      const path = `${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage.from(bucket).upload(path, compressed, {
        cacheControl: '31536000',
        upsert: false,
        contentType: 'image/webp',
      });
      if (error) throw error;
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      if (!data.publicUrl) throw new Error('Upload succeeded but no public URL was returned.');
      onChange(data.publicUrl);
      toast.success(`Image optimized and uploaded (${Math.round(compressed.size / 1024)} KB).`);
    } catch (error: any) {
      toast.error(error?.message || 'Image upload failed. Check Storage bucket permissions.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    const file = Array.from(event.dataTransfer.files).find((item) => item.type.startsWith('image/'));
    if (file) void handleFile(file);
    else toast.error('Drop a JPG, PNG or WebP image here.');
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    if (uploading) return;
    const imageItem = Array.from(event.clipboardData.items).find((item) => item.kind === 'file' && item.type.startsWith('image/'));
    const file = imageItem?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void handleFile(file);
  };

  return (
    <div>
      <span className="admin-label">{label}</span>
      <p className="mb-2 text-[0.65rem] leading-relaxed text-secondary-text">{recommendation} Images are automatically resized and converted to WebP (max 1.5 MB) before upload.</p>
      <div
        tabIndex={0}
        onDragEnter={(event) => { event.preventDefault(); if (!uploading) setIsDragging(true); }}
        onDragOver={(event) => { event.preventDefault(); if (!uploading) setIsDragging(true); }}
        onDragLeave={(event) => { event.preventDefault(); if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false); }}
        onDrop={handleDrop}
        onPaste={handlePaste}
        aria-label={`${label}: drop an image, or focus this area and paste an image`}
        className={`relative rounded-xl outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-burgundy focus-visible:ring-offset-2 ${isDragging ? 'ring-2 ring-burgundy ring-offset-2' : ''}`}
      >
        <div className={`relative overflow-hidden rounded-xl border border-dashed ${isDragging ? 'border-burgundy bg-blush/40' : 'border-subtle-border bg-[#FBF8F5]'} ${aspectClass}`}>
          {isDragging && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/85 text-sm font-semibold text-burgundy">
              Drop image to upload
            </div>
          )}
          {value ? (
            <>
              <img src={value} alt="Preview" className={`h-full w-full ${imageFitClass}`} />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-ink/70 to-transparent p-2.5">
                <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="rounded-md bg-white/95 px-2.5 py-1.5 text-[0.68rem] font-semibold text-ink shadow-sm hover:bg-white disabled:opacity-50">Replace</button>
                <button type="button" onClick={() => onChange('')} disabled={uploading} className="grid h-8 w-8 place-items-center rounded-md bg-white/95 text-red-700 shadow-sm hover:bg-white disabled:opacity-50" aria-label="Remove image"><Trash2 size={14} /></button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-secondary-text transition-colors hover:bg-blush/30 disabled:opacity-60">
              {uploading ? <Loader2 size={24} className="animate-spin text-burgundy" /> : <ImagePlus size={24} className="text-burgundy/70" />}
              <span className="text-xs font-semibold">{uploading ? 'Compressing and uploading…' : 'Click to upload, drag & drop, or paste'}</span>
              <span className="text-[0.65rem]">JPG, PNG or WebP · max source 12 MB</span>
            </button>
          )}
        </div>
      </div>
      <p className="mt-1 text-[0.62rem] text-secondary-text">Tip: Copy an image, click this upload area, then press Ctrl+V (or Paste on your device).</p>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void handleFile(event.target.files?.[0])} />
    </div>
  );
}
