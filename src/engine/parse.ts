/**
 * Extract the number a spectator typed from free text.
 * Accepts digits ("23", "#23", "23rd", "1,000") and English words
 * ("twenty three", "twenty-three", "one hundred and five").
 * When several numbers appear, the LAST one wins — spectators who change
 * their mind usually type the new number after the old one.
 */

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
  tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15,
  sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19,
};

const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  twentieth: 20, thirtieth: 30, fortieth: 40, fiftieth: 50, sixtieth: 60, seventieth: 70, eightieth: 80, ninetieth: 90,
};

function parseWords(text: string): number[] {
  const tokens = text.toLowerCase().replace(/-/g, ' ').match(/[a-z]+/g) ?? [];
  const results: number[] = [];
  let current: number | null = null;
  let total = 0;

  const flush = () => {
    if (current !== null || total > 0) results.push(total + (current ?? 0));
    current = null;
    total = 0;
  };

  for (const tok of tokens) {
    if (tok in UNITS) {
      const v = UNITS[tok];
      // "twenty three" → 23; but "three three" is two numbers.
      if (current !== null && !(current % 10 === 0 && current >= 20 && v < 10)) flush();
      current = (current ?? 0) + v;
    } else if (tok in TENS) {
      if (current !== null && current % 100 !== 0) flush();
      current = (current ?? 0) + TENS[tok];
    } else if (tok === 'hundred' || tok === 'hundredth') {
      current = (current ?? 1) * 100;
    } else if (tok === 'thousand') {
      total += (current ?? 1) * 1000;
      current = null;
    } else if (tok === 'and' && (current !== null || total > 0)) {
      continue;
    } else if (tok === 'a' || tok === 'an') {
      // "a hundred"
      flush();
      current = null;
    } else {
      flush();
    }
  }
  flush();
  return results;
}

interface Found {
  value: number;
  index: number;
}

export function parseSpectatorNumber(text: string): number | null {
  if (!text) return null;
  const found: Found[] = [];

  const digitRe = /\d{1,3}(?:,\d{3})+|\d+/g;
  let m: RegExpExecArray | null;
  while ((m = digitRe.exec(text))) {
    found.push({ value: parseInt(m[0].replace(/,/g, ''), 10), index: m.index });
  }

  // Word numbers: locate each run of number words so we can order by position.
  const wordRunRe =
    /\b(?:(?:a|an|and|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|fortieth|fiftieth|sixtieth|seventieth|eightieth|ninetieth|hundredth)(?:[\s-]+|\b))+/gi;
  while ((m = wordRunRe.exec(text))) {
    for (const v of parseWords(m[0])) found.push({ value: v, index: m.index });
  }

  if (found.length === 0) return null;
  found.sort((a, b) => a.index - b.index);
  const last = found[found.length - 1].value;
  return Number.isSafeInteger(last) ? last : null;
}
