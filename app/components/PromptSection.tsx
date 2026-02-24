"use client";

import { useState } from "react";

interface Props {
  imageUrl: string;
  onBack: () => void;
  onVideoGenerated: (url: string) => void;
}

export default function PromptSection({
  imageUrl,
  onBack,
  onVideoGenerated,
}: Props) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null); // Để hiển thị preview video

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      alert("Vui lòng nhập prompt mô tả chuyển động!");
      return;
    }

    if (prompt.length > 300) { // Kling thường giới hạn prompt ~300-500 ký tự
      alert("Prompt quá dài! Giới hạn khoảng 300 ký tự.");
      return;
    }

    setLoading(true);
    setVideoUrl(null); // Reset preview cũ

    try {
      // Bước 1: Upload ảnh để lấy rawUrl public (GitHub/S3/...)
      const formData = new FormData();
      const imageBlob = await fetch(imageUrl).then((r) => r.blob());
      formData.append("file", imageBlob, "edited.jpg");

      const uploadRes = await fetch("/api/upload-image", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) {
        const errData = await uploadRes.json().catch(() => ({}));
        throw new Error(errData.error || "Lỗi upload ảnh (GitHub/S3 không public?)");
      }

      const { rawUrl } = await uploadRes.json();

      // Bước 2: Gọi Kling API qua backend
      const generateRes = await fetch("/api/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawUrl, prompt }),
      });

      if (!generateRes.ok) {
        const errData = await generateRes.json().catch(() => ({}));
        throw new Error(
          errData.error ||
            `Lỗi từ Kling AI: ${generateRes.status} - ${errData.details || "Unknown"}`
        );
      }

      const { videoUrl: generatedUrl } = await generateRes.json();

      if (!generatedUrl) {
        throw new Error("Không nhận được URL video từ Kling");
      }

      setVideoUrl(generatedUrl);
      onVideoGenerated(generatedUrl); // Callback cho parent component (nếu cần save/share)

      // Optional: Auto play hoặc thông báo thành công
      alert("Video đã tạo thành công! Xem preview bên trái.");
    } catch (error: any) {
      console.error("Generate error:", error);
      alert(
        `Không thể tạo video: ${error.message || "Lỗi không xác định"}\n\n` +
          `Có thể do:\n` +
          `- Ảnh upload không public hoặc hết hạn\n` +
          `- Prompt không hợp lệ (quá dài/mơ hồ)\n` +
          `- Hết credits Kling API (kiểm tra dashboard)\n` +
          `- Task timeout hoặc failed (thử lại sau 1-2 phút)\n\n` +
          `Xem console để chi tiết lỗi.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid md:grid-cols-2 gap-10 items-start max-w-6xl mx-auto">
      {/* LEFT: IMAGE + VIDEO PREVIEW */}
      <div className="bg-slate-100 p-6 rounded-2xl shadow-xl border border-slate-200">
        <img
          src={imageUrl}
          alt="Ảnh đã chỉnh sửa"
          className="w-full rounded-xl object-contain max-h-[500px]"
        />

        {videoUrl && (
          <div className="mt-6">
            <h3 className="text-lg font-medium mb-2 text-center">Video AI vừa tạo</h3>
            <video
              controls
              autoPlay
              loop
              muted
              className="w-full rounded-xl shadow-lg"
            >
              <source src={videoUrl} type="video/mp4" />
              Trình duyệt không hỗ trợ video.
            </video>
          </div>
        )}
      </div>

      {/* RIGHT: PROMPT INPUT */}
      <div className="space-y-6 text-slate-800">
        <h2 className="text-2xl md:text-3xl font-semibold">
          Mô tả chuyển động cho video AI
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-lg font-medium mb-2">
              Prompt (mô tả hành động, phong cách, camera...):
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ví dụ: Cô gái mỉm cười nhẹ nhàng, tóc bay trong gió biển, ánh sáng hoàng hôn ấm áp, cinematic, slow motion, zoom in chậm..."
              className="w-full p-4 border border-slate-300 rounded-xl min-h-[140px] focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              disabled={loading}
            />
            <p className="text-sm text-slate-500 mt-1 text-right">
              {prompt.length}/300 ký tự
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 pt-4">
          <button
            onClick={onBack}
            className="px-8 py-4 bg-slate-500 hover:bg-slate-600 text-white rounded-xl font-medium transition"
            disabled={loading}
          >
            Quay lại
          </button>

          <button
            onClick={handleGenerate}
            disabled={loading}
            className={`px-8 py-4 text-white rounded-xl font-medium transition ${
              loading ? "bg-blue-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {loading ? "Đang tạo video..." : "Tạo Video AI"}
          </button>
        </div>

        {loading && (
          <div className="text-center text-slate-600 mt-4 space-y-2">
            <p className="font-medium">
              Đang tạo video ngắn 5 giây bằng Kling AI...
            </p>
            <p className="text-sm">
              Thời gian chờ khoảng 30-120 giây (tùy queue). Vui lòng không đóng tab.
            </p>
            <p className="text-xs italic">
              Kling AI đang xử lý task, backend sẽ poll tự động.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}