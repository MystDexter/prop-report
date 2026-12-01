/**
 * Records the Watch view's narration with ElevenLabs.
 *
 * Sends each chapter's caption text to ElevenLabs' text-to-speech "with timestamps"
 * endpoint, saves the audio to public/narration/, and writes src/data/narration.json
 * with each chapter's text, length and per-character timings (used to keep the
 * highlighted caption and the animation in step with the voice).
 *
 * Chapters whose text, voice and model haven't changed are skipped, so re-running
 * after a data update only re-records what changed.
 *
 * Usage:  npm run narration            (reads .env.local)
 *         npm run narration -- --force (re-record every chapter)
 *
 * Needs ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID; ELEVENLABS_MODEL_ID is optional.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildShortData, chapterSentences, type NarrationChapter, type NarrationFile } from "../src/lib/short";
import { toSpoken } from "../src/lib/spoken";

// ELEVENLABS_API_BASE is only for testing against a stand-in server.
const API = `${process.env.ELEVENLABS_API_BASE || "https://api.elevenlabs.io"}/v1/text-to-speech`;
const OUT_DIR = join(process.cwd(), "public", "narration");
const MANIFEST = join(process.cwd(), "src", "data", "narration.json");

const apiKey = process.env.ELEVENLABS_API_KEY;
const voiceId = process.env.ELEVENLABS_VOICE_ID;
const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";
const force = process.argv.includes("--force");

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

async function record(text: string): Promise<{ audio: Buffer; alignment: Alignment }> {
  const res = await fetch(`${API}/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": apiKey!, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as { audio_base64: string; alignment: Alignment | null };
  if (!body.alignment) throw new Error("ElevenLabs returned no timings for this text");
  return { audio: Buffer.from(body.audio_base64, "base64"), alignment: body.alignment };
}

/**
 * One start time per character of the caption. ElevenLabs times the spoken text
 * (e.g. "1,600 pounds"); `map` says where each caption character landed in it.
 */
function charTimes(spoken: string, map: number[], a: Alignment): number[] {
  // Times for each character of the spoken text, from ElevenLabs' alignment of it.
  const spokenTimes: number[] = [];
  let k = 0;
  for (const ch of spoken) {
    // The alignment normally matches the text one to one; if it skips a character, reuse the last time.
    if (a.characters[k] === ch) {
      spokenTimes.push(a.character_start_times_seconds[k]);
      k++;
    } else {
      spokenTimes.push(spokenTimes.at(-1) ?? 0);
    }
  }
  return map.map((j) => Math.round((spokenTimes[j] ?? 0) * 100) / 100);
}

async function main() {
  if (!apiKey || !voiceId) {
    console.error("Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (see .env.example), then run again.");
    process.exit(1);
  }
  mkdirSync(OUT_DIR, { recursive: true });
  const previous: NarrationFile = existsSync(MANIFEST)
    ? JSON.parse(readFileSync(MANIFEST, "utf8"))
    : { voiceId: null, modelId: null, chapters: [] };

  const texts = chapterSentences(buildShortData()).map((s) => s.join(" "));
  const chapters: (NarrationChapter | null)[] = [];

  for (const [i, text] of texts.entries()) {
    const { spoken, map } = toSpoken(text);
    // The hash covers the spoken wording too, so a change to how amounts are said re-records.
    const hash = createHash("sha256").update([voiceId, modelId, spoken].join("\n")).digest("hex").slice(0, 10);
    const file = `ch${i + 1}-${hash}.mp3`;
    const old = previous.chapters[i];
    if (!force && old && old.file === file && existsSync(join(OUT_DIR, file))) {
      console.log(`Chapter ${i + 1}: unchanged, kept ${file}`);
      chapters.push(old);
      continue;
    }
    process.stdout.write(`Chapter ${i + 1}: recording \"${spoken}\"... `);
    const { audio, alignment } = await record(spoken);
    writeFileSync(join(OUT_DIR, file), audio);
    if (old?.file && old.file !== file && existsSync(join(OUT_DIR, old.file))) unlinkSync(join(OUT_DIR, old.file));
    const duration = Math.max(...alignment.character_end_times_seconds);
    chapters.push({ text, file, duration: Math.round(duration * 100) / 100, charTimes: charTimes(spoken, map, alignment) });
    console.log(`${duration.toFixed(1)}s`);
  }

  const out: NarrationFile = { voiceId, modelId, chapters };
  writeFileSync(MANIFEST, JSON.stringify(out) + "\n");
  console.log(`Wrote ${MANIFEST}. Commit public/narration/ and src/data/narration.json.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
