// StarPractice: live progress on the test page. Scoring happens on the server.
(function () {
    const form = document.getElementById("testForm");
    if (!form) return;

    const total = Number(form.dataset.total) || 0;
    const fill = document.getElementById("progressFill");
    const text = document.getElementById("progressText");
    const cards = Array.from(form.querySelectorAll("[data-q]"));

    function isAnswered(card) {
        const radio = card.querySelector("input[type=radio]:checked");
        const typed = card.querySelector("input[type=text]");
        return !!radio || (typed && typed.value.trim() !== "");
    }

    function update() {
        let done = 0;
        cards.forEach(c => {
            const a = isAnswered(c);
            c.classList.toggle("done", a);
            if (a) done++;
        });
        fill.style.width = (total ? (100 * done) / total : 0) + "%";
        text.textContent = done + " of " + total + " answered";
    }

    form.addEventListener("input", update);
    form.addEventListener("change", update);

    form.addEventListener("submit", function (e) {
        const left = cards.filter(c => !isAnswered(c));
        if (left.length > 0 && !form.dataset.confirmed) {
            e.preventDefault();
            form.dataset.confirmed = "1";
            left[0].scrollIntoView({ behavior: "smooth", block: "center" });
            text.textContent = left.length + " left! Tap check again to finish.";
        }
    });

    update();
})();

