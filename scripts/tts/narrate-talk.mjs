// Voices the speaker notes of a talk deck, slide by slide, in Turkish and in English, in Ekrem's cloned
// ElevenLabs voice. Writes <deck>/audio/<lang>-<slide>-<hash>.mp3 and the list the deck reads
// (<deck>/audio/narration.js). The text is the deck's own notes: <aside class="notes" lang="tr|en">.
//
//   node --env-file=.env scripts/tts/narrate-talk.mjs [slide-id ...] [--lang=tr|en] [--dry-run] [--local] [--force]
//
// Only slides whose spoken text changed are voiced again (the hash covers voice, model, language and text).
// --dry-run  prints what would be voiced and the character count; spends nothing
// --local    voices with the Mac's own voices (Yelda, Samantha) to test the player; nothing leaves the Mac.
//            Those entries are marked as test, so they are easy to tell from the real ones.
// --force    voices again even when the text is unchanged
//
// In the notes, <p data-s="2"> means "this paragraph reveals step 2": the deck shows that step when the
// narration reaches the paragraph. <p data-live> is said only on stage and is not voiced.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DECK = "public/talks/alive-ai-2026";
const VOICE_ID = "YoS6aGDDEwIDM9n43TdV"; // "MEK", cloned from Ekrem's voice
const MODEL_ID = "eleven_v4";
const MAX_CHARS = 9000; // eleven_v4 takes at most 10,000 characters per request
const LOCAL_VOICE = { tr: "Yelda", en: "Samantha" };
const AUDIO_DIR = join(DECK, "audio");
const LIST_FILE = join(AUDIO_DIR, "narration.js");
const CACHE_DIR = ".cache/narration-talk";

// Written form → spoken form, applied before voicing. The notes on the page stay as written.
const SAY = {
  tr: [
    ["Turkish Technology", "Törkiş Teknolıci"],
    ["Turkish Airlines", "Törkiş Eyrlayns"],
    ["turkishairlines.com", "törkiş eyrlayns nokta kom"],
    ["Digital Lab", "Dicitıl Leb"],
    ["Personal Agent Protocol", "Pörsınıl Eycınt Protokol"],
    ["Poppy", "Popi"],
    ["MCP", "em si pi"],
    ["OpenAPI", "opın ey pi ay"],
    ["token", "tokın"],
    ["ChatGPT", "Çet ci pi ti"],
    ["Claude", "Klod"],
    ["Muse", "Myuz"],
    ["Sierra", "Siera"],
    ["Shopify", "Şopifay"],
    ["Mercury", "Mörkyuri"],
    ["Synchrony", "Sinkroni"],
    // OAuth is not respelled: written as it is, the voice says it the English way ("oh-auth").
    // The first try, "o-oth", came out letter by letter.
    ["Miles&Smiles", "Miles and Smiles"], // English spelling on purpose; "Mayls end Smayls" came out as "Males and Similes"
    ["TK Asistan", "te ka Asistan"],
    ["business class", "biznıs klas"],
    ["chatbot", "çetbot"],
    ["Chatbotla", "Çetbotla"],
    ["1.0", "bir nokta sıfır"],
    ["2025", "iki bin yirmi beş"],
    ["2026", "iki bin yirmi altı"],
    ["9 Ekim", "dokuz Ekim"],
    ["13 Ekim", "on üç Ekim"],
    ["13 Kasım", "on üç Kasım"],
  ],
  en: [
    ["TK Assistant", "T K Assistant"],
    ["turkishairlines.com", "turkish airlines dot com"],
    ["Miles&Smiles", "Miles and Smiles"],
    ["OpenAPI", "Open A P I"],
    ["OAuth", "oh-auth"], // two syllables, as its makers say it
    ["MCP", "M C P"],
    ["1.0", "one point oh"],
  ],
};

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const local = args.includes("--local");
const force = args.includes("--force");
const langs = args.find((a) => a.startsWith("--lang="))?.slice(7).split(",") ?? ["tr", "en"];
const only = args.filter((a) => !a.startsWith("--"));

