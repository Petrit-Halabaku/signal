// Voice dictation for the Discovery query. Audio never leaves the browser:
// either the browser's own on-device recognizer runs with processLocally
// required, or the Moonshine model runs in a Web Worker. There is no cloud
// recognition path, because a spoken insurance search can reveal health or
// family circumstances. Research: docs/research/VOICE-DICTATION-AND-DRAFT-MODEL.md

export const DICTATION_LANG = "en-US";

// Moonshine base, MIT, English. Weights come from Hugging Face and the ONNX
// runtime from jsDelivr on first use only; the browser caches both.
export const MOONSHINE_MODEL = "onnx-community/moonshine-base-ONNX";

// Long enough for "term life insurance cost for smokers", short enough that
// a forgotten microphone stops on its own.
export const MAX_RECORDING_MS = 8_000;
export const SAMPLE_RATE = 16_000;

export type DictationEngine = "on-device" | "in-browser-model";

export type OnDeviceStatus =
  "available" | "downloadable" | "downloading" | "unavailable";

type AvailabilityOptions = { langs: string[]; processLocally?: boolean };

export type SpeechRecognitionResultLike = {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
};

export type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  processLocally: boolean;
  onresult:
    | ((event: { results: ArrayLike<SpeechRecognitionResultLike> }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

export type SpeechRecognitionCtor = {
  new (): SpeechRecognitionLike;
  available(options: AvailabilityOptions): Promise<OnDeviceStatus>;
  install(options: AvailabilityOptions): Promise<boolean>;
};

type DictationGlobal = {
  SpeechRecognition?: unknown;
  navigator?: { mediaDevices?: { getUserMedia?: unknown } };
  MediaRecorder?: unknown;
  Worker?: unknown;
  WebAssembly?: unknown;
  AudioContext?: unknown;
};

// Only the unprefixed constructor with the static availability check can
// promise on-device processing. The prefixed webkitSpeechRecognition (Safari,
// older Chrome) may send audio to a vendor's servers, so it is never used.
export function onDeviceRecognizer(
  scope: DictationGlobal = globalThis as DictationGlobal,
): SpeechRecognitionCtor | null {
  const ctor = scope.SpeechRecognition;
  if (typeof ctor !== "function") return null;
  const candidate = ctor as {
    available?: unknown;
    install?: unknown;
    prototype?: object;
  };
  if (typeof candidate.available !== "function") return null;
  if (typeof candidate.install !== "function") return null;
  if (!candidate.prototype || !("processLocally" in candidate.prototype))
    return null;
  return ctor as SpeechRecognitionCtor;
}

export function canRunModel(
  scope: DictationGlobal = globalThis as DictationGlobal,
): boolean {
  return (
    typeof scope.navigator?.mediaDevices?.getUserMedia === "function" &&
    typeof scope.MediaRecorder === "function" &&
    typeof scope.Worker === "function" &&
    typeof scope.WebAssembly === "object" &&
    typeof scope.AudioContext === "function"
  );
}

export function detectDictation(
  scope: DictationGlobal = globalThis as DictationGlobal,
): DictationEngine | null {
  if (onDeviceRecognizer(scope)) return "on-device";
  if (canRunModel(scope)) return "in-browser-model";
  return null;
}

// Recognizers add sentence punctuation and capitals that a keyword search
// does not want. Hashtags survive, because "#" is kept.
export function cleanTranscript(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[.,!?;:"“”]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// Dictation adds to what is already typed rather than replacing it.
export function mergeQuery(typed: string, spoken: string): string {
  const words = cleanTranscript(spoken);
  const base = typed.trim();
  if (!words) return base;
  return (base ? `${base} ${words}` : words).slice(0, 320);
}

export function transcriptOf(
  results: ArrayLike<SpeechRecognitionResultLike>,
): string {
  let text = "";
  for (let index = 0; index < results.length; index += 1) {
    text += `${results[index][0].transcript} `;
  }
  return text;
}

const recognitionErrors: Record<string, string> = {
  "not-allowed":
    "Microphone access was blocked. Allow it in the browser to dictate.",
  "service-not-allowed": "This browser refused on-device speech recognition.",
  "audio-capture": "No microphone was found.",
  "no-speech": "No speech was heard. Try again.",
  "language-not-supported":
    "On-device recognition for English is not available in this browser.",
  network: "On-device recognition is not available, so nothing was sent.",
};

export function recognitionErrorMessage(code: string): string | null {
  if (code === "aborted") return null;
  return (
    recognitionErrors[code] ?? "Dictation stopped unexpectedly. Try again."
  );
}

// Downmix to mono. decodeAudioData on a 16 kHz AudioContext has already
// resampled the recording to the rate Moonshine expects.
export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const length = channels[0].length;
  const mono = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < length; index += 1) {
      mono[index] += channel[index] / channels.length;
    }
  }
  return mono;
}