// Learn page: one card at a time, tap-to-see examples, read aloud, mini games, Try it.
(function () {
    const lesson = document.getElementById("lesson");
    if (!lesson) return;
    document.documentElement.classList.add("js");

    const cards = Array.from(lesson.querySelectorAll("[data-card]"));
    const prev = lesson.querySelector("[data-prev]");
    const next = lesson.querySelector("[data-next]");
    const count = lesson.querySelector("[data-count]");
    const bar = lesson.querySelector("[data-bar]");
    const starsEl = lesson.querySelector("[data-stars]");
    const mascot = lesson.querySelector("[data-mascot]");
    const soundBtn = document.querySelector("[data-sound]");
    const confettiBox = document.querySelector("[data-confetti]");
    const lang = lesson.dataset.lang || "en-IN";
    const hindi = lang.startsWith("hi");
    let at = 0, stars = 0;

    const say = {
        info: hindi ? ["चलो सीखें! 📚", "ध्यान से पढ़ो! 👀", "बहुत बढ़िया! आगे चलें!"] : ["Let's learn! 📚", "Read it with me! 👀", "You're doing great!"],
        match: hindi ? ["जोड़ी मिलाओ! 🧩"] : ["Can you match them all? 🧩"],
        build: hindi ? ["सही क्रम में शब्द चुनो! 🧱"] : ["Put the words in order! 🧱"],
        count: hindi ? ["गिनो और बताओ! 🔢"] : ["Let's count together! 🔢"],
        try: hindi ? ["अब तुम्हारी बारी! 🎯"] : ["Your turn now! 🎯"],
        good: hindi ? ["शाबाश! ⭐", "बहुत अच्छे! 🎉", "वाह! 🌟"] : ["Super! ⭐", "Well done! 🎉", "Awesome! 🌟"],
        again: hindi ? ["फिर से कोशिश करो! 💪"] : ["Oops! Try again! 💪"],
    };
    const pick = a => a[Math.floor(Math.random() * a.length)];
    function talk(msg) {
        mascot.textContent = msg;
        mascot.parentElement.classList.remove("bounce");
        void mascot.offsetWidth;
        mascot.parentElement.classList.add("bounce");
    }
    function addStar() {
        stars++;
        starsEl.textContent = stars;
        starsEl.parentElement.classList.remove("pop");
        void starsEl.offsetWidth;
        starsEl.parentElement.classList.add("pop");
    }

    // ---- Sounds (generated, no files) ----
    let soundOn = localStorage.getItem("sp-sound") !== "off";
    let ctx = null;
    function updateSoundBtn() { if (soundBtn) soundBtn.textContent = soundOn ? "🔈 Sound on" : "🔇 Sound off"; }
    if (soundBtn) soundBtn.addEventListener("click", () => { soundOn = !soundOn; localStorage.setItem("sp-sound", soundOn ? "on" : "off"); updateSoundBtn(); });
    updateSoundBtn();
    function tone(freqs, dur = 0.12, type = "sine") {
        if (!soundOn) return;
        try {
            ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
            freqs.forEach((f, k) => {
                const o = ctx.createOscillator(), g = ctx.createGain();
                o.type = type; o.frequency.value = f;
                const t = ctx.currentTime + k * dur;
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
                g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
                o.connect(g); g.connect(ctx.destination);
                o.start(t); o.stop(t + dur + 0.02);
            });
        } catch (_) { /* audio not available */ }
    }
    const sfx = {
        tap: () => tone([660], 0.06, "triangle"),
        good: () => tone([523, 659, 784], 0.1),
        bad: () => tone([220, 180], 0.12, "square"),
        win: () => tone([523, 659, 784, 1047, 784, 1047], 0.11),
    };

    function confetti() {
        if (!confettiBox || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const bits = ["⭐", "🎉", "🎈", "✨", "🌟", "💖"];
        for (let k = 0; k < 28; k++) {
            const s = document.createElement("span");
            s.textContent = pick(bits);
            s.style.left = Math.random() * 100 + "vw";
            s.style.animationDelay = Math.random() * 0.5 + "s";
            s.style.fontSize = 18 + Math.random() * 22 + "px";
            confettiBox.appendChild(s);
            setTimeout(() => s.remove(), 2600);
        }
    }
    function win(card, msg) {
        const m = card.querySelector(".game-msg");
        if (m) m.textContent = msg || pick(say.good);
        talk(pick(say.good));
        addStar(); sfx.win(); confetti();
    }
    function shake(el) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }

    // ---- Navigation ----
    function show(i) {
        stopSpeaking();
        at = Math.max(0, Math.min(cards.length - 1, i));
        cards.forEach((c, k) => c.classList.toggle("active", k === at));
        prev.disabled = at === 0;
        next.disabled = at === cards.length - 1;
        count.textContent = (at + 1) + " / " + cards.length;
        bar.style.width = ((at + 1) / cards.length) * 100 + "%";
        const type = cards[at].dataset.type || "info";
        talk(type === "info" ? say.info[Math.min(at, say.info.length - 1)] : pick(say[type] || say.info));
        window.scrollTo({ top: 0, behavior: "smooth" });
        if (at === cards.length - 1 && !cards[at].dataset.celebrated) {
            cards[at].dataset.celebrated = "1";
            setTimeout(() => { confetti(); sfx.win(); }, 300);
        }
    }
    prev.addEventListener("click", () => { sfx.tap(); show(at - 1); });
    next.addEventListener("click", () => { sfx.tap(); show(at + 1); });
    document.addEventListener("keydown", e => {
        if (e.target.closest("input, textarea")) return;
        if (e.key === "ArrowRight") show(at + 1);
        if (e.key === "ArrowLeft") show(at - 1);
    });

    // ---- Match game ----
    lesson.querySelectorAll("[data-match]").forEach(game => {
        let chosen = null;
        const total = game.querySelectorAll("[data-left]").length;
        let done = 0;
        game.addEventListener("click", e => {
            const tile = e.target.closest(".tile");
            if (!tile || tile.classList.contains("matched")) return;
            if (tile.dataset.left !== undefined) {
                game.querySelectorAll("[data-left]").forEach(t => t.classList.remove("chosen"));
                tile.classList.add("chosen"); chosen = tile; sfx.tap();
                return;
            }
            if (!chosen) { talk(hindi ? "पहले बाईं ओर से चुनो 👈" : "Pick one on the left first 👈"); shake(tile); return; }
            if (tile.dataset.right === chosen.dataset.left) {
                const color = "c" + (done % 4);
                [tile, chosen].forEach(t => { t.classList.remove("chosen"); t.classList.add("matched", color); t.disabled = true; });
                chosen = null; done++; sfx.good(); talk(pick(say.good));
                if (done === total) win(game.closest("[data-card]"), hindi ? "सारी जोड़ियाँ सही! ⭐" : "All matched! ⭐");
            } else {
                shake(tile); shake(chosen); sfx.bad(); talk(pick(say.again));
            }
        });
    });

    // ---- Build the sentence ----
    lesson.querySelectorAll("[data-build]").forEach(game => {
        const line = game.querySelector("[data-line]");
        const words = Array.from(game.querySelectorAll("[data-word]"));
        const target = game.dataset.target;
        const hint = line.innerHTML;
        let solved = false;
        function reset() {
            line.innerHTML = hint; line.classList.remove("ok", "no");
            words.forEach(w => { w.disabled = false; w.classList.remove("used"); });
        }
        game.querySelector("[data-build-reset]").addEventListener("click", () => { if (!solved) reset(); });
        words.forEach(w => w.addEventListener("click", () => {
            if (solved) return;
            if (line.querySelector(".build-hint")) line.innerHTML = "";
            const chip = document.createElement("span");
            chip.className = "chip"; chip.textContent = w.dataset.word;
            line.appendChild(chip);
            w.disabled = true; w.classList.add("used"); sfx.tap();
            const built = Array.from(line.children).map(c => c.textContent);
            if (built.length === words.length) {
                if (built.join(" ") === target) {
                    solved = true; line.classList.add("ok");
                    win(game.closest("[data-card]"), "✔ " + target);
                    speak(target);
                } else {
                    line.classList.add("no"); shake(line); sfx.bad(); talk(pick(say.again));
                    setTimeout(reset, 900);
                }
            }
        }));
    });

    // ---- Count game ----
    lesson.querySelectorAll("[data-count-game]").forEach(game => {
        let n = 0, solved = false;
        game.querySelectorAll("[data-tick]").forEach(item => item.addEventListener("click", () => {
            if (item.classList.contains("counted")) return;
            n++; item.classList.add("counted"); item.dataset.n = n; sfx.tap();
            speak(String(n));
        }));
        game.querySelectorAll("[data-num]").forEach(b => b.addEventListener("click", () => {
            if (solved) return;
            if (b.dataset.num === game.dataset.answer) {
                solved = true; b.classList.add("right");
                win(game.closest("[data-card]"), (hindi ? "सही! कुल " : "Yes! There are ") + game.dataset.answer + " ⭐");
            } else { b.classList.add("wrong"); shake(b); sfx.bad(); talk(pick(say.again)); }
        }));
    });

    // ---- Reveal, Listen, Try it ----
    lesson.addEventListener("click", function (e) {
        const reveal = e.target.closest("[data-reveal]");
        if (reveal) {
            reveal.hidden = true;
            reveal.nextElementSibling.hidden = false;
            sfx.good();
            speak(reveal.nextElementSibling.textContent);
            return;
        }
        const listen = e.target.closest("[data-listen]");
        if (listen) {
            const card = listen.closest("[data-card]");
            const textEl = card.querySelector("[data-speak]");
            const parts = [card.querySelector(".lesson-title").textContent, textEl ? textEl.innerText : ""];
            card.querySelectorAll(".examples li").forEach(li => {
                parts.push(li.querySelector(".ex-q").textContent);
                const a = li.querySelector(".ex-a");
                if (!a.hidden) parts.push(a.textContent);
            });
            speak(parts.join(". "), listen);
            return;
        }
        const opt = e.target.closest("[data-opt]");
        if (opt) {
            const q = opt.closest("[data-try]");
            const msg = q.querySelector(".try-msg");
            if (q.dataset.done) return;
            q.querySelectorAll("[data-opt]").forEach(b => b.classList.remove("right", "wrong"));
            if (opt.dataset.opt === q.dataset.answer) {
                opt.classList.add("right"); q.dataset.done = "1";
                msg.textContent = pick(say.good);
                addStar(); sfx.good();
                if (lesson.querySelectorAll("[data-try]:not([data-done])").length === 0) { confetti(); sfx.win(); talk(pick(say.good)); }
            } else {
                opt.classList.add("wrong"); shake(opt); sfx.bad();
                msg.textContent = pick(say.again);
            }
        }
    });

    // ---- Read aloud with the browser's own voice ----
    const synth = window.speechSynthesis;
    let activeBtn = null;
    if (!synth) lesson.querySelectorAll("[data-listen]").forEach(b => b.hidden = true);
    function pickVoice() {
        const voices = synth.getVoices();
        const base = lang.split("-")[0];
        return voices.find(v => v.lang === lang) || voices.find(v => v.lang && v.lang.startsWith(base)) || null;
    }
    function stopSpeaking() {
        if (synth) synth.cancel();
        if (activeBtn) activeBtn.classList.remove("speaking");
        activeBtn = null;
    }
    function speak(text, btn) {
        if (!synth || !soundOn) return;
        const wasActive = btn && btn === activeBtn;
        stopSpeaking();
        if (wasActive) return;
        const u = new SpeechSynthesisUtterance(text.replace(/_+/g, " blank "));
        u.lang = lang; u.rate = 0.85;
        const v = pickVoice();
        if (v) u.voice = v;
        if (btn) {
            activeBtn = btn; btn.classList.add("speaking");
            u.onend = u.onerror = () => { btn.classList.remove("speaking"); if (activeBtn === btn) activeBtn = null; };
        }
        synth.speak(u);
    }

    show(0);
})();
