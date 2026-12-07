/**
 * Typing shortcuts for the dosage fields. A shortcut turns into Bangla when Space is pressed
 * after it (or when the field is left / Enter is pressed):
 *
 *   Dose      1ml111 → ১ মিলি করে দিনে ৩ বেলা     2s101 → ২ চামচ করে দিনে ২ বেলা
 *             1/2s001 → ½ চামচ করে দিনে ১ বেলা    5ml → ৫ মিলি      1s → ১ চামচ
 *             111 → ১+১+১   101 → ১+০+১   001 → ০+০+১   (tablets: the pattern alone)
 *   Duration  10d → ১০ দিন    2w → ২ সপ্তাহ    1m → ১ মাস
 *
 * In a pattern such as 101 each 1 is one dose of the day, so the count of 1s is the times a day.
 * Bangla digits typed in place of English ones work too (১ml১১১).
 */

const BN = "০১২৩৪৫৬৭৮৯";
const FRACTIONS: Record<string, string> = { "1/2": "½", "1/4": "¼", "3/4": "¾", "1/3": "⅓", "2/3": "⅔" };

/** English digits → Bangla digits ("1.5" → "১.৫", "1/2" → "½"). */
export function bnNum(n: string): string {
  if (FRACTIONS[n]) return FRACTIONS[n];
  return n.replace(/[0-9]/g, (d) => BN[Number(d)]);
}

const toAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));

const UNITS: Record<string, string> = { ml: "মিলি", s: "চামচ" };
const PERIODS: Record<string, string> = { d: "দিন", w: "সপ্তাহ", m: "মাস" };

const timesADay = (pattern: string) => {
  const n = [...pattern].filter((c) => c === "1").length;
  return n > 0 ? `দিনে ${bnNum(String(n))} বেলা` : null;
};

/** The Bangla text for one typed word, or null when the word is not a shortcut. */
export function expandShortcut(word: string): string | null {
  const w = toAscii(word.trim()).toLowerCase();
  const num = String.raw`(\d+(?:\.\d+)?|\d+/\d+)`;

  // amount + unit, with an optional daily pattern: 1ml111, 2s101, 1/2s, 2.5ml
  let m = w.match(new RegExp(`^${num}(ml|s)([01]{3,4})?$`));
  if (m) {
    const amount = `${bnNum(m[1])} ${UNITS[m[2]]}`;
    if (!m[3]) return amount;
    const times = timesADay(m[3]);
    return times ? `${amount} করে ${times}` : amount;
  }
  // daily pattern alone (tablets): 111 → ১+১+১, 101 → ১+০+১, 202 → ২+০+২
  m = w.match(/^([0-2]{3,4})$/);
  if (m && /[12]/.test(m[1])) return [...m[1]].map(bnNum).join("+");
  // duration: 10d, 2w, 1m
  m = w.match(new RegExp(`^${num}(d|w|m)$`));
  if (m) return `${bnNum(m[1])} ${PERIODS[m[2]]}`;
  return null;
}

/** Expands the last word of a whole value (used when the field is left without pressing Space). */
export function expandLastWord(value: string): string {
  const m = value.match(/^([\s\S]*?)(\S+)\s*$/);
  if (!m) return value;
  const exp = expandShortcut(m[2]);
  return exp ? m[1] + exp : value;
}