const unescape = (t) => t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const spoken = (lang, text) =>
  [...SAY[lang]]
    .sort((a, b) => b[0].length - a[0].length) // longest first, so "Turkish Airlines" goes before a shorter match
    .reduce((t, [from, to]) => t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(from)}(?![\\p{L}\\p{N}])`, "gu"), to), text);

// ---- the deck: every slide's notes, per language
const html = readFileSync(join(DECK, "index.html"), "utf8");
const slides = [...html.matchAll(/<section class="slide[^"]*" id="([^"]+)"[^>]*data-title="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].map(([, id, title, body]) => {
  const notes = {};
  for (const [, lang, inner] of body.matchAll(/<aside class="notes" lang="(\w+)">([\s\S]*?)<\/aside>/g)) {
    notes[lang] = [...inner.matchAll(/<p([^>]*)>([\s\S]*?)<\/p>/g)]
      .filter(([, attrs]) => !/\bdata-live\b/.test(attrs))
      .map(([, attrs, text]) => ({ step: attrs.match(/data-s="(\d+)"/)?.[1], text: unescape(text.replace(/<[^>]+>/g, "")).trim() }));
  }
  return { id, title, notes };
});
const unknown = only.filter((k) => !slides.some((s) => s.id === k));
if (unknown.length) throw new Error(`the deck has no slide called ${unknown.join(", ")}`);

const list = existsSync(LIST_FILE)
  ? JSON.parse(readFileSync(LIST_FILE, "utf8").replace(/^[\s\S]*?window\.NARRATION = /, "").replace(/;\s*$/, ""))
  : {};

// Pauses in the audio, as [start, end] pairs: a paragraph break is a pause the voice takes anyway.
function silences(file) {
  const out = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-34dB:d=0.3", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const starts = [...out.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const ends = [...out.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  return starts.map((s, i) => [s, ends[i] ?? s]);
}

// When does each step-revealing paragraph start? Every sentence ends in a pause, but the voice also pauses
// at commas, so there are more pauses than sentence ends. The sentence ends are the pauses that make each
// sentence last as long as its share of the text says: one pass over (sentence, pause) pairs finds them.
// The cue is the end of the pause before the paragraph, so the step lands as its first sentence begins.
function cuesFor(file, parts, paras, seconds) {
  const sentences = parts.flatMap((part, i) => part.split(/(?<=[.?!])\s+/).map((t, k) => ({ chars: t.length, para: i, first: k === 0 })));
  const gaps = silences(file).filter(([s, e]) => s > 0.2 && e < seconds - 0.2);
  const n = sentences.length;
  const starts = new Array(n).fill(0); // when each sentence begins
  if (gaps.length >= n - 1) {
    const speech = seconds - gaps.reduce((t, [s, e]) => t + (e - s), 0);
    const per = speech / sentences.reduce((t, x) => t + x.chars, 0);
    // points[j]: a place a sentence may begin: the start of the audio, then the end of each pause
    const begin = [0, ...gaps.map((g) => g[1])];
    const end = [...gaps.map((g) => g[0]), seconds]; // end[j]: where speech stops before pause j (or the audio's end)
    const INF = 1e18;
    // cost[i][j]: best cost with sentence i starting at begin[j]
    const cost = Array.from({ length: n }, () => new Array(begin.length).fill(INF));
    const from = Array.from({ length: n }, () => new Array(begin.length).fill(-1));
    cost[0][0] = 0;
    for (let i = 1; i < n; i++) {
      for (let j = i; j < begin.length; j++) {
        for (let k = i - 1; k < j; k++) {
          if (cost[i - 1][k] === INF) continue;
          const c = cost[i - 1][k] + (end[j - 1] - begin[k] - sentences[i - 1].chars * per) ** 2;
          if (c < cost[i][j]) { cost[i][j] = c; from[i][j] = k; }
        }
      }
    }
    // the last sentence runs to the end of the audio
    let best = -1, bestCost = INF;
    for (let j = n - 1; j < begin.length; j++) {
      const c = cost[n - 1][j] + (seconds - begin[j] - sentences[n - 1].chars * per) ** 2;
      if (c < bestCost) { bestCost = c; best = j; }
    }
    for (let i = n - 1, j = best; i >= 0 && j >= 0; j = from[i][j], i--) starts[i] = begin[j];
  } else {
    // fewer pauses than sentences: fall back to each sentence's share of the text
    let offset = 0;
    const all = sentences.reduce((t, x) => t + x.chars, 0);
    sentences.forEach((x, i) => { starts[i] = (offset / all) * seconds; offset += x.chars; });
  }
  const cues = [];
  sentences.forEach((x, i) => {
    const step = paras[x.para].step;
    if (x.first && step !== undefined) cues.push([+step, Math.round(Math.max(0, starts[i] - 0.1) * 10) / 10]);
  });
  return cues;
}

let total = 0;
for (const lang of langs) {
  list[lang] ??= {};
  for (const slide of slides.filter((s) => !only.length || only.includes(s.id))) {
    const paras = slide.notes[lang];
    if (!paras?.length) continue;
    const parts = paras.map((p) => spoken(lang, p.text));
    const text = parts.join("\n\n");
    if (text.length > MAX_CHARS) throw new Error(`${slide.id}: ${text.length} characters, over ${MAX_CHARS}`);
    const voice = local ? `say:${LOCAL_VOICE[lang]}` : MODEL_ID + VOICE_ID;
    const hash = createHash("sha256").update(`${voice}\n${lang}\n${text}`).digest("hex").slice(0, 10);
    const file = `${lang}-${slide.id}-${hash}.mp3`;
    const steps = paras.map((p) => p.step).join(",");
    const prev = list[lang][slide.id];
    if (!force && prev?.hash === hash && existsSync(join(AUDIO_DIR, file))) {
      if (!dry) {
        prev.cues = cuesFor(join(AUDIO_DIR, file), parts, paras, prev.seconds);
        prev.steps = steps;
      }
      console.log(`${lang} ${slide.id}: unchanged${dry ? "" : `, cues ${JSON.stringify(prev.cues)}`}`);
      continue;
    }
    total += text.length;
    if (dry) {
      console.log(`\n${lang} · ${slide.id} · ${text.length} characters\n${text}`);
      continue;
    }

    mkdirSync(CACHE_DIR, { recursive: true });
    const raw = join(CACHE_DIR, `${lang}-${slide.id}-${hash}.${local ? "aiff" : "mp3"}`);
    if (!existsSync(raw)) {
      if (local) {
        execFileSync("say", ["-v", LOCAL_VOICE[lang], "-o", raw, text]);
      } else {
        const key = process.env.ELEVENLABS_API_KEY;
        if (!key) throw new Error("ELEVENLABS_API_KEY is not set (run with --env-file=.env)");
        const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
          method: "POST",
          headers: { "xi-api-key": key, "content-type": "application/json" },
          body: JSON.stringify({ text, model_id: MODEL_ID, language_code: lang }),
        });
        if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`);
        writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
      }
    }

    // mono 64k is plenty for speech; the slide's old file goes, so only the current one is published
    mkdirSync(AUDIO_DIR, { recursive: true });
    for (const old of readdirSync(AUDIO_DIR).filter((f) => f.startsWith(`${lang}-${slide.id}-`) && f.endsWith(".mp3"))) rmSync(join(AUDIO_DIR, old));
    const out = join(AUDIO_DIR, file);
    execFileSync("ffmpeg", [
      "-y", "-loglevel", "error", "-i", raw, "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "64k",
      "-metadata", `title=${slide.title}`,
      "-metadata", "artist=Mustafa Ekrem Kenter",
      "-metadata", `comment=${local ? "Test voice (macOS)" : "Narrated by an AI clone of the speaker's voice (ElevenLabs)"}`,
      out,
    ]);
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString());

    const cues = cuesFor(out, parts, paras, seconds);
    list[lang][slide.id] = { src: `audio/${file}`, seconds: Math.round(seconds * 10) / 10, cues, hash, steps, ...(local && { test: true }) };
    console.log(`${lang} ${slide.id}: ${text.length} characters, ${seconds.toFixed(1)} s, cues ${JSON.stringify(cues)}${local ? " (test voice)" : ""}`);
  }
  // slides that left the deck lose their audio too
  for (const id of Object.keys(list[lang]).filter((k) => !slides.some((s) => s.id === k))) {
    if (!dry) for (const f of readdirSync(AUDIO_DIR).filter((f) => f.startsWith(`${lang}-${id}-`) && f.endsWith(".mp3"))) rmSync(join(AUDIO_DIR, f));
    delete list[lang][id];
  }
}

if (dry) {
  console.log(`\n${total} characters would be voiced`);
} else {
  writeFileSync(LIST_FILE, `// Written by scripts/tts/narrate-talk.mjs. Do not edit by hand.\nwindow.NARRATION = ${JSON.stringify(list, null, 1)};\n`);
  const all = Object.values(list).flatMap((l) => Object.values(l));
  const minutes = all.reduce((t, n) => t + n.seconds, 0) / 60;
  console.log(`${total} characters voiced; ${all.length} recordings, ${minutes.toFixed(1)} min in all${all.some((n) => n.test) ? " (some are test voices)" : ""}`);
}
