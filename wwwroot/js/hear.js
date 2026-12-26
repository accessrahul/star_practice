// Lets a child answer out loud: records from the microphone, turns speech into text with the
// Whisper "tiny.en" model running inside the browser (nothing is uploaded), and checks the answer.
// The model (about 40 MB) and the speech engine (about 27 MB) download once and are then cached.
const BASE = new URL("../lib/whisper/", import.meta.url).href;
const MODEL = "onnx-community/whisper-tiny.en";

let asr = null, loading = null, stream = null, ctx = null;

/** Downloads and starts Whisper. onProgress gets a number from 0 to 100. */
export function load(onProgress) {
    if (asr) return Promise.resolve();
    if (loading) return loading;
    loading = (async () => {
        const { pipeline, env } = await import(BASE + "transformers.min.js");
        env.allowLocalModels = false;
        env.backends.onnx.wasm.wasmPaths = BASE;
        env.backends.onnx.wasm.numThreads = 1;
        const files = {};
        asr = await pipeline("automatic-speech-recognition", MODEL, {
            dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
            device: "wasm",
            progress_callback: p => {
                if (p.status !== "progress" || !p.total) return;
                files[p.file] = [p.loaded, p.total];
                const all = Object.values(files);
                const pct = all.reduce((a, f) => a + f[0], 0) / all.reduce((a, f) => a + f[1], 0) * 100;
                onProgress?.(Math.min(99, Math.round(pct)));
            },
        });
        onProgress?.(100);
    })();
    loading.catch(() => { loading = null; });
    return loading;
}

export const ready = () => !!asr;

/** Asks for the microphone once. Returns false if the child's device says no. */
export async function mic() {
    try {
        // made while the child's tap is still "fresh", so phones let it run later
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === "suspended") await ctx.resume();
        if (!(stream && stream.active))
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
        return true;
    } catch { return false; }
}

/** Turns the microphone off. */
export function release() {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
}

/** Whisper wants 16 kHz; microphones give 44.1 or 48 kHz. */
function to16k(data, rate) {
    if (rate === 16000) return data;
    const n = Math.floor(data.length * 16000 / rate), out = new Float32Array(n), r = rate / 16000;
    for (let k = 0; k < n; k++) {
        const x = k * r, i = Math.floor(x), f = x - i;
        out[k] = (data[i] ?? 0) * (1 - f) + (data[i + 1] ?? data[i] ?? 0) * f;
    }
    return out;
}

/**
 * Listens until the child stops talking (or maxMs), then returns what Whisper heard ("" for silence).
 * signal.cancelled = true stops it early.
 */
export async function listen({ maxMs = 7000, waitMs = 5000, silenceMs = 1200, onLevel, signal = {} } = {}) {
    if (!(await mic())) return "";
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    let spoke = false, quietSince = performance.now(), start = performance.now(), noise = 0.01;
    await new Promise(resolve => {
        proc.onaudioprocess = e => {
            const d = e.inputBuffer.getChannelData(0);
            chunks.push(new Float32Array(d));
            let sum = 0; for (let k = 0; k < d.length; k++) sum += d[k] * d[k];
            const rms = Math.sqrt(sum / d.length), now = performance.now();
            if (!spoke && now - start < 400) noise = Math.max(noise, rms); // room noise in the first moment
            const loud = rms > Math.max(0.02, noise * 2.5);
            onLevel?.(Math.min(1, rms * 12));
            if (loud) { spoke = true; quietSince = now; }
            const done = signal.cancelled || now - start > maxMs || (!spoke && now - start > waitMs) || (spoke && now - quietSince > silenceMs);
            if (done) resolve();
        };
        src.connect(proc); proc.connect(ctx.destination);
    });
    proc.disconnect(); src.disconnect();
    release(); // mic off between answers, so phones go back to clear (not phone-call) sound
    if (!spoke || signal.cancelled || !asr) return "";
    const n = chunks.reduce((a, c) => a + c.length, 0), audio = new Float32Array(n);
    let o = 0; for (const c of chunks) { audio.set(c, o); o += c.length; }
    const out = await asr(to16k(audio, ctx.sampleRate));
    const text = (out?.text || "").replace(/\[[^\]]*\]|\([^)]*\)/g, " ").trim();
    return /^(you|thank you\.?|thanks for watching!?)$/i.test(text) ? "" : text;
}

// ---------- checking the answer: kind to small children, unsure speech and Indian names ----------

const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
    fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, first: 1, second: 2, third: 3 };
const STOP = new Set("a an the is are am was were be of in on at to for with and or our we us my me i you your it its this that these those do does did has have had there their they he she his her by from as so very many much what who which where when how why".split(" "));

// shared by many names and answers, so they cannot decide on their own
const WEAK = new Set(["singh", "kumar", "minister", "india", "indian", "country", "look", "looks", "after", "keep", "keeps", "help", "helps", "new"]);

