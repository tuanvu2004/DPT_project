"use client";

import { useState, useRef, useEffect } from "react";
import UploadSection from "./components/UploadSection";
import CutVideoSection from "./components/CutVideoSection";
import EditSection from "./components/EditSection";
import VideoToGifSection from "./components/VideoToGifSection";

export default function Home() {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Blobs chính (ưu tiên Blob để truyền chính xác giữa các bước)
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [cutBlob, setCutBlob] = useState<Blob | null>(null);
  const [editedBlob, setEditedBlob] = useState<Blob | null>(null);
  const [gifBlob, setGifBlob] = useState<Blob | null>(null);

  // Preview URLs (tạo động từ Blob/File)
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [cutPreviewUrl, setCutPreviewUrl] = useState<string>("");
  const [editedPreviewUrl, setEditedPreviewUrl] = useState<string>("");
  const [gifUrl, setGifUrl] = useState<string>("");

  const [isConvertingToGif, setIsConvertingToGif] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlRefs = useRef<Set<string>>(new Set()); // Theo dõi tất cả URLs để cleanup

  // Helper: Tạo và track Object URL
  const createTrackedUrl = (blob: Blob | File): string => {
    const url = URL.createObjectURL(blob);
    urlRefs.current.add(url);
    return url;
  };

  // Helper: Revoke một URL cụ thể
  const revokeTrackedUrl = (url: string) => {
    if (urlRefs.current.has(url)) {
      URL.revokeObjectURL(url);
      urlRefs.current.delete(url);
    }
  };

  // Cleanup toàn bộ khi unmount
  useEffect(() => {
    return () => {
      urlRefs.current.forEach(revokeTrackedUrl);
      urlRefs.current.clear();
    };
  }, []);

  const handleFileSelected = (file: File) => {
    if (previewUrl) revokeTrackedUrl(previewUrl);

    const newUrl = createTrackedUrl(file);
    setOriginalFile(file);
    setPreviewUrl(newUrl);
    setStep(2);
  };

  const handleReset = () => {
    urlRefs.current.forEach(revokeTrackedUrl);
    urlRefs.current.clear();

    setOriginalFile(null);
    setCutBlob(null);
    setEditedBlob(null);
    setGifBlob(null);
    setPreviewUrl("");
    setCutPreviewUrl("");
    setEditedPreviewUrl("");
    setGifUrl("");
    setStep(1);
    setIsConvertingToGif(false);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCutSaved = (newBlob: Blob) => {
    if (cutPreviewUrl) revokeTrackedUrl(cutPreviewUrl);
    const newUrl = createTrackedUrl(newBlob);
    setCutBlob(newBlob);
    setCutPreviewUrl(newUrl);
    setStep(4);
  };

  const handleEditSaved = (newBlob: Blob) => {
    if (editedPreviewUrl) revokeTrackedUrl(editedPreviewUrl);
    const newUrl = createTrackedUrl(newBlob);
    setEditedBlob(newBlob);
    setEditedPreviewUrl(newUrl);
    setStep(5);
  };

  const handleGifSaved = (newGifBlob: Blob) => {
    if (gifUrl) revokeTrackedUrl(gifUrl);
    const newGifUrl = createTrackedUrl(newGifBlob);
    setGifBlob(newGifBlob);
    setGifUrl(newGifUrl);
    setIsConvertingToGif(false);
  };

  const handleGifCancel = () => {
    setIsConvertingToGif(false);
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-10 md:px-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-bold text-center text-slate-800 mb-12 tracking-tight">
          GIFIFY
        </h1>

        {/* Input file ẩn */}
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected) {
              if (!selected.type.startsWith("video/")) {
                alert("Vui lòng chọn file video!");
                return;
              }
              handleFileSelected(selected);
            }
            e.target.value = "";
          }}
          className="hidden"
        />

        {/* STEP 1: Upload */}
        {step === 1 && (
          <UploadSection onFileSelected={handleFileSelected} openFilePicker={openFilePicker} />
        )}

        {/* STEP 2: Preview video gốc */}
        {step === 2 && previewUrl && originalFile && (
          <div className="max-w-5xl mx-auto text-center space-y-10">
            <h2 className="text-3xl font-semibold text-slate-800">Video đã chọn</h2>

            <div className="bg-slate-100 p-6 md:p-12 rounded-3xl shadow-2xl border border-slate-200">
              <video
                src={previewUrl}
                controls
                className="w-full max-h-[600px] mx-auto rounded-2xl shadow-lg object-contain"
              />
            </div>

            <div className="text-lg text-slate-700 space-y-2">
              <p>
                Tên file: <strong>{originalFile.name}</strong>
              </p>
              <p>
                Kích thước: {(originalFile.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-6">
              <button
                onClick={openFilePicker}
                className="px-10 py-4 bg-slate-600 hover:bg-slate-700 text-white font-medium rounded-xl transition shadow-md"
              >
                Chọn video khác
              </button>
              <button
                onClick={() => setStep(3)}
                className="px-10 py-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition shadow-md"
              >
                Tiếp tục cắt video
              </button>
              <button
                onClick={handleReset}
                className="px-10 py-4 bg-red-500 hover:bg-red-600 text-white font-medium rounded-xl transition shadow-md"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Cắt video */}
        {step === 3 && previewUrl && originalFile && (
          <CutVideoSection
            videoUrl={previewUrl}
            originalVideoFile={originalFile}
            onSave={handleCutSaved}
            onCancel={() => setStep(2)}
          />
        )}

        {/* STEP 4: Chỉnh sửa video */}
        {step === 4 && cutPreviewUrl && cutBlob && (
          <EditSection
            videoUrl={cutPreviewUrl}
            onSave={handleEditSaved}
            onCancel={() => setStep(3)}
          />
        )}

        {/* STEP 5 */}
        {step === 5 && editedPreviewUrl && editedBlob && (
          <div className="max-w-5xl mx-auto text-center space-y-10">
            {!isConvertingToGif ? (
              <>
                <h2 className="text-3xl font-semibold text-slate-800">
                  Video đã chỉnh sửa xong
                </h2>

                <video
                  src={editedPreviewUrl}
                  controls
                  className="w-full max-h-[600px] mx-auto rounded-2xl shadow-lg object-contain border border-slate-200"
                />

                {/* Thêm nút debug tạm thời nếu cần */}
                <div className="text-sm text-gray-500 mt-2">
                  Blob size: {editedBlob.size.toLocaleString()} bytes
                </div>

                <div className="flex flex-wrap justify-center gap-6 mt-8">
                  <button
                    onClick={() => setStep(4)}
                    className="px-10 py-4 bg-slate-600 hover:bg-slate-700 text-white rounded-xl transition shadow-md"
                  >
                    Quay lại chỉnh sửa
                  </button>

                  <button
                    onClick={() => setIsConvertingToGif(true)}
                    className="px-10 py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl transition shadow-md"
                  >
                    Tạo GIF từ video này
                  </button>
                </div>

                {/* ... phần hiển thị GIF đã tạo giữ nguyên */}
              </>
            ) : (
              <VideoToGifSection
                videoBlob={editedBlob}
                onSave={handleGifSaved}
                onCancel={handleGifCancel}
              />
            )}
          </div>
        )}
      </div>
    </main>
  );
}