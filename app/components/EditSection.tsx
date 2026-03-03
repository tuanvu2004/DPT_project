"use client";

import { useState, useRef, useEffect } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

interface EditSectionProps {
  videoUrl: string;
  onSave: (editedBlob: Blob) => void;
  onCancel: () => void;
}

export default function EditSection({ videoUrl, onSave, onCancel }: EditSectionProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);

  // Filter & Transform states
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [hue, setHue] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Crop states (%)
  const [cropPos, setCropPos] = useState({ x: 10, y: 10 });
  const [cropSize, setCropSize] = useState({ width: 80, height: 80 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  // Processing states
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFFmpegReady, setIsFFmpegReady] = useState(false);

  // Load FFmpeg
  useEffect(() => {
    let mounted = true;

    const loadFFmpeg = async () => {
      try {
        const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";
        const ffmpeg = new FFmpeg();
        ffmpeg.on("log", ({ message }) => console.log("[FFmpeg]", message));

        await ffmpeg.load({
          coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
          wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
        });

        if (mounted) {
          ffmpegRef.current = ffmpeg;
          setIsFFmpegReady(true);
        }
      } catch (err) {
        console.error("FFmpeg load error:", err);
        setError("Không tải được công cụ xử lý video. Vui lòng thử lại.");
      }
    };

    loadFFmpeg();

    return () => {
      mounted = false;
      if (ffmpegRef.current) {
        ffmpegRef.current.terminate?.();
      }
    };
  }, []);

  // Drag crop box
  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!isDragging || !dragStart.current) return;

    const wrapper = videoRef.current?.parentElement;
    if (!wrapper) return;

    const deltaX = ((e.clientX - dragStart.current.x) / wrapper.clientWidth) * 100;
    const deltaY = ((e.clientY - dragStart.current.y) / wrapper.clientHeight) * 100;

    setCropPos((prev) => {
      let newX = prev.x + deltaX;
      let newY = prev.y + deltaY;
      newX = Math.max(0, Math.min(100 - cropSize.width, newX));
      newY = Math.max(0, Math.min(100 - cropSize.height, newY));
      return { x: newX, y: newY };
    });

    dragStart.current = { x: e.clientX, y: e.clientY };
  };

  const onMouseUp = () => {
    setIsDragging(false);
    dragStart.current = null;
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDragging]);

  // Export video with edits using FFmpeg
  const handleSave = async () => {
    if (!isFFmpegReady || !ffmpegRef.current) {
      setError("Công cụ xử lý chưa sẵn sàng");
      return;
    }

    if (!videoRef.current || !videoRef.current.videoWidth) {
      setError("Video chưa load xong");
      return;
    }

    setIsSaving(true);
    setError(null);

    const ffmpeg = ffmpegRef.current;

    try {
      await ffmpeg.deleteFile("input.mp4").catch(() => {});
      await ffmpeg.deleteFile("output.mp4").catch(() => {});

      // Fetch & write input video
      const response = await fetch(videoUrl);
      if (!response.ok) throw new Error("Không tải được video");
      const inputBlob = await response.blob();
      await ffmpeg.writeFile("input.mp4", await fetchFile(inputBlob));

      // Get real video dimensions
      const w = videoRef.current.videoWidth;
      const h = videoRef.current.videoHeight;

      // Convert % to pixels for crop
      const cropX = Math.round((cropPos.x / 100) * w);
      const cropY = Math.round((cropPos.y / 100) * h);
      const cropW = Math.round((cropSize.width / 100) * w);
      const cropH = Math.round((cropSize.height / 100) * h);

      // Build FFmpeg video filter chain - FIX: tách hue ra khỏi eq
      let vf = `crop=${cropW}:${cropH}:${cropX}:${cropY}`;

      // Zoom & rotation
      if (zoom !== 1 || rotation !== 0) {
        vf += `,scale=iw*${zoom}:ih*${zoom},rotate=${rotation * Math.PI / 180}`;
      }

      // Color filters: eq cho brightness/contrast/saturation
      vf += `,eq=brightness=${(brightness - 100) / 100}:contrast=${contrast / 100}:saturation=${saturation / 100}`;

      // Hue rotate (filter riêng)
      if (hue !== 0) {
        vf += `,hue=h=${hue}:s=1`;
      }

      const args = [
        "-i", "input.mp4",
        "-vf", vf,
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "23",
        "-c:a", "aac",
        "-movflags", "+faststart",
        "output.mp4",
      ];

      await ffmpeg.exec(args);

      const outputData = await ffmpeg.readFile("output.mp4");

      if (!(outputData instanceof Uint8Array)) {
        throw new Error("Không lấy được dữ liệu video đã chỉnh sửa");
      }

      // Fix TS 2322: safely extract ArrayBuffer
      let buffer: ArrayBuffer;
      if (outputData.buffer instanceof ArrayBuffer) {
        buffer = outputData.buffer;
      } else {
        // Fallback: copy to new buffer
        buffer = new Uint8Array(outputData).buffer;
      }

      const editedBlob = new Blob([buffer], { type: "video/mp4" });

      console.log("Edited Blob size:", editedBlob.size, "Duration preview:", videoRef.current?.duration);
      onSave(editedBlob);
    } catch (err: any) {
      console.error("Lỗi xử lý video:", err);
      setError(err.message || "Lỗi khi áp dụng chỉnh sửa");
    } finally {
      setIsSaving(false);
    }
  };

  // Preview styles
  const videoFilter = `
    brightness(${brightness}%)
    contrast(${contrast}%)
    saturate(${saturation}%)
    hue-rotate(${hue}deg)
  `;

  const transform = `scale(${zoom}) rotate(${rotation}deg)`;
  const transformOrigin = `${cropPos.x + cropSize.width / 2}% ${cropPos.y + cropSize.height / 2}%`;

  return (
    <div className="w-full max-w-7xl mx-auto p-6">
      {error && (
        <p className="text-red-600 bg-red-50 p-4 rounded-xl mb-6 text-center font-medium">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Preview area */}
        <div className="relative w-full h-[60vh] bg-black rounded-2xl overflow-hidden shadow-2xl">
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            autoPlay
            loop
            muted
            className="absolute inset-0 w-full h-full object-contain"
            style={{
              filter: videoFilter,
              transform,
              transformOrigin,
            }}
          />

          {/* Crop overlay (preview only) */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute bg-black/60" style={{ top: 0, left: 0, width: "100%", height: `${cropPos.y}%` }} />
            <div className="absolute bg-black/60" style={{ top: `${cropPos.y + cropSize.height}%`, left: 0, width: "100%", bottom: 0 }} />
            <div className="absolute bg-black/60" style={{ top: `${cropPos.y}%`, left: 0, width: `${cropPos.x}%`, height: `${cropSize.height}%` }} />
            <div className="absolute bg-black/60" style={{ top: `${cropPos.y}%`, left: `${cropPos.x + cropSize.width}%`, right: 0, height: `${cropSize.height}%` }} />
          </div>

          {/* Draggable crop box */}
          <div
            onMouseDown={onMouseDown}
            className={`absolute border-2 border-white cursor-move ${isDragging ? "border-red-500 shadow-lg" : ""}`}
            style={{
              width: `${cropSize.width}%`,
              height: `${cropSize.height}%`,
              top: `${cropPos.y}%`,
              left: `${cropPos.x}%`,
              boxShadow: "0 0 0 9999px rgba(0,0,0,0.4)",
            }}
          >
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-50">
              {[...Array(9)].map((_, i) => (
                <div key={i} className="border border-white/50" />
              ))}
            </div>
          </div>
        </div>

        {/* Controls panel */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border h-fit text-black">
          <h2 className="text-2xl font-bold mb-8 text-center">Chỉnh sửa & Cắt video</h2>

          <SliderInput label="Zoom" value={zoom} min={0.5} max={3} step={0.1} onChange={setZoom} />
          <SliderInput label="Rotation" value={rotation} min={-180} max={180} step={1} unit="°" onChange={setRotation} />
          <SliderInput label="Brightness" value={brightness} min={0} max={200} step={1} unit="%" onChange={setBrightness} />
          <SliderInput label="Contrast" value={contrast} min={0} max={200} step={1} unit="%" onChange={setContrast} />
          <SliderInput label="Saturation" value={saturation} min={0} max={200} step={1} unit="%" onChange={setSaturation} />
          <SliderInput label="Hue" value={hue} min={-180} max={180} step={1} unit="°" onChange={setHue} />

          {/* Crop size controls */}
          <div className="mt-8 grid grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium mb-2">Chiều rộng crop (%)</label>
              <input
                type="range"
                min={20}
                max={100}
                step={1}
                value={cropSize.width}
                onChange={(e) => setCropSize((p) => ({ ...p, width: Number(e.target.value) }))}
                className="w-full accent-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Chiều cao crop (%)</label>
              <input
                type="range"
                min={20}
                max={100}
                step={1}
                value={cropSize.height}
                onChange={(e) => setCropSize((p) => ({ ...p, height: Number(e.target.value) }))}
                className="w-full accent-blue-500"
              />
            </div>
          </div>

          <div className="mt-10 flex gap-4">
            <button
              onClick={onCancel}
              className="flex-1 px-6 py-4 bg-gray-500 hover:bg-gray-600 text-white rounded-xl transition disabled:opacity-50"
              disabled={isSaving}
            >
              Quay lại
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving || !isFFmpegReady}
              className="flex-1 px-6 py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl transition disabled:opacity-50"
            >
              {isSaving ? "Đang xử lý..." : "Lưu & Tiếp tục"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Reusable Slider Component
const SliderInput = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  unit?: string;
}) => (
  <div className="mb-6">
    <label className="block text-sm font-medium mb-2 text-black">
      {label}: {value}
      {unit}
    </label>
    <div className="flex gap-4 items-center">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-red-500"
      />
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-20 border rounded px-2 py-1 text-sm text-center"
      />
    </div>
  </div>
);