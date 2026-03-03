// lib/uploadToGitHub.ts
import axios from "axios";

export async function uploadToGitHub(
  filePath: string,
  contentBase64: string,
  commitMessage: string = "Upload GIF from GIFIFY",
  branch: string = "main"
): Promise<string> {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;

  if (!token || !owner || !repo) {
    throw new Error(
      "Thiếu biến môi trường GitHub (GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO)"
    );
  }

  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`;

  let sha: string | undefined;

  // Kiểm tra xem file đã tồn tại chưa
  try {
    const { data } = await axios.get(apiUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
      },
      params: { ref: branch },
    });
    sha = data.sha;
  } catch (err: any) {
    if (err.response?.status !== 404) {
      throw new Error("Không thể kiểm tra file trên GitHub");
    }
  }

  const payload: any = {
    message: commitMessage,
    content: contentBase64,
    branch,
    committer: { name: "GIFIFY", email: "no-reply@gifify.app" },
  };

  if (sha) payload.sha = sha;

  try {
    const { status } = await axios.put(apiUrl, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
    });

    if (status !== 200 && status !== 201)
      throw new Error(`GitHub trả về status ${status}`);

    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
    return rawUrl;
  } catch (err: any) {
    if (err.response) {
      const { status, data } = err.response;
      if (status === 401) throw new Error("Token GitHub không hợp lệ (401)");
      if (status === 403) throw new Error("Không có quyền push (403)");
      throw new Error(`Lỗi GitHub API: ${status} - ${JSON.stringify(data)}`);
    }
    throw new Error(`Lỗi upload: ${err.message}`);
  }
}