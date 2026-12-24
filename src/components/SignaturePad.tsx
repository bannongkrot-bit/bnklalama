import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, Save, Sparkles, Upload } from 'lucide-react';
import { loadSignatureImageToPng, removeWhiteBackgroundFromDataUrl } from '../utils/image';

interface SignaturePadProps {
  title: string;
  helperText: string;
  value: string;
  onChange: (dataUrl: string) => void;
  onLoadSaved: () => void;
  onSaveSignature: () => void;
  saveLabel: string;
  loadLabel: string;
  hasSavedSignature: boolean;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  title,
  helperText,
  value,
  onChange,
  onLoadSaved,
  onSaveSignature,
  saveLabel,
  loadLabel,
  hasSavedSignature,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [uploadError, setUploadError] = useState('');
  const [processingImg, setProcessingImg] = useState(false);

  const setupCanvasContext = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#1e1b4b';
    return ctx;
  }, []);

  // Draw external value onto canvas when value changes (e.g. loading saved/uploaded signature or clearing)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupCanvasContext();
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!value) {
      hasStrokeRef.current = false;
      return;
    }

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      hasStrokeRef.current = true;
    };
    img.src = value;
  }, [value, setupCanvasContext]);

  const getPointerPosition = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = setupCanvasContext();
    if (!ctx || !canvasRef.current) return;
    setUploadError('');
    canvasRef.current.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = getPointerPosition(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = setupCanvasContext();
    if (!ctx) return;
    const pos = getPointerPosition(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    hasStrokeRef.current = true;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    drawingRef.current = false;
    try {
      canvasRef.current.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
    if (hasStrokeRef.current) {
      onChange(canvasRef.current.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasStrokeRef.current = false;
    setUploadError('');
    onChange('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setProcessingImg(true);
    try {
      const pngDataUrl = await loadSignatureImageToPng(file);
      onChange(pngDataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดภาพลายเซ็นได้');
    } finally {
      setProcessingImg(false);
    }
  };

  const handleRemoveWhiteBg = async () => {
    if (!value || processingImg) return;
    setUploadError('');
    setProcessingImg(true);
    try {
      const cleaned = await removeWhiteBackgroundFromDataUrl(value);
      onChange(cleaned);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'ตัดพื้นหลังสีขาวไม่สำเร็จ');
    } finally {
      setProcessingImg(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h4 className="text-sm font-semibold text-[#3b2847]">{title}</h4>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={processingImg}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e6b8cc] bg-white text-[#c73e73] hover:bg-[#fff0f6] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            {processingImg ? 'กำลังประมวลผล...' : 'เพิ่มภาพลายเซ็น'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            className="hidden"
            onChange={handleFileUpload}
          />
          {value && (
            <button
              type="button"
              disabled={processingImg}
              onClick={handleRemoveWhiteBg}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#dfd6e8] bg-white text-[#6b5ec2] hover:bg-[#f7f5ff] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="ช่วยตัดพื้นหลังกระดาษสีขาวจากรูปถ่ายลายเซ็นให้อัตโนมัติ"
            >
              <Sparkles className="w-3.5 h-3.5" />
              ตัดพื้นขาว
            </button>
          )}
          <button
            type="button"
            onClick={onLoadSaved}
            disabled={!hasSavedSignature}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] hover:bg-[#fff3f8] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {loadLabel}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#dfd6e8] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            ล้างลายเซ็น
          </button>
          <button
            type="button"
            onClick={onSaveSignature}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1d8f6e] text-white hover:bg-[#15755a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saveLabel}
          </button>
        </div>
      </div>

      <div className="relative rounded-lg border border-dashed border-[#c9b9d9] bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={150}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-[140px] touch-none cursor-crosshair block"
          aria-label={title}
        />
        {!value && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-[#9b8dae]">
            วาดลายเซ็นที่นี่ด้วยเมาส์หรือปลายนิ้ว หรือกด “เพิ่มภาพลายเซ็น” เพื่ออัปโหลดรูปจากเครื่อง
          </div>
        )}
      </div>

      {uploadError && (
        <p className="mt-2 text-xs text-rose-700 font-medium">{uploadError}</p>
      )}
      <p className="mt-2 text-xs text-[#766181]">{helperText}</p>
    </div>
  );
};
