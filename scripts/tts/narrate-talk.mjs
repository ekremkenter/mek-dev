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
    ["WebMCP", "Web em si pi"],
    ["AJet", "A Jet"], // said the Turkish way, "a jet"; "Ey Cet" was wrong
    ["ajet.com", "a jet nokta kom"],
    ["Chrome", "Krom"],
    ["Adobe", "Adobi"],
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
    ["2024", "iki bin yirmi dört"],
    ["2025", "iki bin yirmi beş"],
    ["2026", "iki bin yirmi altı"],
    ["yüzde 539", "yüzde beş yüz otuz dokuz"],
    ["38 araç", "otuz sekiz araç"],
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
    ["WebMCP", "Web M C P"],
    ["AJet", "A-Jet"],
    ["ajet.com", "A-Jet dot com"],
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
// at commas and quotes, so there are more pauses than sentence ends. Each sentence is expected to begin at
// its share of the text; one pass over (sentence, pause) pairs picks, in order, the pauses closest to those
// moments. The cue is the end of the pause before the paragraph, so the step lands as its first sentence begins.
function cuesByPauses(file, parts, paras, seconds) {
  const sentences = parts.flatMap((part, i) => part.split(/(?<=[.?!])\s+/).map((t, k) => ({ chars: t.length, para: i, first: k === 0 })));
  const all = sentences.reduce((t, x) => t + x.chars, 0);
  let before = 0;
  for (const x of sentences) { x.expected = (before / all) * seconds; before += x.chars; }
  const gaps = silences(file).filter(([s, e]) => s > 0.2 && e < seconds - 0.2);
  const n = sentences.length;
  const starts = sentences.map((x) => x.expected); // fallback: each sentence's share of the text
  if (gaps.length >= n - 1 && n > 1) {
    const begin = gaps.map((g) => g[1]); // a sentence after the first begins where a pause ends
    const INF = 1e18;
    // cost[i][j]: best total error with sentence i (1-based among the later ones) beginning at begin[j]
    const cost = Array.from({ length: n }, () => new Array(begin.length).fill(INF));
    const from = Array.from({ length: n }, () => new Array(begin.length).fill(-1));
    for (let j = 0; j < begin.length; j++) cost[1][j] = (begin[j] - sentences[1].expected) ** 2;
    for (let i = 2; i < n; i++) {
      let best = INF, bestK = -1; // running minimum over k < j
      for (let j = i - 1; j < begin.length; j++) {
        if (j - 1 >= 0 && cost[i - 1][j - 1] < best) { best = cost[i - 1][j - 1]; bestK = j - 1; }
        if (best === INF) continue;
        cost[i][j] = best + (begin[j] - sentences[i].expected) ** 2;
        from[i][j] = bestK;
      }
    }
    let end = -1, endCost = INF;
    for (let j = 0; j < begin.length; j++) if (cost[n - 1][j] < endCost) { endCost = cost[n - 1][j]; end = j; }
    for (let i = n - 1, j = end; i >= 1 && j >= 0; j = from[i][j], i--) starts[i] = begin[j];
    starts[0] = 0;
  }
  const cues = [];
  sentences.forEach((x, i) => {
    const step = paras[x.para].step;
    if (x.first && step !== undefined) cues.push([+step, Math.round(Math.max(0, starts[i] - 0.1) * 10) / 10]);
  });
  return cues;
}

// Word timings of a recording, from ElevenLabs speech-to-text (cached next to the raw audio, so a file is
// transcribed once). Used to put each cue exactly where its paragraph begins. Not used for --local voices.
async function wordsOf(file, lang) {
  const cache = join(CACHE_DIR, `${file.split("/").at(-1)}.words.json`);
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, "utf8"));
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key || local) return null;
  const form = new FormData();
  form.append("file", new Blob([readFileSync(file)], { type: "audio/mpeg" }), "clip.mp3");
  form.append("model_id", "scribe_v1");
  form.append("language_code", lang);
  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: form });
  if (!res.ok) { console.log(`  (speech-to-text ${res.status}; cues fall back to pauses)`); return null; }
  const words = (await res.json()).words.filter((w) => w.type === "word").map((w) => ({ text: w.text, start: w.start }));
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cache, JSON.stringify(words));
  return words;
}

// Cues from the words actually heard: for each step-revealing paragraph, find where its first words are
// spoken, in order, and cue just before. A paragraph that cannot be found keeps its pause-based cue.
async function cuesFor(file, parts, paras, seconds, lang) {
  const fallback = cuesByPauses(file, parts, paras, seconds);
  const words = await wordsOf(file, lang);
  if (!words) return fallback;
  const norm = (t) => t.toLocaleLowerCase(lang).replace(/[^\p{L}\p{N}]+/gu, "");
  const heard = words.map((w) => norm(w.text));
  const cues = [];
  let from = 0, n = 0;
  for (const [i, para] of paras.entries()) {
    if (para.step === undefined) continue;
    const cue = fallback[n++];
    if (i === 0) { cues.push([+para.step, 0]); continue; }
    const want = para.text.split(/\s+/).map(norm).filter(Boolean).slice(0, 6);
    let best = -1, bestScore = 0;
    for (let j = from; j < heard.length; j++) {
      // how many of the paragraph's first words are heard, in order, within the next few words
      let score = 0, at = j, first = -1;
      for (const [k, w] of want.entries()) {
        const hit = heard.indexOf(w, at);
        if (hit >= 0 && hit - at <= 2) { score++; if (first < 0) first = hit - k; at = hit + 1; }
      }
      if (first === j && score > bestScore) { best = j; bestScore = score; }
    }
    if (best >= 0 && bestScore >= Math.min(3, want.length)) {
      cues.push([+para.step, Math.round(Math.max(0, words[best].start - 0.15) * 10) / 10]);
      from = best + 1;
    } else {
      cues.push(cue);
      console.log(`  (${lang} ${file.split("/").at(-1)}: step ${para.step} not found by its words; cue kept from pauses)`);
    }
  }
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
        prev.cues = await cuesFor(join(AUDIO_DIR, file), parts, paras, prev.seconds, lang);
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
    // --force asks for a new take: the cached take and its word timings go first
    if (force) for (const f of [raw, join(CACHE_DIR, `${file}.words.json`)]) rmSync(f, { force: true });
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

    const cues = await cuesFor(out, parts, paras, seconds, lang);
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
