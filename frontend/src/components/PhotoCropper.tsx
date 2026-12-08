import { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";

/** Square crop dialog. Returns a 600×600 JPEG blob. */
export function PhotoCropper({ src, onCancel, onDone }: { src: string; onCancel: () => void; onDone: (blob: Blob) => void }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);

  async function confirm() {
    if (!area) return;
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 600;
    canvas.getContext("2d")!.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, 600, 600);
    canvas.toBlob((b) => b && onDone(b), "image/jpeg", 0.9);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-surface/70 p-4" role="dialog" aria-modal>
      <div className="card flex w-full max-w-md flex-col gap-4 p-5">
        <div className="flex items-center justify-between border-b border-outline-subtle pb-3">
          <h2 className="font-headline text-headline-md">Crop photo</h2>
          <span className="eyebrow">1:1</span>
        </div>
        <div className="relative h-80 w-full overflow-hidden rounded-sm bg-dark-surface">
          <Cropper image={src} crop={crop} zoom={zoom} aspect={1} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onComplete} />
        </div>
        <label className="flex items-center gap-3">
          <span className="eyebrow">Zoom</span>
          <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-primary" />
        </label>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn-green" onClick={confirm}>Use photo</button>
        </div>
      </div>
    </div>
  );
}
