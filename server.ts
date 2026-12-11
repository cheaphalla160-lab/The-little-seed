import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";

const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);

interface CachedAudio {
  audioBase64: string;
  durationSec: number;
}

const audioCache = new Map<string, CachedAudio>();

const apiKey = process.env.GEMINI_API_KEY;
const ttsAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

function computeWavDurationSec(wavBuffer: Buffer): number {
  if (wavBuffer.length <= 44) return 3.5;
  // Read RIFF WAV byteRate (offset 28, uint32LE) and data chunk size when standard 44-byte header
  const riff = wavBuffer.toString("ascii", 0, 4);
  const wave = wavBuffer.toString("ascii", 8, 12);
  if (riff === "RIFF" && wave === "WAVE") {
    const byteRate = wavBuffer.readUInt32LE(28);
    if (byteRate > 0) {
      // Scan chunks starting at offset 12 to find "data" chunk reliably
      let offset = 12;
      while (offset + 8 <= wavBuffer.length) {
        const chunkId = wavBuffer.toString("ascii", offset, offset + 4);
        const chunkSize = wavBuffer.readUInt32LE(offset + 4);
        if (chunkId === "data") {
          return Math.max(0.5, chunkSize / byteRate);
        }
        offset += 8 + chunkSize + (chunkSize % 2);
      }
      return Math.max(0.5, (wavBuffer.length - 44) / byteRate);
    }
  }
  return Math.max(0.5, (wavBuffer.length - 44) / 48000);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, ttsConfigured: Boolean(ttsAi) });
  });

  app.post("/api/tts", async (req, res) => {
    try {
      const { text, voiceName = "Kore", style } = req.body ?? {};
      if (typeof text !== "string" || !text.trim() || text.length > 800) {
        res.status(400).json({ error: "Please provide valid narration text (1–800 characters)." });
        return;
      }

      const safeVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : "Kore";
      const safeStyle =
        typeof style === "string" && style.trim().length > 0
          ? style.trim().slice(0, 200)
          : "Warm, expressive, clear English storytelling narrator at a steady, learner-friendly pace";

      const cacheKey = `${safeVoice}::${safeStyle}::${text.trim()}`;
      const cached = audioCache.get(cacheKey);
      if (cached) {
        res.json({
          audioBase64: cached.audioBase64,
          mimeType: "audio/wav",
          durationSec: cached.durationSec,
          cached: true,
        });
        return;
      }

      if (!ttsAi) {
        res.status(503).json({
          error: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: safeStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: "No audio data returned by the speech model." });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, "base64");
      const durationSec = computeWavDurationSec(wavBuffer);

      audioCache.set(cacheKey, { audioBase64: base64Audio, durationSec });

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        durationSec,
        cached: false,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to synthesize narration audio.";
      console.error("TTS generation error:", error);
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
