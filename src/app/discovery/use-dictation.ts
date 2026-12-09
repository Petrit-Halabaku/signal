"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DICTATION_LANG,
  MAX_RECORDING_MS,
  SAMPLE_RATE,
  canRunModel,
  detectDictation,
  onDeviceRecognizer,
  recognitionErrorMessage,
  toMono,
  transcriptOf,
  type DictationEngine,
  type SpeechRecognitionLike,
} from "./dictation";

export type DictationState =
  | { phase: "idle"; message: string }
  | { phase: "preparing"; message: string }
  | { phase: "listening"; message: string }
  | { phase: "transcribing"; message: string }
  | { phase: "error"; message: string };

const idle: DictationState = { phase: "idle", message: "" };
const noop = () => () => {};

type WorkerReply =
  | { type: "ready" }
  | { type: "result"; text: string }
  | { type: "error"; message: string };

// onText receives the spoken words only; the form decides how to merge them.
export function useDictation(onText: (spoken: string, final: boolean) => void) {
  // Feature detection runs on the client only, so the server renders no
  // microphone button and hydration never disagrees.
  const engine = useSyncExternalStore<DictationEngine | null>(
    noop,
    () => detectDictation(),
    () => null,
  );
  const [state, setState] = useState<DictationState>(idle);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(
    () => () => {
      clearTimer();
      recognition.current?.abort();
      recorder.current?.stream.getTracks().forEach((track) => track.stop());
      worker.current?.terminate();
    },
    [],
  );

  const startOnDevice = useCallback(async (): Promise<boolean> => {
    const Recognizer = onDeviceRecognizer();
    if (!Recognizer) return false;
    const options = { langs: [DICTATION_LANG], processLocally: true };
    let status = await Recognizer.available(options);
    if (status === "unavailable") return false;
    if (status !== "available") {
      setState({
        phase: "preparing",
        message:
          "Downloading the browser's English speech pack (first use only)…",
      });
      const installed = await Recognizer.install(options).catch(() => false);
      status = installed ? await Recognizer.available(options) : "unavailable";
      if (status !== "available") return false;
    }

    const session = new Recognizer();
    session.processLocally = true; // Required: never fall back to the cloud.
    session.lang = DICTATION_LANG;
    session.interimResults = true;
    session.continuous = false;
    session.maxAlternatives = 1;
    session.onresult = (event) => {
      const results = event.results;
      const final = results.length > 0 && results[results.length - 1].isFinal;
      onTextRef.current(transcriptOf(results), final);
    };
    session.onerror = (event) => {
      const message = recognitionErrorMessage(event.error);
      setState(message ? { phase: "error", message } : idle);
    };
    session.onend = () => {
      clearTimer();
      recognition.current = null;
      setState((current) => (current.phase === "error" ? current : idle));
    };
    recognition.current = session;
    session.start();
    timer.current = setTimeout(() => session.stop(), MAX_RECORDING_MS);
    setState({
      phase: "listening",
      message: "Listening on this device… Press again to stop.",
    });
    return true;
  }, []);

  const modelWorker = useCallback(() => {
    worker.current ??= new Worker(
      new URL("./moonshine.worker.ts", import.meta.url),
      {
        type: "module",
      },
    );
    return worker.current;
  }, []);

  const transcribe = useCallback(
    async (chunks: Blob[], type: string) => {
      setState({
        phase: "transcribing",
        message: "Transcribing in your browser…",
      });
      try {
        const bytes = await new Blob(chunks, { type }).arrayBuffer();
        const context = new AudioContext({ sampleRate: SAMPLE_RATE });
        const decoded = await context.decodeAudioData(bytes);
        void context.close();
        const channels = Array.from(
          { length: decoded.numberOfChannels },
          (_, index) => decoded.getChannelData(index),
        );
        const audio = toMono(channels);
        const target = modelWorker();
        const reply = await new Promise<WorkerReply>((resolve) => {
          target.onmessage = (event: MessageEvent<WorkerReply>) => {
            if (event.data.type !== "ready") resolve(event.data);
          };
          target.onerror = () =>
            resolve({
              type: "error",
              message: "The speech model failed to load.",
            });
          target.postMessage({ type: "transcribe", audio }, [audio.buffer]);
        });
        if (reply.type === "result") {
          onTextRef.current(reply.text, true);
          setState(idle);
        } else {
          setState({
            phase: "error",
            message:
              "The in-browser speech model could not run. Type the search instead.",
          });
        }
      } catch {
        setState({
          phase: "error",
          message: "The recording could not be read. Try again.",
        });
      }
    },
    [modelWorker],
  );

  const startModel = useCallback(async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setState({
        phase: "error",
        message:
          "Microphone access was blocked. Allow it in the browser to dictate.",
      });
      return;
    }
    // Start the one-time model download while the person speaks.
    modelWorker().postMessage({ type: "load" });
    const chunks: Blob[] = [];
    const media = new MediaRecorder(stream);
    media.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    media.onstop = () => {
      clearTimer();
      stream.getTracks().forEach((track) => track.stop());
      recorder.current = null;
      if (chunks.length === 0) setState(idle);
      else void transcribe(chunks, media.mimeType);
    };
    recorder.current = media;
    media.start();
    timer.current = setTimeout(() => media.stop(), MAX_RECORDING_MS);
    setState({
      phase: "listening",
      message: "Recording in your browser… Press again to stop.",
    });
  }, [modelWorker, transcribe]);

  const toggle = useCallback(async () => {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    if (recorder.current) {
      recorder.current.stop();
      return;
    }
    if (state.phase === "preparing" || state.phase === "transcribing") return;
    setState({ phase: "preparing", message: "Starting dictation…" });
    try {
      if (engine === "on-device" && (await startOnDevice())) return;
    } catch {
      // Fall through to the in-browser model.
    }
    if (canRunModel()) {
      await startModel();
      return;
    }
    setState({
      phase: "error",
      message: "On-device speech recognition is not available in this browser.",
    });
  }, [engine, startModel, startOnDevice, state.phase]);

  return { engine, state, toggle };
}
