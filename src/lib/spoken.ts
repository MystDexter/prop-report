/**
 * Captions are written for the eye ("£1,600"); some voices read "£" as dollars.
 * `toSpoken` rewrites a caption for the ear ("1,600 pounds") and returns, for every
 * character of the caption, where it landed in the spoken text, so timings that the
 * voice reports for the spoken text can be mapped back onto the caption.
 */
export function toSpoken(caption: string): { spoken: string; map: number[] } {
  let spoken = "";
  const map: number[] = [];
  const re = /£(\d[\d,]*(?:\.\d+)?)/g;
  let last = 0;
  for (const m of caption.matchAll(re)) {
    const at = m.index!;
    // Text before the amount is copied as it is.
    for (let i = last; i < at; i++) {
      map.push(spoken.length);
      spoken += caption[i];
    }
    const amount = m[1];
    // "£" is said with the number, so it maps to the number's start.
    map.push(spoken.length);
    for (const ch of amount) {
      map.push(spoken.length);
      spoken += ch;
    }
    spoken += " pounds";
    last = at + m[0].length;
  }
  for (let i = last; i < caption.length; i++) {
    map.push(spoken.length);
    spoken += caption[i];
  }
  return { spoken, map };
}
