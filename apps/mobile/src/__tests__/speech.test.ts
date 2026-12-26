jest.mock("expo-speech", () => ({}));
import { cleanForSpeech } from "../lib/speech";

describe("read-aloud text", () => {
  it("says signs between numbers as words", () => {
    expect(cleanForSpeech("3407 × 1406 = 4790242", "en")).toBe("3407 times 1406 equals 4790242");
    expect(cleanForSpeech("৮৪ ÷ ৪", "bn")).toBe("৮৪ ÷ ৪"); // Bangla digits are left to the Bangla voice
  });
  it("keeps normal hyphens and drops markup", () => {
    expect(cleanForSpeech("Step-by-step **idea**", "en")).toBe("Step-by-step idea");
  });
  it("uses Bangla words for Bangla", () => {
    expect(cleanForSpeech("12 + 3", "bn")).toBe("12 যোগ 3");
  });
});
