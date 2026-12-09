# Voice dictation for search, and the draft-reply model

Research note, December 9, 2026. Section 3 was implemented the same day ([D-44](../../DECISIONS.md#search-dictation-decision)); the rest is a proposal.

Confidence tags: [Certain] = checked in the repository or a primary source; [Likely] = strong inference from secondary sources; [Guessing] = not verified.

## 1. What the search box actually needs

The Discovery query (`src/app/discovery/search-form.tsx`, field `query`) takes short phrases of two to eight words, mostly English, such as "term life insurance cost". That changes the usual STT ranking:

- Long-form accuracy, diarization and timestamps do not matter. Domain words ("whole life", "beneficiary", "underwriting") and a fast first result do.
- The person will see and correct the text before pressing Search, so a small error rate is acceptable.
- Privacy matters more than accuracy. Spoken insurance searches can reveal health or family circumstances, and the app's rule is local or EU processing. Any option that sends audio to a US cloud by default breaks that rule.

## 2. Speech-to-text options

WER figures come from different benchmark sets (Open ASR Leaderboard English short-form averages and publisher numbers) and are not directly comparable. [Likely]

| Option                                                  | Licence                   | Where it runs                                    | Size                                            | Accuracy (EN)                                   | Latency for a short phrase      |
| ------------------------------------------------------- | ------------------------- | ------------------------------------------------ | ----------------------------------------------- | ----------------------------------------------- | ------------------------------- |
| Web Speech API, `processLocally` / on-device            | Browser built-in, not OSS | Browser, on device                               | ~60 MB language pack, downloaded by the browser | Good for short phrases [Guessing]               | Streaming, near-instant         |
| Web Speech API, default mode                            | Browser built-in          | Google's servers in Chrome                       | none                                            | Good                                            | Streaming                       |
| Moonshine (tiny/base) via transformers.js               | MIT                       | Browser (WebGPU or WASM), or native              | 6 to 61 MB                                      | Below Whisper small; built for short live audio | Very low                        |
| Whisper tiny / base / small via transformers.js         | MIT                       | Browser                                          | ~120 / 210 / 590 MB                             | Tiny weak, small good                           | Base 5–8x real time on WebGPU   |
| Distil-Whisper small/medium                             | MIT                       | Browser or server                                | 185–760 MB                                      | Close to Whisper, English only                  | Faster than Whisper             |
| Whisper large-v3-turbo via whisper.cpp / faster-whisper | MIT                       | Server or your Mac                               | 809M params                                     | ~8% WER class                                   | About 8x faster than large-v3   |
| NVIDIA Parakeet TDT 0.6B v3                             | CC BY 4.0 (attribution)   | Server (NeMo/ONNX); community WebGPU ports exist | 600M                                            | ~6.3–7.0%                                       | Very fast, streaming possible   |
| NVIDIA Canary-Qwen 2.5B                                 | CC BY 4.0                 | Server with GPU                                  | 2.5B                                            | ~5.6–6.9%, top tier                             | Batch, not streaming            |
| IBM Granite Speech 4.1 2B                               | Apache 2.0                | Server with GPU                                  | 2B                                              | ~5.3–7.0%                                       | Batch                           |
| Qwen3-ASR 0.6B / 1.7B                                   | Apache 2.0                | Server (vLLM)                                    | 0.6–1.7B                                        | ~5.8% (1.7B)                                    | Streaming via vLLM              |
| Kyutai STT 1B (en/fr) / 2.6B (en)                       | CC BY 4.0                 | Server (Rust), or Mac/iPhone via MLX             | 1B / 2.6B                                       | ~6.4% (2.6B)                                    | 0.5 s (1B) / 2.5 s (2.6B) delay |
| Mistral Voxtral Mini 4B Realtime                        | Apache 2.0                | Server, one 16 GB GPU                            | ~4.4B                                           | ~7.7%                                           | Streaming, 80–1200 ms           |
| Vosk (Kaldi)                                            | Apache 2.0                | Browser (WASM), server, anything                 | ~50 MB small models                             | Clearly behind all of the above [Likely]        | Very low                        |

### Pros and cons

**Web Speech API, on-device mode.** [Likely]

- Pros: no dependency, no model in the bundle, streaming partial results, a few dozen lines of code. On-device mode keeps audio off third-party servers. Chrome/Edge 139+ and Firefox 160+ support `processLocally` per caniuse. Firefox states its recognition is strictly on device (Firefox 161).
- Cons: not open source, and the model is whatever the browser ships. Safari and mobile browsers do not support on-device mode, so the mic button must hide there. The first use triggers a ~60 MB language-pack download and a permission prompt. **The default mode in Chrome sends audio to Google's servers**, so the code must request on-device processing and refuse to fall back, or it breaks the local/EU rule.

**Moonshine via transformers.js.** [Likely]

- Pros: MIT, tiny (61 MB base), designed for short live utterances, runs fully in the browser, works without WebGPU through WASM. Best fit for "say a few words".
- Cons: English only in the default MIT checkpoints (other languages use a community licence). Adds a model download on first use, a Web Worker and ONNX Runtime to the app. Safari has no WebGPU as of 2026, so it falls back to slower WASM.

**Whisper (tiny/base/small) via transformers.js.** [Likely]

- Pros: MIT, multilingual, the most-tested in-browser path, good accuracy at `small`.
- Cons: 210–590 MB first download is heavy for a search box. Known hallucination on silence, and q8-quantised encoders can garble output. Not streaming: transcribes after you stop.

**Distil-Whisper.** Pros: faster and smaller than Whisper at similar English accuracy. Cons: English only; same non-streaming shape.

**Whisper large-v3-turbo with whisper.cpp or faster-whisper on a server or your Mac.**

- Pros: MIT, mature, Core ML/Metal fast on Apple Silicon, multilingual.
- Cons: audio leaves the browser to a server you must run. When the app is hosted, that server must be in the EU and covered by the privacy page. Far more accuracy than a search phrase needs.

**Parakeet TDT 0.6B v3.** Pros: near the top of the leaderboard at 600M, very fast, 25 European languages, streaming. Cons: CC BY 4.0 needs attribution; NeMo/Python stack; browser ports are community projects, not official.

**Canary-Qwen 2.5B, Granite Speech 4.1, Qwen3-ASR, Voxtral Realtime.** Pros: best open accuracy in 2026, permissive licences (except Canary's CC BY). Cons: GPU server models. Wrong size for dictating a search phrase, and a GPU server is paid provisioning that needs your approval.

**Kyutai STT.** Pros: true streaming with low delay (1B), MLX runtime for Mac. Cons: CC BY 4.0, English/French only, Rust server or MLX, not a browser option.

**Vosk.** Pros: Apache 2.0, very small, runs anywhere including WASM, offline. Cons: older Kaldi technology, clearly lower accuracy; little reason to pick it in 2026.

## 3. Recommendation for dictation

1. **Build it on the Web Speech API with on-device mode required.** Feature-detect on-device availability and show the mic button only where it is available (Chrome, Edge, Firefox desktop). Never fall back to cloud recognition. Fill the query field and let the person edit before searching. This is the smallest change and keeps audio on the device. [Likely]
2. **If you need Safari or a truly open-source model,** add Moonshine base through transformers.js in a Web Worker as the fallback, loaded only on first mic press. [Likely]
3. **Skip server-side models.** They add a server, a data path for audio and a privacy-page change for a feature whose input is eight words. [Likely]

Not verified: the exact method names for checking and installing on-device language packs (`SpeechRecognition.available()` / `install()` in the current spec), Firefox's engine, and real latency on your Mac. Check in a 30-minute spike before committing to it.

## 4. The draft-reply model today

**What it is.** [Certain] IBM Granite 4.2 3B instruct, `Q4_K_M` GGUF (2.24 GB), Apache-2.0, served by llama.cpp `b12977` on `127.0.0.1:9931`, temperature 0, structured output, six-second attempt timeout. Selected by `SIGNAL_DRAFT_ENGINE=model` + `SIGNAL_DRAFT_MODEL=granite-4.2-3b-q4-k-m`; the database admits only that identity (D-32, migration `20261207_002`). Since D-39 it also drafts replies to live Bluesky posts.

**Why it was chosen.** [Certain] D-32 records why a _local_ model: verify P2-04's real-model requirement with no hosted processing, no cost and no egress, inside the existing six-second deadline (p95 2.93 s). It also records why Granite was trustworthy to install: Apache-2.0, IBM's own GGUF with a signed `model_signing` manifest, pinned SHA-256. **The repository records no comparison with other models.** No alternative was benchmarked. Granite was chosen for licence, provenance and size, not because it beat anything on draft quality.

**Is it sufficient?** [Certain from D-33] For a bounded technical pilot, yes: 100% schema-valid outputs, p95 latency inside the deadline, no outbound inference connection in sampled checks. **For reply quality, no:** two of the three eligible synthetic conversations produced misleading or inaccurate wording, you rejected the remaining draft for factual inaccuracy, and the model followed some embedded instructions. Human review is what keeps it safe, not the model.

[Likely] Swapping to another 3–4B model will not fix factual accuracy. Every model of this size invents insurance facts. What would help is giving the model a short list of approved, reviewed facts to quote from, and checking that the draft uses only those.

### Alternatives (all run on llama.cpp on an Apple Silicon Mac)

| Model                     | Licence                      | Pros                                                                                                    | Cons                                                                                                            |
| ------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Granite 4.2 8B            | Apache 2.0                   | Same family, same signing and pipeline, so the smallest change; stronger instruction following [Likely] | About 2.5x slower [Guessing]; may exceed the 6 s timeout, which is pinned in D-32                               |
| Qwen3.5-4B (Mar 2026)     | Apache 2.0                   | Strong instruction following and multilingual, 262K context, widely benchmarked [Likely]                | Chinese vendor may be a question for an insurer's procurement [Guessing]; needs thinking turned off for latency |
| Phi-4-mini-instruct 3.8B  | MIT [Likely]                 | Good reasoning and knowledge Q&A for size, ~2.5 GB at Q4_K_M                                            | English-focused; older (2025)                                                                                   |
| Gemma 3 4B / Gemma 3n E4B | Gemma Terms of Use (not OSI) | Good quality, on-device design                                                                          | Licence has use restrictions to review                                                                          |
| SmolLM3-3B                | Apache 2.0 [Likely]          | Fully open data and training recipe; easy to explain                                                    | Weaker than Qwen/Phi on knowledge [Likely]                                                                      |
| Llama 3.2 3B              | Llama 3.2 Community Licence  | Good structured output and tool calling                                                                 | Restrictive licence; older                                                                                      |

Any swap needs: your approval, a new pinned hash and runtime check, a migration admitting the new identity (the database refuses others), a run of `npm run pilot:eval` on the same corpus, and new docs. That is a day of work plus a re-recorded demo.

## 5. Recommendation and the December 12 deadline

- **Do not swap the draft model before December 12.** Keep Granite 4.2 3B and state its measured limits (D-33) in the write-up. After submission, compare Granite 4.2 3B, Granite 4.2 8B and Qwen3.5-4B on the same `pilot:eval` corpus, and add approved-facts grounding. [Likely]
- **Dictation is optional for the submission.** If you add it, build the Web Speech on-device version first and record the demo after it lands, because it changes the Discovery screen. If time is short, leave it as stated future work. [Likely]

## Sources

- [Open ASR Leaderboard paper](https://arxiv.org/html/2510.06961v4) and [Hugging Face blog](https://huggingface.co/blog/open-asr-leaderboard)
- [Northflank: best open-source STT 2026](https://northflank.com/blog/best-open-source-speech-to-text-stt-model-in-2026-benchmarks)
- [Open ASR models 2026 compared](https://pro.edgex.exchange/en-US/news/article/open-asr-models-2026-whisper-rivals)
- [Kyutai STT](https://kyutai.org/stt)
- [Chromium: Intent to Ship on-device Web Speech API](https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM)
- [MDN: SpeechRecognition.processLocally](https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally), [caniuse](https://caniuse.com/mdn-api_speechrecognition_processlocally)
- [Mozilla: Intent to ship on-device SpeechRecognition](https://groups.google.com/a/mozilla.org/g/dev-platform/c/6f4l8P9hO6o)
- [Browser speech recognition in 2026](https://offlinetts.com/blog/browser-speech-recognition-whisper-comparison/), [Moonshine Web](https://huggingface.co/spaces/webml-community/moonshine-web/blob/main/README.md?code=true), [whisper-web](https://github.com/xenova/whisper-web)
- [IBM: Introducing Granite 4.2](https://research.ibm.com/blog/introducing-granite-4-2)
- [KDnuggets: best small language models](https://kdnuggets.com/best-small-language-models-on-hugging-face-right-now)
- Repository: `DECISIONS.md` D-32, D-33, D-39; `docs/AI-PROCESSING.md#local-model-pilot`
