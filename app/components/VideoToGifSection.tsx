"use client";

import { useRef, useState, useEffect } from "react";
import GIF from "gif.js.optimized";

interface VideoToGifProps {
  videoBlob: Blob;
  onSave: (gifBlob: Blob) => void;
  onCancel: () => void;
}

export default function VideoToGifSection({
  videoBlob,
  onSave,
  onCancel,
}: VideoToGifProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const gifRef = useRef<any>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const GIF_WIDTH = 320;
  const GIF_HEIGHT = 320;
  const FPS = 12; // giảm để nhẹ worker khi test
  const FRAME_DELAY_MS = Math.round(1000 / FPS);

  // Lock để tránh render nhiều lần
  const isRenderingRef = useRef(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setLoadError(null);

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const newUrl = URL.createObjectURL(videoBlob);
    objectUrlRef.current = newUrl;
    video.src = newUrl;

    const onLoadedMetadata = () => {
      console.log("[VideoToGif] Blob loaded - duration:", video.duration);
      console.log("[VideoToGif] Blob size:", videoBlob.size);
    };

    const onError = (e: Event) => {
      console.error("[VideoToGif] Load error:", e);
      setLoadError("Không thể load video để tạo GIF.");
    };

    video.addEventListener("loadedmetadata", onLoadedMetadata);
    video.addEventListener("error", onError);

    video.load();

    return () => {
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
      video.removeEventListener("error", onError);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [videoBlob]);

  const handleConvert = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    if (video.readyState < video.HAVE_CURRENT_DATA) {
      alert("Video chưa sẵn sàng. Vui lòng chờ load hoàn tất.");
      return;
    }

    if (isRenderingRef.current) {
      console.warn("GIF đang render, bỏ qua lệnh mới.");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setLoadError(null);
    isRenderingRef.current = true;

    console.log("Bắt đầu tạo GIF...");

    const gif = new GIF({
      workers: 1, // Giảm xuống 1 để debug và ổn định
      quality: 20, // Tăng để encode nhanh hơn khi test
      width: GIF_WIDTH,
      height: GIF_HEIGHT,
      workerScript: "/gif.worker.js",
    });

    gifRef.current = gif;

    // Debug progress
    gif.on("progress", (p: number) => {
      console.log("Progress:", (p * 100).toFixed(1) + "%");
      setProgress(p * 100);
    });

    // Khi render xong
    gif.on("finished", (blob: Blob) => {
      console.log("=== GIF FINISHED SUCCESS ===");
      console.log("Blob size:", blob.size);
      console.log("Blob type:", blob.type);
      onSave(blob);
      setIsProcessing(false);
      isRenderingRef.current = false;
      gifRef.current = null;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    });

    const duration = video.duration;
    if (!duration || isNaN(duration) || duration <= 0) {
      setLoadError("Không xác định được độ dài video.");
      setIsProcessing(false);
      isRenderingRef.current = false;
      return;
    }

    const totalFrames = Math.min(Math.floor(duration * FPS), 150);
    let currentFrame = 0;

    const captureFrame = () => {
      if (!isRenderingRef.current) return;

      if (currentFrame >= totalFrames) {
        console.log("Hết frame, bắt đầu render GIF...");
        try {
          gif.render();
        } catch (err) {
          console.error("Lỗi khi gọi gif.render():", err);
          setLoadError("Lỗi render GIF: " + (err instanceof Error ? err.message : "Không xác định"));
          setIsProcessing(false);
          isRenderingRef.current = false;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
        }
        return;
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      gif.addFrame(ctx, { copy: true, delay: FRAME_DELAY_MS });

      currentFrame++;
      setProgress((currentFrame / totalFrames) * 100);

      const nextTime = currentFrame * (1 / FPS);
      video.currentTime = nextTime;

      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        setTimeout(captureFrame, 100); // Delay ổn định
      };

      video.addEventListener("seeked", onSeeked, { once: true });
    };

    video.currentTime = 0;

    const onFirstSeeked = () => {
      video.removeEventListener("seeked", onFirstSeeked);
      setTimeout(captureFrame, 150);
    };

    video.addEventListener("seeked", onFirstSeeked, { once: true });

    // Fallback timeout nếu kẹt quá lâu
    timeoutRef.current = setTimeout(() => {
      if (isRenderingRef.current) {
        console.error("Render GIF timeout sau 60s");
        setLoadError("Quá thời gian tạo GIF, worker có thể bị kẹt.");
        setIsProcessing(false);
        isRenderingRef.current = false;
        if (gifRef.current) {
          try { gifRef.current.abort?.(); } catch {}
        }
      }
    }, 60000);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (gifRef.current) {
        try { gifRef.current.abort?.(); } catch {}
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      isRenderingRef.current = false;
    };
  }, []);

  return (
    <div className="max-w-5xl mx-auto p-6 text-center space-y-6">
      <h2 className="text-2xl font-bold">Chuyển Video thành GIF</h2>

      <video
        ref={videoRef}
        controls
        crossOrigin="anonymous"
        className="w-full max-h-[500px] rounded-2xl shadow-lg mx-auto"
        muted
      />

      <canvas
        ref={canvasRef}
        width={GIF_WIDTH}
        height={GIF_HEIGHT}
        style={{ display: "none" }}
      />

      {loadError && (
        <p className="text-red-600 bg-red-50 p-3 rounded-lg">{loadError}</p>
      )}

      {isProcessing && (
        <div className="text-slate-700 font-medium">
          Đang tạo GIF... {progress.toFixed(0)}%
        </div>
      )}

      <div className="flex justify-center gap-6 mt-6 flex-wrap">
        <button
          onClick={() => {
            isRenderingRef.current = false;
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            onCancel();
          }}
          disabled={isProcessing}
          className="px-6 py-3 bg-gray-500 hover:bg-gray-600 text-white rounded-xl disabled:opacity-50"
        >
          Quay lại
        </button>

        <button
          onClick={handleConvert}
          disabled={isProcessing}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl disabled:opacity-50"
        >
          {isProcessing ? "Đang tạo..." : "Tạo GIF"}
        </button>
      </div>
    </div>
  );
}