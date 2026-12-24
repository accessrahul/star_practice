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

    function say(text, done) {
        if (!synth) { setTimeout(done, 1500); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang; if (voice) u.voice = voice;
        u.rate = 0.85; u.pitch = 1.1;
        const my = token;
        u.onend = u.onerror = () => { if (my === token) done(); };
        synth.speak(u);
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
        clearTimeout(timer); wait.classList.remove("on");
        if (synth) synth.cancel();
    }

    function run() {
        if (!playing) return;
        if (i >= steps.length) { end(); return; }
        show(i);
        const s = steps[i];
        say(s.say, () => waitFor(s.pauseMs, () => { i++; run(); }));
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
        playing = true; setBtn(); stop(); run();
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
