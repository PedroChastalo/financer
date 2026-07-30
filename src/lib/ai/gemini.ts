import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GOOGLE_GEMINI_API_KEY;

if (!apiKey) {
  console.warn(
    "GOOGLE_GEMINI_API_KEY não configurada. LLM parser não funcionará.",
  );
}

export const gemini = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const GEMINI_MODEL = "gemini-2.5-flash";
