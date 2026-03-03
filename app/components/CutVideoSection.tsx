"use client";

import { useState, useRef, useEffect } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";

interface CutVideoSectionProps {
  videoUrl: string;
  originalVideoFile: File;
  onSave: (cutBlob: Blob) => void;
  onCancel: () => void;
}

export default function CutVideoSection({
  videoUrl,
  originalVideoFile,
  onSave,
  onCancel,
}: CutVideoSectionProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);

  const [start, setStart] = useState<number>(0);
  const [end, setEnd] = useState<number>(5);
  const [duration, setDuration] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFFmpegReady, setIsFFmpegReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadFFmpeg = async () => {
      if (!mounted) return;

      try {
        const ffmpeg = new FFmpeg();
        await ffmpeg.load();
        if (mounted) {
          ffmpegRef.current = ffmpeg;
          setIsFFmpegReady(true);
        }
      } catch (err) {
        console.error("FFmpeg load error:", err);
        setError("Không tải được FFmpeg. Vui lòng thử lại.");
      }
    };

    loadFFmpeg();

    return () => {
      mounted = false;
      ffmpegRef.current?.terminate?.();
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onLoadedMetadata = () => {
      const dur = video.duration;
      if (!isNaN(dur) && dur > 0) {
        setDuration(dur);
        setEnd(Math.min(5, dur));
      }
    };

    video.addEventListener("loadedmetadata", onLoadedMetadata);
    return () => video.removeEventListener("loadedmetadata", onLoadedMetadata);
  }, [videoUrl]);

  const handleCut = async () => {
    if (!ffmpegRef.current || !isFFmpegReady) {
      setError("FFmpeg chưa sẵn sàng...");
      return;
    }

    if (end <= start || isNaN(start) || isNaN(end)) {
      setError("Thời gian không hợp lệ");
      return;
    }

    const cutDuration = end - start;

    if (cutDuration < 3) {
      setError("Đoạn cắt nên dài ít nhất 3 giây");
      return;
    }
    if (cutDuration > 5) {
      setError("Đoạn cắt khuyến nghị tối đa 5 giây để tạo GIF mượt");
      return;
    }

    if (duration && end > duration + 0.1) {
      setError(`Video chỉ dài ${duration.toFixed(1)} giây`);
      return;
    }

    setIsLoading(true);
    setError(null);

    const ffmpeg = ffmpegRef.current;

    try {
      await ffmpeg.deleteFile("input.mp4").catch(() => {});
      await ffmpeg.deleteFile("output.mp4").catch(() => {});

      await ffmpeg.writeFile("input.mp4", await fetchFile(originalVideoFile));

      let args: string[] = [
        "-ss", start.toFixed(2),
        "-i", "input.mp4",
        "-t", cutDuration.toFixed(2),
        "-c:v", "copy",
        "-c:a", "copy",
        "-avoid_negative_ts", "make_zero",
        "-movflags", "+faststart",
        "output.mp4",
      ];

      await ffmpeg.exec(args);

      let outputData = await ffmpeg.readFile("output.mp4");

      if (!outputData || (outputData as Uint8Array).length < 2000) {
        await ffmpeg.deleteFile("output.mp4").catch(() => {});

        args = [
          "-i", "input.mp4",
          "-ss", start.toFixed(2),
          "-t", cutDuration.toFixed(2),
          "-c:v", "copy",
          "-c:a", "copy",
          "-avoid_negative_ts", "make_zero",
          "output.mp4",
        ];

        await ffmpeg.exec(args);
        outputData = await ffmpeg.readFile("output.mp4");
      }

      if (!(outputData instanceof Uint8Array)) {
        throw new Error("Dữ liệu từ FFmpeg không hợp lệ");
      }

      const buffer = outputData.buffer;

      if (!(buffer instanceof ArrayBuffer)) {
        throw new Error("Buffer không phải ArrayBuffer");
      }

      const cutBlob = new Blob([buffer], { type: "video/mp4" });

      onSave(cutBlob);
    } catch (err: unknown) {
      console.error("Lỗi cắt video:", err);
      setError(err instanceof Error ? err.message : "Lỗi không xác định khi cắt video");
    } finally {
      setIsLoading(false);
    }
  };

  const isDisabled = isLoading || !isFFmpegReady || !duration;

  return (
    <div className="max-w-5xl mx-auto p-6 text-center space-y-8 text-black">
      <h2 className="text-3xl font-bold text-black">Cắt đoạn video ngắn</h2>

      <p className="text-black">
        Chọn đoạn 3–5 giây để tạo GIF chất lượng tốt nhất
      </p>

      <video
        ref={videoRef}
        src={videoUrl}
        controls
        className="w-full max-h-[500px] rounded-2xl shadow-2xl mx-auto border"
        onError={() => setError("Không load được video")}
      />

      {duration ? (
        <p className="text-black font-medium">
          Độ dài video gốc: {duration.toFixed(1)} giây
        </p>
      ) : (
        <p className="text-black">Đang tải thông tin video...</p>
      )}

      {error && (
        <p className="text-red-600 font-medium bg-red-50 p-3 rounded-lg">
          {error}
        </p>
      )}

      <div className="flex justify-center gap-10 flex-wrap">
        <div>
          <label className="block text-sm font-medium text-black mb-2">
            Bắt đầu (giây)
          </label>
          <input
            type="number"
            min={0}
            step={0.1}
            value={start}
            onChange={(e) => setStart(Number(e.target.value) || 0)}
            disabled={isDisabled}
            className="w-32 px-4 py-3 border rounded-xl text-center disabled:opacity-50"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-black mb-2">
            Kết thúc (giây)
          </label>
          <input
            type="number"
            min={start + 3}
            max={duration || undefined}
            step={0.1}
            value={end}
            onChange={(e) => setEnd(Number(e.target.value) || 5)}
            disabled={isDisabled}
            className="w-32 px-4 py-3 border rounded-xl text-center disabled:opacity-50"
          />
        </div>
      </div>

      <div className="flex justify-center gap-6 mt-8">
        <button
          onClick={onCancel}
          disabled={isLoading}
          className="px-10 py-4 bg-gray-500 hover:bg-gray-600 text-white rounded-xl transition disabled:opacity-50"
        >
          Quay lại
        </button>

        <button
          onClick={handleCut}
          disabled={isDisabled || isLoading}
          className={`px-10 py-4 text-white rounded-xl transition min-w-[180px] font-medium ${
            isDisabled || isLoading
              ? "bg-blue-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {isLoading
            ? "Đang cắt video..."
            : !isFFmpegReady
            ? "Đang tải công cụ cắt..."
            : "Cắt đoạn 3–5s & Tiếp tục"}
        </button>
      </div>
    </div>
  );
}