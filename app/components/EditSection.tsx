"use client";

import { useState, useCallback } from "react";
import Cropper, { Area } from "react-easy-crop";

interface EditSectionProps {
  imageUrl: string;
  onSave: (croppedBlob: Blob) => void;
  onCancel: () => void;
}

export default function EditSection({
  imageUrl,
  onSave,
  onCancel,
}: EditSectionProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [hue, setHue] = useState(0);

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const createImage = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = url;
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
    });

  const getCroppedAndFilteredImg = useCallback(async () => {
    if (!croppedAreaPixels) return;

    try {
      const img = await createImage(imageUrl);
      const canvas = document.createElement("canvas");

      const scaleX = img.naturalWidth / img.width;
      const scaleY = img.naturalHeight / img.height;

      canvas.width = croppedAreaPixels.width;
      canvas.height = croppedAreaPixels.height;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.filter = `
        brightness(${brightness}%)
        contrast(${contrast}%)
        saturate(${saturation}%)
        hue-rotate(${hue}deg)
      `;

      ctx.drawImage(
        img,
        croppedAreaPixels.x * scaleX,
        croppedAreaPixels.y * scaleY,
        croppedAreaPixels.width * scaleX,
        croppedAreaPixels.height * scaleY,
        0,
        0,
        croppedAreaPixels.width,
        croppedAreaPixels.height
      );

      canvas.toBlob(
        (blob) => {
          if (blob) onSave(blob);
        },
        "image/jpeg",
        0.95
      );
    } catch (e) {
      console.error("Error processing image:", e);
    }
  }, [
    croppedAreaPixels,
    imageUrl,
    brightness,
    contrast,
    saturation,
    hue,
    onSave,
  ]);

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
    <div className="mb-5">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label}: {value}
        {unit}
      </label>
      <div className="flex gap-3 items-center">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1"
        />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-20 border rounded px-2 py-1 text-sm"
        />
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">

        {/* LEFT - Cropper */}
        <div className="relative w-full h-[60vh] rounded-2xl overflow-hidden border border-gray-300 bg-gray-50 shadow-inner">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={4 / 3}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onRotationChange={setRotation}
            onCropComplete={onCropComplete}
            style={{
              mediaStyle: {
                filter: `
        brightness(${brightness}%)
        contrast(${contrast}%)
        saturate(${saturation}%)
        hue-rotate(${hue}deg)
      `,
              },
            }}
          />

        </div>

        {/* RIGHT - Controls */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-200 h-fit text-gray-800">
          <h2 className="text-xl font-semibold mb-6">
            Thuộc tính chỉnh sửa
          </h2>

          <SliderInput label="Phóng to" value={zoom} min={1} max={5} step={0.1} onChange={setZoom} />
          <SliderInput label="Xoay" value={rotation} min={-180} max={180} step={1} onChange={setRotation} unit="°" />
          <SliderInput label="Độ sáng" value={brightness} min={0} max={200} step={1} onChange={setBrightness} unit="%" />
          <SliderInput label="Độ tương phản" value={contrast} min={0} max={200} step={1} onChange={setContrast} unit="%" />
          <SliderInput label="Độ bão hòa" value={saturation} min={0} max={200} step={1} onChange={setSaturation} unit="%" />
          <SliderInput label="Sắc độ" value={hue} min={-180} max={180} step={1} onChange={setHue} unit="°" />

          <div className="mt-8 flex gap-4">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-3 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition"
            >
              Hủy
            </button>

            <button
              onClick={getCroppedAndFilteredImg}
              className="flex-1 px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
            >
              Tiếp tục
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
