import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

const KLING_BASE_URL = "https://api-singapore.klingai.com";
const KLING_IMAGE2VIDEO = `${KLING_BASE_URL}/v1/videos/image2video`;
const KLING_TASK_STATUS = `${KLING_BASE_URL}/v1/videos`;

function generateKlingJwt(accessKey: string, secretKey: string): string {
  const now = Math.floor(Date.now() / 1000);
  return jwt.sign(
    { iss: accessKey, exp: now + 1800, nbf: now - 5 },
    secretKey,
    { algorithm: "HS256" }
  );
}

async function getValidToken(accessKey: string, secretKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && tokenExpiry > now + 300) return cachedToken;
  cachedToken = generateKlingJwt(accessKey, secretKey);
  tokenExpiry = now + 1800;
  return cachedToken;
}

export async function POST(req: Request) {
  let bodyData: { rawUrl?: string; prompt?: string };
  try {
    // Đọc body **chỉ 1 lần**
    bodyData = await req.json();
  } catch (err) {
    return NextResponse.json({ error: "Body không hợp lệ" }, { status: 400 });
  }

  const { rawUrl, prompt } = bodyData;
  if (!rawUrl || !prompt?.trim()) {
    return NextResponse.json({ error: "Thiếu rawUrl hoặc prompt" }, { status: 400 });
  }

  const accessKey = process.env.KLING_ACCESS_KEY;
  const secretKey = process.env.KLING_SECRET_KEY;
  if (!accessKey || !secretKey) {
    return NextResponse.json(
      { error: "Thiếu KLING_ACCESS_KEY hoặc KLING_SECRET_KEY trong .env" },
      { status: 500 }
    );
  }

  try {
    const token = await getValidToken(accessKey, secretKey);

    // 1️⃣ Tạo task
    const createRes = await fetch(KLING_IMAGE2VIDEO, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
      body: JSON.stringify({
        prompt: prompt.trim(),
        image: rawUrl,
        duration: 5,
        aspect_ratio: "16:9",
      }),
    });

    if (!createRes.ok) {
      const errData = await createRes.json().catch(() => ({}));
      throw new Error(errData.error?.message || `Tạo task thất bại (${createRes.status})`);
    }

    const { task_id } = await createRes.json();

    // 2️⃣ Poll status
    let videoUrl: string | null = null;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 3000));

      const statusRes = await fetch(`${KLING_TASK_STATUS}/${task_id}`, {
        headers: { "Authorization": `Bearer ${token}` },
      });

      if (!statusRes.ok) {
        const err = await statusRes.json().catch(() => ({}));
        throw new Error(err.error?.message || `Lỗi poll status (${statusRes.status})`);
      }

      const statusJson = await statusRes.json();
      if (statusJson.status === "completed" && statusJson.result_url) {
        videoUrl = statusJson.result_url;
        break;
      }
      if (statusJson.status === "failed") {
        throw new Error(statusJson.error?.message || "Kling AI tạo video thất bại");
      }
      console.log(`Poll ${i + 1}/30 - Status: ${statusJson.status}`);
    }

    if (!videoUrl) throw new Error("Timeout: Không nhận được video sau 90 giây chờ");

    return NextResponse.json({ videoUrl });
  } catch (err: any) {
    console.error("Kling API error:", err.message, err.stack);
    return NextResponse.json(
      { error: err.message || "Lỗi server khi gọi Kling API" },
      { status: 500 }
    );
  }
}