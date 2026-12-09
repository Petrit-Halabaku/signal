import { describe, expect, it } from "vitest";
import {
  canRunModel,
  cleanTranscript,
  detectDictation,
  mergeQuery,
  onDeviceRecognizer,
  recognitionErrorMessage,
  toMono,
  transcriptOf,
} from "../../src/app/discovery/dictation";

function OnDevice() {}
OnDevice.prototype.processLocally = false;
OnDevice.available = async () => "available";
OnDevice.install = async () => true;

const modelCapable = {
  navigator: { mediaDevices: { getUserMedia: () => undefined } },
  MediaRecorder: function MediaRecorder() {},
  Worker: function Worker() {},
  WebAssembly: {},
  AudioContext: function AudioContext() {},
};

describe("dictation engine detection", () => {
  it("prefers the browser's on-device recognizer", () => {
    expect(
      detectDictation({ SpeechRecognition: OnDevice, ...modelCapable }),
    ).toBe("on-device");
  });

  it("refuses a recognizer that cannot promise on-device processing", () => {
    function CloudOnly() {}
    CloudOnly.available = async () => "available";
    CloudOnly.install = async () => true;
    expect(onDeviceRecognizer({ SpeechRecognition: CloudOnly })).toBeNull();

    function NoAvailability() {}
    NoAvailability.prototype.processLocally = false;
    expect(
      onDeviceRecognizer({ SpeechRecognition: NoAvailability }),
    ).toBeNull();
  });

  it("never uses the prefixed webkitSpeechRecognition", () => {
    const scope = { webkitSpeechRecognition: OnDevice } as Record<
      string,
      unknown
    >;
    expect(onDeviceRecognizer(scope)).toBeNull();
    expect(detectDictation(scope)).toBeNull();
  });

  it("falls back to the in-browser model when recording is possible", () => {
    expect(detectDictation(modelCapable)).toBe("in-browser-model");
    expect(canRunModel({ ...modelCapable, Worker: undefined })).toBe(false);
  });

  it("offers nothing on the server", () => {
    expect(detectDictation({})).toBeNull();
  });
});

describe("dictated query text", () => {
  it("drops sentence punctuation and capitals but keeps hashtags", () => {
    expect(cleanTranscript(" Term life insurance, cost? ")).toBe(
      "term life insurance cost",
    );
    expect(cleanTranscript("#LifeInsurance quotes.")).toBe(
      "#lifeinsurance quotes",
    );
  });

  it("appends spoken words to what was typed", () => {
    expect(mergeQuery("", "Whole life.")).toBe("whole life");
    expect(mergeQuery("#insurance ", "beneficiary")).toBe(
      "#insurance beneficiary",
    );
    expect(mergeQuery("term", "  ")).toBe("term");
  });

  it("caps the merged query at the field's length", () => {
    expect(mergeQuery("a".repeat(318), "bcdef")).toHaveLength(320);
  });

  it("joins interim and final recognition results", () => {
    const results = [
      { isFinal: true, 0: { transcript: "term life" } },
      { isFinal: false, 0: { transcript: "cost" } },
    ];
    expect(cleanTranscript(transcriptOf(results))).toBe("term life cost");
  });
});

describe("recognition errors", () => {
  it("stays silent when the person stops dictation", () => {
    expect(recognitionErrorMessage("aborted")).toBeNull();
  });

  it("never suggests a cloud fallback", () => {
    for (const code of ["network", "language-not-supported", "unknown"]) {
      expect(recognitionErrorMessage(code)).not.toMatch(/cloud|server/i);
    }
  });
});

describe("audio downmix", () => {
  it("averages channels into one", () => {
    const mono = toMono([new Float32Array([1, 0]), new Float32Array([0, 1])]);
    expect(Array.from(mono)).toEqual([0.5, 0.5]);
    expect(toMono([])).toHaveLength(0);
  });
});
