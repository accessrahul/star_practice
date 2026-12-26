// Audio "teacher" lesson for GK: speaks each step, waits for the child to repeat or answer aloud.
(function () {
    const root = document.getElementById("listen");
    const data = document.getElementById("listen-steps");
    if (!root || !data) return;
    const steps = JSON.parse(data.textContent);
    const lang = root.dataset.lang || "en-IN";
    const hindi = lang.startsWith("hi");
    const $ = s => root.querySelector(s);
    const playBtn = $("[data-play]"), bar = $("[data-bar]"), chip = $("[data-chip]"), emojiEl = $("[data-emoji]"),
          caption = $("[data-caption]"), wait = $("[data-wait]"), finish = $("[data-finish]"), stage = $("[data-stage]");
    const synth = window.speechSynthesis;

    const CHIP = hindi
        ? { intro: "👂 सुनो", teach: "👂 सुनो", repeat: "🗣️ मेरे साथ बोलो", quiz: "🎯 खेल", ask: "🤔 तुम बताओ!", answer: "✅ उत्तर", praise: "⭐ शाबाश", recap: "🔁 याद करो", end: "🏆 पूरा हुआ" }
        : { intro: "👂 Listen", teach: "👂 Listen", repeat: "🗣️ Say it with me", quiz: "🎯 Game time", ask: "🤔 Your turn!", answer: "✅ Answer", praise: "⭐ Well done", recap: "🔁 Remember", end: "🏆 Finished" };

    let i = 0, playing = false, timer = null, token = 0, voice = null;

    // ---- answering out loud: Whisper listens and the voice says if the answer is right ----
    const micBtn = $("[data-mic]"), micStatus = $("[data-mic-status]");
    const KEY = "sp-voice-answers";
    let hear = null, voiceOn = false, hearing = null;
    const RIGHT = ["Yes! That is right!", "Correct! Well done!", "You got it! Super!", "Yes! Very good!"];
    const WRONG = ["Good try! Listen to the answer.", "Nice try! Here is the answer."];
    function micText(t) { if (micStatus) micStatus.textContent = t; }
    function setMic(on) {
        voiceOn = on;
        localStorage.setItem(KEY, on ? "on" : "off");
        if (micBtn) { micBtn.setAttribute("aria-pressed", on ? "true" : "false"); micBtn.textContent = on ? "🎤 Voice answers: ON" : "🎤 Let me answer with my voice"; }
        root.classList.toggle("voice-on", on);
        if (!on) { micText("Say the answer out loud. The voice will tell you the answer."); return; }
        if (hear?.ready()) { micText("Ready! After each question, say your answer. I am listening."); return; }
        micText("Getting ready to listen… (one time download, about 100 MB)");
        import("/js/hear.js").then(m => { hear = m; return m.load(pct => micText(`Getting ready to listen… ${pct}%`)); })
            .then(() => { if (voiceOn) micText("Ready! After each question, say your answer. I am listening."); })
            .catch(() => { setMic(false); micText("Voice answers could not start on this device. The lesson still works: say the answer out loud."); });
    }
    if (micBtn) {
        if (!navigator.mediaDevices?.getUserMedia || !window.WebAssembly) { micBtn.hidden = true; micText(""); }
        else {
            micBtn.addEventListener("click", async () => {
                if (voiceOn) { setMic(false); return; }
                setMic(true);
                const m = hear || await import("/js/hear.js").then(x => (hear = x));
                if (!(await m.mic())) { setMic(false); micText("Please allow the microphone so I can hear your answer."); }
                else m.release();
            });
            if (localStorage.getItem(KEY) === "on") setMic(true);
        }
    }

    // open the microphone ~0.7 s before the question ends, so a quick answer is not cut off
    function warmMic(s) {
        const my = token;
        if (!s.audio) { hear.prepare(); return; }
        player.ontimeupdate = () => {
            if (my !== token) { player.ontimeupdate = null; return; }
            if (player.duration && player.duration - player.currentTime < 0.7) { player.ontimeupdate = null; hear.prepare(); }
        };
    }

    function listenFor(s, done) {
        const my = token;
        chip.textContent = "🎤 Say your answer!";
        stage.classList.add("hearing");
        const signal = { cancelled: false };
        hearing = signal;
        const level = $("[data-level]");
        hear.listen({ signal, onLevel: v => { if (level) level.style.transform = `scale(${1 + v})`; } })
            .then(text => {
                stage.classList.remove("hearing"); hearing = null;
                if (my !== token) return;
                if (!text) { done(); return; }
                const ok = hear.check(text, s.expect, s.say);
                caption.textContent = `${ok ? "✅" : "🤔"} You said: “${text}”`;
                const list = ok ? RIGHT : WRONG;
                const line = list[Math.floor(Math.random() * list.length)];
                say(line, () => waitFor(300, done), replies[line]);
            })
            .catch(() => { stage.classList.remove("hearing"); hearing = null; if (my === token) done(); });
    }

    function pickVoice() {
        if (!synth) return;
        const vs = synth.getVoices();
        const base = lang.split("-")[0];
        voice = vs.find(v => v.lang === lang) || vs.find(v => v.lang.replace("_", "-").toLowerCase().startsWith(base)) || null;
        // warn only once the browser has listed its voices and none fits the language
        $("[data-novoice]").hidden = !!voice || vs.length === 0;
    }
    if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; } else $("[data-novoice]").hidden = false;

    function show(n) {
        const s = steps[n];
        emojiEl.textContent = s.emoji;
        caption.textContent = s.show;
        chip.textContent = CHIP[s.kind] || "👂";
        stage.className = "listen-stage kind-" + s.kind;
        emojiEl.classList.remove("pop"); void emojiEl.offsetWidth; emojiEl.classList.add("pop");
        bar.style.width = Math.round((n + 1) / steps.length * 100) + "%";
    }

    // Recorded voice: one clear studio recording per line, the same on every device.
    // The phone's own voice is only a backup for lines without a recording, or if a file fails to play.
    const player = new Audio(), prefetch = new Audio();
    player.preload = prefetch.preload = "auto";
    const replies = JSON.parse(root.dataset.replies || "{}");

    function speakWithDevice(text, done) {
        if (!synth) { setTimeout(done, 1500); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang; if (voice) u.voice = voice;
        u.rate = 0.85; u.pitch = 1;
        const my = token;
        u.onend = u.onerror = () => { if (my === token) done(); };
        synth.speak(u);
    }

    function say(text, done, audio) {
        if (!audio) { speakWithDevice(text, done); return; }
        const my = token;
        let finished = false;
        const finish = ok => {
            if (finished) return; finished = true;
            player.onended = player.onerror = null;
            if (my !== token) return;
            if (ok) done(); else speakWithDevice(text, done);
        };
        player.onended = () => finish(true);
        player.onerror = () => finish(false);
        player.src = audio;
        const p = player.play();
        if (p && p.catch) p.catch(() => finish(false));
    }

    function preload(n) {
        const s = steps[n];
        if (s && s.audio) prefetch.src = s.audio;
    }

    function waitFor(ms, done) {
        if (ms <= 0) { done(); return; }
        wait.classList.add("on");
        wait.firstElementChild.style.animationDuration = ms + "ms";
        wait.firstElementChild.style.animationName = "none"; void wait.offsetWidth; wait.firstElementChild.style.animationName = "";
        const my = token;
        timer = setTimeout(() => { wait.classList.remove("on"); if (my === token) done(); }, ms);
    }

    function stop() {
        token++;
        if (hearing) { hearing.cancelled = true; hearing = null; stage.classList.remove("hearing"); }
        hear?.cancel?.();
        player.ontimeupdate = null;
        clearTimeout(timer); wait.classList.remove("on");
        if (synth) synth.cancel();
        player.onended = player.onerror = null;
        player.pause();
    }

    function run() {
        if (!playing) return;
        if (i >= steps.length) { end(); return; }
        show(i);
        const s = steps[i];
        const next = () => { i++; run(); };
        preload(i + 1);
        if (s.kind === "ask" && s.expect && voiceOn && hear?.ready()) {
            say(s.say, () => listenFor(s, next), s.audio);
            warmMic(s);
        }
        else say(s.say, () => waitFor(s.pauseMs, next), s.audio);
    }

    function end() {
        playing = false; setBtn();
        finish.hidden = false;
        finish.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    function setBtn() { playBtn.textContent = playing ? "⏸" : (i >= steps.length ? "↻" : "▶"); playBtn.setAttribute("aria-label", playing ? "Pause" : "Play"); }

    playBtn.addEventListener("click", () => {
        if (playing) { playing = false; stop(); setBtn(); return; }
        if (i >= steps.length) { i = 0; finish.hidden = true; }
        playing = true; setBtn(); stop();
        if (voiceOn && hear) hear.mic().then(() => hear.release()); // ask for the mic while the tap still counts, then turn it off until a question
        run();
    });
    function jump(n) { stop(); i = Math.max(0, Math.min(steps.length - 1, n)); show(i); if (playing) run(); else setBtn(); }
    $("[data-prev]").addEventListener("click", () => jump(i - 1));
    $("[data-next]").addEventListener("click", () => jump(i + 1));
    $("[data-again]").addEventListener("click", () => { stop(); if (!playing) { playing = true; setBtn(); } run(); });
    const wordsBtn = $("[data-words]");
    wordsBtn.addEventListener("click", () => {
        const hide = !root.classList.contains("no-words");
        root.classList.toggle("no-words", hide);
        wordsBtn.textContent = hide ? (hindi ? "👁 शब्द दिखाओ" : "👁 Show words") : (hindi ? "👁 शब्द छुपाओ" : "👁 Hide words");
    });
    document.addEventListener("keydown", e => {
        if (e.key === " ") { e.preventDefault(); playBtn.click(); }
        else if (e.key === "ArrowRight") jump(i + 1);
        else if (e.key === "ArrowLeft") jump(i - 1);
    });
    window.addEventListener("pagehide", stop);
})();
