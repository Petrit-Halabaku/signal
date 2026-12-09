/// <reference lib="webworker" />
// Runs Moonshine speech-to-text in a worker so the page stays responsive.
// It receives 16 kHz mono samples and returns text. Nothing is uploaded:
// the only network requests are the one-time model and runtime downloads.
import { env, pipeline } from "@huggingface/transformers";
import { MOONSHINE_MODEL } from "./dictation";

type Transcriber = (
  audio: Float32Array,
) => Promise<{ text: string } | { text: string }[]>;

env.allowLocalModels = false;

let transcriber: Promise<Transcriber> | null = null;

async function load(): Promise<Transcriber> {
  const gpu = (
    navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }
  ).gpu;
  const webgpu = Boolean(gpu && (await gpu.requestAdapter().catch(() => null)));
  // Full-precision encoder: quantized encoders garble short utterances.
  const asr = await pipeline("automatic-speech-recognition", MOONSHINE_MODEL, {
    device: webgpu ? "webgpu" : "wasm",
    dtype: {
      encoder_model: "fp32",
      decoder_model_merged: webgpu ? "q4" : "q8",
    },
  });
  return asr as unknown as Transcriber;
}

self.onmessage = async (
  event: MessageEvent<
    { type: "load" } | { type: "transcribe"; audio: Float32Array }
  >,
) => {
  try {
    transcriber ??= load();
    const asr = await transcriber;
    if (event.data.type === "load") {
      self.postMessage({ type: "ready" });
      return;
    }
    const output = await asr(event.data.audio);
    const text = Array.isArray(output)
      ? output.map((part) => part.text).join(" ")
      : output.text;
    self.postMessage({ type: "result", text });
  } catch (error) {
    transcriber = null;
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
