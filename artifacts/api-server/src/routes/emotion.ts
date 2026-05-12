import { Router } from "express";
import multer from "multer";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const DEEPFACE_URL = `http://localhost:${process.env.DEEPFACE_PORT || 5001}`;

async function proxyToDeepFace(path: string, method: string, body: Buffer | string | null, contentType: string): Promise<{ status: number; data: unknown }> {
  const response = await fetch(`${DEEPFACE_URL}${path}`, {
    method,
    headers: contentType ? { "Content-Type": contentType } : {},
    body: body as BodyInit,
  });
  const data = await response.json();
  return { status: response.status, data };
}

router.post("/emotion/detect", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "missing_file", message: "No image file provided" });
      return;
    }

    const boundary = `----FormBoundary${Math.random().toString(36).slice(2)}`;
    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${req.file.originalname || "image.jpg"}"\r\nContent-Type: ${req.file.mimetype || "image/jpeg"}\r\n\r\n`
    );
    const epilogue = Buffer.from(`\r\n--${boundary}--\r\n`);
    const bodyBuffer = Buffer.concat([preamble, req.file.buffer, epilogue]);

    const response = await fetch(`${DEEPFACE_URL}/detect`, {
      method: "POST",
      headers: { "Content-Type": `multipart/form-data; boundary=${boundary}` },
      body: bodyBuffer,
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    req.log.error({ err }, "Error proxying to DeepFace detect");
    res.status(500).json({ error: "proxy_error", message: "Failed to connect to emotion detection service" });
  }
});

router.post("/emotion/detect-base64", async (req, res) => {
  try {
    const response = await fetch(`${DEEPFACE_URL}/detect-base64`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    req.log.error({ err }, "Error proxying to DeepFace detect-base64");
    res.status(500).json({ error: "proxy_error", message: "Failed to connect to emotion detection service" });
  }
});

export default router;
