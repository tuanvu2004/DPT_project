"use client";

import { useState, useRef, useEffect } from "react";
import UploadSection from "./components/UploadSection";
import EditSection from "./components/EditSection";
import PromptSection from "./components/PromptSection";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [step, setStep] = useState(1);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [previewUrl, videoUrl]);

  const handleFileSelect = (selectedFile: File) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    const newUrl = URL.createObjectURL(selectedFile);
    setFile(selectedFile);
    setPreviewUrl(newUrl);
    setStep(2);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      alert("Vui lòng chọn file ảnh!");
      return;
    }

    handleFileSelect(selectedFile);
  };

  const handleCropSave = (croppedBlob: Blob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    const croppedUrl = URL.createObjectURL(croppedBlob);
    setPreviewUrl(croppedUrl);
    setFile(
      new File([croppedBlob], file?.name || "edited-image.jpg", {
        type: "image/jpeg",
      })
    );

    setStep(4); // sang bước prompt
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-10 md:px-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-bold text-center text-slate-800 mb-12">
          GIFIFY
        </h1>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* STEP 1 */}
        {step === 1 && (
          <UploadSection
            onFileSelected={handleFileSelect}
            openFilePicker={openFilePicker}
          />
        )}

        {/* STEP 2 */}
        {step === 2 && previewUrl && (
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-2xl font-semibold text-slate-700 mb-8">
              Ảnh đã chọn
            </h2>

            <div className="bg-slate-100 p-8 rounded-2xl shadow-2xl mb-10 border border-slate-200">
              <img
                src={previewUrl}
                alt="Preview"
                className="max-w-full max-h-[600px] mx-auto rounded-xl shadow-lg object-contain"
              />
            </div>

            <div className="flex flex-col sm:flex-row justify-center items-center gap-6">
              <button
                onClick={openFilePicker}
                className="px-8 py-4 bg-slate-600 hover:bg-slate-700 text-white rounded-xl"
              >
                Chọn ảnh khác
              </button>

              <button
                onClick={() => setStep(3)}
                className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
              >
                Tiếp tục chỉnh sửa
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && previewUrl && (
          <EditSection
            imageUrl={previewUrl}
            onSave={handleCropSave}
            onCancel={() => setStep(2)}
          />
        )}

        {/* STEP 4 */}
        {step === 4 && previewUrl && (
          <PromptSection
            imageUrl={previewUrl}
            onBack={() => setStep(3)}
            onVideoGenerated={(url) => {
              if (videoUrl) URL.revokeObjectURL(videoUrl);
              setVideoUrl(url);
              setStep(5);
            }}
          />
        )}

        {/* STEP 5 */}
        {step === 5 && videoUrl && (
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <h2 className="text-2xl font-semibold">Video AI đã tạo</h2>

            <video controls className="w-full rounded-2xl shadow-2xl">
              <source src={videoUrl} type="video/mp4" />
            </video>

            <div className="flex justify-center gap-4">
              <button
                onClick={() => setStep(4)}
                className="px-6 py-3 bg-slate-600 text-white rounded-xl"
              >
                Tạo lại
              </button>

              <button
                onClick={() => {
                  setStep(1);
                  setVideoUrl("");
                  setPreviewUrl("");
                  setFile(null);
                }}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl"
              >
                Tạo mới
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
