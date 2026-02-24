import axios from "axios";

const token = process.env.GITHUB_TOKEN;
const owner = process.env.GITHUB_OWNER;
const repo = process.env.GITHUB_REPO;

if (!token || !owner || !repo) {
  throw new Error("Missing GitHub env variables");
}

/**
 * Upload file to GitHub repo. Returns public raw URL.
 */
export async function uploadToGitHub(
  filePath: string,
  contentBase64: string,
  commitMessage: string = "Upload file from GIF_AI",
  branch: string = "main"
): Promise<string> {
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`;
  let sha: string | undefined;

  try {
    // Kiểm tra nếu file đã tồn tại để update
    const res = await axios.get(apiUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
      },
      params: { ref: branch },
    });
    sha = res.data.sha;
  } catch (err: any) {
    if (err.response?.status !== 404) {
      console.error("GitHub GET error:", err.response?.data || err.message);
      throw new Error("Không thể kiểm tra file trên GitHub");
    }
  }

  const payload: Record<string, any> = {
    message: commitMessage,
    content: contentBase64,
    branch,
    committer: {
      name: "tuanvu2004",
      email: "tuizq1234@gmail.com",
    },
  };

  if (sha) payload.sha = sha;

  try {
    const res = await axios.put(apiUrl, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
    });

    if (![200, 201].includes(res.status)) {
      throw new Error(`GitHub PUT returned status ${res.status}`);
    }

    // Trả về raw URL GitHub
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
  } catch (err: any) {
    console.error("GitHub PUT error:", err.response?.data || err.message);
    throw new Error("Lỗi upload ảnh lên GitHub");
  }
}