// Read-aloud (text-to-speech) for lessons. Runs on the phone with the phone's own voice: no text is sent
// anywhere, nothing is recorded and nothing is stored.
import * as Speech from "expo-speech";

// Say maths signs as words, and drop marks the voice would read out loud as noise.
const WORDS = {
  en: { "×": " times ", "÷": " divided by ", "+": " plus ", "−": " minus ", "-": " minus ", "=": " equals ", "/": " over " },
  bn: { "×": " গুণ ", "÷": " ভাগ ", "+": " যোগ ", "−": " বিয়োগ ", "-": " বিয়োগ ", "=": " সমান ", "/": " ভাগ " },
} as const;
export function cleanForSpeech(text: string, lang: "bn" | "en"): string {
  const w = WORDS[lang];
  return text
    .replace(/[*_`#>]/g, "")
    .replace(/(\d)\s*([×÷+−=/-])\s*(?=\d)/g, (_, d, op: string) => `${d}${w[op as keyof typeof w]}`) // only signs between numbers
    .replace(/\s+/g, " ")
    .trim();
}
const LOCALE = { bn: "bn-BD", en: "en-IN" } as const;

export async function hasVoice(lang: "bn" | "en"): Promise<boolean> {
  try { return (await Speech.getAvailableVoicesAsync()).some((v) => v.language.toLowerCase().startsWith(lang)); }
  catch { return true; } // unknown: let the phone try
}
export function speak(text: string, lang: "bn" | "en", onDone: () => void) {
  Speech.stop();
  Speech.speak(cleanForSpeech(text, lang), { language: LOCALE[lang], rate: 0.85, onDone, onStopped: onDone, onError: onDone });
}
export const stopSpeaking = () => Speech.stop();
