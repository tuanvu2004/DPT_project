// app/api/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { uploadToGitHub } from "@/lib/uploadToGitHub";

export const POST = async (req: NextRequest) => {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Chưa có file" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentBase64 = buffer.toString("base64");

    const timestamp = Date.now();
    const ext = file.name.split(".").pop() || "gif";
    const fileName = `gifs/upload_${timestamp}.${ext}`;

    const rawUrl = await uploadToGitHub(
      fileName,
      contentBase64,
      `Upload GIFIFY - ${timestamp}`
    );

    return NextResponse.json({ rawUrl });
  } catch (err: any) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: err.message || "Lỗi upload" },
      { status: 500 }
    );
  }
};