// Hints chosen by the kind of mistake (see diagnose.ts). They point at the step to re-check and never give the answer.
import type { Tag } from "./diagnose.ts";
type Text = { en: string; bn: string };
export const TAG_HINTS: Partial<Record<Tag, Text>> = {
  power_of_ten: { en: "The digits are right, but check how many zeros there are, or where the decimal point goes.", bn: "অঙ্কগুলো ঠিক আছে, কিন্তু কয়টি শূন্য বা দশমিক বিন্দু কোথায় বসবে আবার দেখো।" },
  digits_swapped: { en: "Two digits are in the wrong places. Check each place again.", bn: "দুটি অঙ্কের জায়গা অদলবদল হয়ে গেছে। প্রতিটি ঘর আবার দেখো।" },
  one_digit_off: { en: "One digit is not right. Check each column again, including carrying.", bn: "একটি অঙ্ক ঠিক হয়নি। হাতে রাখা সহ প্রতিটি ঘর আবার দেখো।" },
  sign_error: { en: "Check the sign of your answer.", bn: "উত্তরের চিহ্নটা আবার দেখো।" },
  small_slip: { en: "You are very close. Check your working once more, step by step.", bn: "তুমি খুব কাছাকাছি আছো। হিসাবটা ধাপে ধাপে আরেকবার মিলিয়ে দেখো।" },
  most_digits_right: { en: "Most digits are right. Find the step where it first goes wrong.", bn: "বেশিরভাগ অঙ্ক ঠিক আছে। কোন ধাপে প্রথম ভুল হয়েছে খুঁজে দেখো।" },
  wrong_operation: { en: "Read the sign in the question again. Which operation does it ask for?", bn: "প্রশ্নের চিহ্নটা আবার পড়ো। কোন কাজ করতে বলা হয়েছে?" },
  divided_wrong_way: { en: "The first number is divided by the second number.", bn: "প্রথম সংখ্যাকে দ্বিতীয় সংখ্যা দিয়ে ভাগ করতে হয়।" },
  forgot_carry: { en: "When a column adds up to 10 or more, write the ones digit and carry the rest to the next column.", bn: "কোনো ঘরের যোগফল ১০ বা তার বেশি হলে এককের অঙ্ক লেখো আর বাকিটা পরের ঘরে হাতে রাখো।" },
  forgot_borrow: { en: "In each column, subtract the bottom digit from the top digit. If the top digit is smaller, borrow 10 from the next column.", bn: "প্রতিটি ঘরে উপরের অঙ্ক থেকে নিচের অঙ্ক বিয়োগ করো। উপরের অঙ্ক ছোট হলে পরের ঘর থেকে ১০ ধার নাও।" },
  no_place_value: { en: "Each digit has a place value. Shift each row one place to the left before you add the rows.", bn: "প্রতিটি অঙ্কের একটি স্থানীয় মান আছে। সারিগুলো যোগ করার আগে প্রতিটি সারি এক ঘর বাঁয়ে সরাও।" },
  remainder_missing: { en: "The quotient is right. Is anything left over after dividing?", bn: "ভাগফল ঠিক আছে। ভাগ করার পর কিছু বাকি থাকে কি?" },
  remainder_wrong: { en: "The quotient is right. Check the remainder: divisor × quotient + remainder should give the number you started with.", bn: "ভাগফল ঠিক আছে। ভাগশেষ দেখো: ভাজক × ভাগফল + ভাগশেষ = ভাজ্য হতে হবে।" },
  remainder_too_big: { en: "The remainder must be smaller than the divisor. Divide once more.", bn: "ভাগশেষ সবসময় ভাজকের চেয়ে ছোট হয়। আরেকবার ভাগ করো।" },
  different_form: { en: "The value is right. Write it in the form the question asks for.", bn: "মান ঠিক আছে। প্রশ্নে যেভাবে চেয়েছে সেভাবে লেখো।" },
  flipped_fraction: { en: "Check which number goes on top and which goes on the bottom.", bn: "কোন সংখ্যা উপরে আর কোনটা নিচে বসবে আবার দেখো।" },
};
/**
 * The hint to show after a wrong answer. The first hint is chosen by the mistake; later hints are the item's own,
 * so the number of hints (and when the answer is revealed) is unchanged.
 */
export function pickHint(itemHints: string[], hintsUsed: number, tag: Tag | null, lang: "bn" | "en"): string | null {
  if (hintsUsed >= itemHints.length) return null;
  if (hintsUsed === 0 && tag && TAG_HINTS[tag]) return TAG_HINTS[tag]![lang];
  return itemHints[hintsUsed];
}
