"use client";

import { useState } from "react";

interface UploadSectionProps {
  onFileSelected: (file: File) => void;
  openFilePicker: () => void;
}

export default function UploadSection({
  onFileSelected,
  openFilePicker,
}: UploadSectionProps) {
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn file ảnh (JPG, PNG, WebP...)!");
      return;
    }

    setError(null);
    setLoading(true);

    setTimeout(() => {
      onFileSelected(file);
      setLoading(false);
    }, 500);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    e.target.value = ""; 
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  return (
    <div style={{ marginBottom: 40 }}>
      <div
        onClick={() => !loading && openFilePicker()}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        style={{
          padding: "48px 32px",
          border: `2px dashed ${isDragging ? "#3b82f6" : loading ? "#94a3b8" : "#cbd5e1"}`,
          borderRadius: 20,
          backgroundColor: loading ? "#f1f5f9" : isDragging ? "#eff6ff" : "#f8fafc",
          textAlign: "center",
          cursor: loading ? "not-allowed" : "pointer",
          transition: "all 0.25s ease",
          opacity: loading ? 0.7 : 1,
        }}
      >
        <svg
          width="80"
          height="80"
          viewBox="0 0 24 24"
          fill="none"
          stroke={isDragging ? "#3b82f6" : "#64748b"}
          strokeWidth="1.5"
          style={{ margin: "0 auto 24px" }}
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" x2="12" y1="3" y2="15" />
        </svg>

        <div
          style={{
            fontSize: 22,
            fontWeight: 600,
            color: "#1e293b",
            marginBottom: 12,
          }}
        >
          {loading
            ? "Đang xử lý..."
            : isDragging
            ? "Thả ảnh vào đây"
            : "Chọn ảnh hoặc kéo thả vào đây"}
        </div>

        <div style={{ fontSize: 15, color: "#64748b", marginBottom: 16 }}>
          Hỗ trợ: JPG, PNG, WebP, GIF (khuyến nghị dưới 10MB)
        </div>

        <input
          type="file"
          accept="image/*"
          onChange={handleChange}
          disabled={loading}
          style={{
            display: "none",
          }}
        />
      </div>

      {error && (
        <p
          style={{
            color: "#ef4444",
            marginTop: 16,
            textAlign: "center",
            fontWeight: 500,
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}