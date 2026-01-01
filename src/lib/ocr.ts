import path from "path";
import fs from "fs/promises";

const VISION_OCR_URL = process.env.VISION_OCR_URL || "http://192.168.50.22:8081";

interface OCRResult {
  text: string;
  success: boolean;
  error?: string;
  preprocessed?: boolean;
}

/**
 * Perform OCR on an image using the Gemma-3 vision model.
 * The vision model understands document layout and extracts text accurately.
 * The enhanced parameter is kept for API compatibility but not used (vision model handles all cases).
 */
export async function performOCR(imagePath: string, _enhanced: boolean = false): Promise<OCRResult> {
  try {
    // Read the image file and convert to base64
    const absolutePath = path.resolve(imagePath);
    const imageBuffer = await fs.readFile(absolutePath);
    const base64Image = imageBuffer.toString("base64");

    // Determine mime type from extension
    const ext = path.extname(absolutePath).toLowerCase();
    const mimeType = ext === ".png" ? "image/png" :
                     ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
                     ext === ".webp" ? "image/webp" : "image/png";

    // Call the vision LLM for OCR
    const response = await fetch(`${VISION_OCR_URL}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gemma",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Image}`,
                },
              },
              {
                type: "text",
                text: "Read and transcribe all the text visible in this document image. Output only the raw text content, preserving the layout and structure as much as possible. Do not add any commentary or descriptions.",
              },
            ],
          },
        ],
        max_tokens: 2000,
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`Vision OCR API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";

    if (!text.trim()) {
      return {
        text: "",
        success: false,
        error: "No text extracted from image",
      };
    }

    return {
      text: text.trim(),
      success: true,
      preprocessed: false,
    };
  } catch (error) {
    console.error("Vision OCR error:", error);
    return {
      text: "",
      success: false,
      error: error instanceof Error ? error.message : "OCR failed",
    };
  }
}

/**
 * Check if OCR dependencies are available
 */
export async function checkOCRAvailable(): Promise<{ visionServer: boolean }> {
  try {
    const response = await fetch(`${VISION_OCR_URL}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    return { visionServer: response.ok };
  } catch {
    return { visionServer: false };
  }
}