function words(s) {
    s = s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9\u0900-\u097f]+/g, " ");
    const out = [];
    for (let w of s.split(" ").filter(Boolean)) {
        if (w in NUM) w = String(NUM[w]);
        if (w === "and" && out.length && /^\d+$/.test(out[out.length - 1])) continue; // "two hundred and six"
        // "twenty eight" -> 28, "two hundred six" -> 206
        const prev = out[out.length - 1];
        if (/^\d+$/.test(w) && prev && /^\d+$/.test(prev)) {
            const a = +prev, b = +w;
            if (b === 100) { out[out.length - 1] = String(a * 100); continue; }
            if ((a % 100 === 0 && b < 100) || (a % 10 === 0 && a < 100 && b < 10)) { out[out.length - 1] = String(a + b); continue; }
        }
        out.push(w);
    }
    return out;
}
// how a name sounds, roughly: consonants only, alike sounds joined ("Murmu" ~ "Mermu", "Droupadi" ~ "Draupadi")
const sound = w => w.replace(/(.)\1+/g, "$1").replace(/ph/g, "f").replace(/sh|ch/g, "s").replace(/[aeiouy]+/g, "")
    .replace(/[dt]/g, "t").replace(/[bp]/g, "p").replace(/[vw]/g, "v").replace(/[ckqg]/g, "k").replace(/[sz]/g, "s").replace(/h/g, "");
function dist(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, k) => k);
    for (let x = 1; x <= a.length; x++) {
        const c = [x];
        for (let y = 1; y <= b.length; y++) c[y] = Math.min(p[y] + 1, c[y - 1] + 1, p[y - 1] + (a[x - 1] === b[y - 1] ? 0 : 1));
        p = c;
    }
    return p[b.length];
}
/** Names are hard to hear: also accept a word that sounds about the same. */
function nearName(a, b) {
    if (near(a, b)) return true;
    if (/^\d+$/.test(a) || /^\d+$/.test(b) || b.length < 4) return false;
    const sa = sound(a), sb = sound(b);
    if (a[0] !== b[0] || sb.length < 2 || dist(sa, sb) > (sb.length >= 4 ? 1 : 0)) return false;
    // and not too different as written: "Dada" is not "Dadi", "Tiger" is not "Tagore"
    if (b.length <= 5 && a[a.length - 1] !== b[b.length - 1]) return false;
    return dist(a, b) <= Math.ceil(b.length * 0.3);
}
const stem = w => w.length > 4 ? w.replace(/(ies|es|s)$/, "") : w.replace(/s$/, "");
function near(a, b) {
    if (a === b || stem(a) === stem(b)) return true;
    if (/^\d+$/.test(a) || /^\d+$/.test(b)) return false;
    // short words must be exact ("Dada" is not "Dadi"); a slip is allowed only after the first letter ("Raipur" is not "Jaipur")
    if (a[0] !== b[0]) return false;
    const lim = Math.max(a.length, b.length) >= 7 ? 2 : Math.max(a.length, b.length) >= 6 ? 1 : 0;
    if (Math.abs(a.length - b.length) > lim) return false;
    return dist(a, b) <= lim;
}

/** True when what the child said matches the expected answer closely enough. */
export function check(heard, expected, question = "") {
    const said = words(heard);
    if (said.length === 0) return false;
    const q = new Set(words(question));
    const all = words(expected).filter(w => !STOP.has(w));
    const strong = ws => ws.filter(w => !WEAK.has(w));
    const fresh = all.filter(w => !q.has(w)); // "What do we see with?" -> "eyes"
    const key = [strong(fresh), fresh, strong(all), all].find(k => k.length);
    if (!key) return false;
    // "Is a tiger a pet or wild animal?": saying the other choice is not right
    const qw = words(question), or = qw.indexOf("or");
    if (or > 0) {
        const other = [qw[or - 1], qw[or + 1]].filter(w => w && !STOP.has(w) && !key.some(k => near(w, k)));
        if (other.some(w => said.some(s => near(s, w)))) return false;
    }
    // capitalised words in the answer are names: match them by sound too
    const names = new Set(words((expected.match(/\b[A-Z][a-z]+/g) || []).join(" ")));
    const got = k => said.some(s => (names.has(k) ? nearName : near)(s, k));
    // numbers must all be right ("5 June" is not "5 September")
    const nums = key.filter(k => /^\d+$/.test(k)), rest = key.filter(k => !/^\d+$/.test(k));
    if (!nums.every(got)) return false;
    if (!rest.length) return true;
    // "Droupadi Murmu": one well-heard part is enough; longer answers need about half
    return rest.filter(got).length >= Math.max(1, Math.ceil(rest.length / 2));
}
