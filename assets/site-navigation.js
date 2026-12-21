(() => {
    // Altere para false para desativar o efeito de chuva no site todo.
    const CHUVA_ATIVA = true;

    const siteRoot = new URL("../", document.currentScript.src);
    const sectionPaths = new Set([
        "", "index.html", "filmes.html", "series.html", "livros.html", "musicas.html",
        "jogos.html", "tutoriais.html", "devaneio.html", "detalhe.html", "fotos.html", "treino.html"
    ].map(page => new URL(page, siteRoot).pathname));
    let currentPage = new URL(location.href);
    let pendingNavigation;

    const player = document.createElement("section");
    player.className = "site-music";
    player.setAttribute("aria-labelledby", "site-music-title");
    player.innerHTML = `
        <h2 id="site-music-title" class="home-label">Olhe para o espelho</h2>
        <audio controls loop aria-labelledby="site-music-title"></audio>
    `;
    const audio = player.querySelector("audio");
    audio.src = new URL("assets/audio/yellow.mp3", siteRoot);

    const timer = document.createElement("p");
    timer.className = "site-countdown";
    timer.setAttribute("role", "timer");
    timer.setAttribute("aria-label", "Tempo restante até 20 de janeiro de 2028");
    const deadline = Date.parse("2028-01-20T00:00:00-03:00");
    let countdownInterval;
    function updateCountdown() {
        const secondsLeft = Math.ceil((deadline - Date.now()) / 1000);
        if (secondsLeft <= 0) {
            timer.textContent = "Contagem encerrada.";
            clearInterval(countdownInterval);
            return;
        }
        const days = Math.floor(secondsLeft / 86400);
        const hours = Math.floor(secondsLeft / 3600) % 24;
        const minutes = Math.floor(secondsLeft / 60) % 60;
        const seconds = secondsLeft % 60;
        timer.textContent = `${days} ${days === 1 ? "dia" : "dias"} · ${hours}h ${minutes}min ${seconds}s`;
    }
    if (Date.now() < deadline) countdownInterval = setInterval(updateCountdown, 1000);
    updateCountdown();

    const siteTools = document.createElement("div");
    siteTools.className = "site-tools";
    siteTools.append(player, timer);
    document.querySelector("main").before(siteTools);

    /** Inicia o efeito de chuva em tela cheia quando CHUVA_ATIVA for true. */
    function iniciarChuva() {
        if (!CHUVA_ATIVA) return;

        const canvas = document.createElement("canvas");
        canvas.className = "site-rain";
        canvas.setAttribute("aria-hidden", "true");
        Object.assign(canvas.style, {
            position: "fixed",
            inset: "0",
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            zIndex: "9999"
        });
        document.body.append(canvas);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let drops = [];

        function createDrop(startAtTop = false) {
            const depth = Math.random();
            return {
                x: Math.random() * (width + 120) - 60,
                y: startAtTop ? -20 - Math.random() * 80 : Math.random() * height,
                length: 16 + depth * 24,
                speed: 480 + depth * 480,
                wind: -50 - depth * 35,
                alpha: 0.25 + depth * 0.35,
                width: 1 + depth * 1.2
            };
        }

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const targetCount = Math.max(80, Math.min(240, Math.floor((width * height) / 7500)));
            drops = Array.from({ length: targetCount }, () => createDrop(false));
        }

        resize();
        window.addEventListener("resize", resize);

        let lastTime = performance.now();
        function frame(now) {
            const dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;

            ctx.clearRect(0, 0, width, height);
            ctx.lineCap = "round";

            for (let i = 0; i < drops.length; i++) {
                const d = drops[i];
                d.x += d.wind * dt;
                d.y += d.speed * dt;

                if (d.y > height + 30 || d.x < -80) {
                    drops[i] = createDrop(true);
                    continue;
                }

                const dx = (d.wind / d.speed) * d.length;
                ctx.beginPath();
                ctx.moveTo(d.x, d.y);
                ctx.lineTo(d.x + dx, d.y + d.length);
                ctx.strokeStyle = `rgba(234, 223, 202, ${d.alpha})`;
                ctx.lineWidth = d.width;
                ctx.stroke();
            }

            requestAnimationFrame(frame);
        }

        requestAnimationFrame(frame);
    }

    iniciarChuva();

    function stopWaitingForInteraction() {
        document.removeEventListener("pointerup", playAfterInteraction, true);
        document.removeEventListener("click", playAfterInteraction, true);
    }

    function tryToPlay() {
        audio.play().then(stopWaitingForInteraction, error => {
            if (error.name === "NotSupportedError") stopWaitingForInteraction();
        });
    }

    function playAfterInteraction(event) {
        if (!event.isTrusted || event.button !== 0 || audio.contains(event.target) || !audio.paused) return;
        tryToPlay();
    }

    audio.addEventListener("playing", stopWaitingForInteraction, { once: true });

    function enablePlaybackFallback() {
        document.addEventListener("pointerup", playAfterInteraction, true);
        document.addEventListener("click", playAfterInteraction, true);
    }

    const welcomeKey = "meu-site:welcome-entered";
    let hasEntered = false;
    try {
        hasEntered = sessionStorage.getItem(welcomeKey) === "yes";
    } catch {
        // A janela continua disponível quando o armazenamento está bloqueado.
    }

    if (hasEntered) {
        enablePlaybackFallback();
        tryToPlay();
    } else {
        const welcome = document.createElement("dialog");
        welcome.className = "site-welcome";
        welcome.setAttribute("aria-labelledby", "site-welcome-message");
        welcome.innerHTML = `
            <svg width="120" height="86" viewBox="0 0 120 86" role="img" aria-label="Barco em chamas">
                <path fill="#ed783f" d="M36 52c-11-13 4-21 2-33 8 4 10 11 10 17 9-9 2-19 12-30-1 13 13 17 13 31 6-4 8-10 7-16 10 8 14 20 6 31Z"/>
                <path fill="#ffd17c" d="M48 52c-3-8 4-12 6-19 4 4 4 8 4 10 6-4 8-10 7-16 8 7 12 17 7 25Z"/>
                <path fill="#986042" stroke="#e8b682" stroke-width="2" stroke-linejoin="round" d="M17 50h86L87 69H34Z"/>
                <path fill="none" stroke="#7ba7b6" stroke-width="2" stroke-linecap="round" d="M10 74q8-4 16 0t16 0t16 0t16 0t16 0t16 0 M30 81q8-4 16 0t16 0t16 0t16 0"/>
            </svg>
            <p id="site-welcome-message">Queime o barco</p>
            <button type="button" autofocus>Entrar</button>
        `;
        document.body.append(welcome);
        welcome.querySelector("button").addEventListener("click", () => {
            try {
                sessionStorage.setItem(welcomeKey, "yes");
            } catch {
                // O botão funciona mesmo sem gravar a preferência da sessão.
            }
            welcome.close();
            tryToPlay();
        });
        welcome.addEventListener("close", () => {
            welcome.remove();
            if (audio.paused) enablePlaybackFallback();
        }, { once: true });
        welcome.showModal();
    }

    async function showSection(url, addHistoryEntry) {
        pendingNavigation?.abort();
        if (url.pathname === currentPage.pathname && url.search === currentPage.search) return;

        const navigation = new AbortController();
        pendingNavigation = navigation;

        try {
            const response = await fetch(url, { signal: navigation.signal });
            if (!response.ok || response.redirected) throw new Error("Página indisponível");

            const html = await response.text();
            if (navigation.signal.aborted) return;

            const page = new DOMParser().parseFromString(html, "text/html");
            const header = page.querySelector("body > header");
            const main = page.querySelector("body > main");
            const initializer = page.querySelector("script[data-section-init]");
            if (!header || !main || !initializer) throw new Error("Página sem conteúdo de seção");

            if (addHistoryEntry) history.pushState(null, "", url);
            currentPage = url;
            document.title = page.title;

            document.querySelector("body > header").replaceWith(header);
            document.querySelector("body > main").replaceWith(main);

            const script = document.createElement("script");
            script.textContent = initializer.textContent;
            main.after(script);
            script.remove();

            if (addHistoryEntry) {
                main.tabIndex = -1;
                main.focus({ preventScroll: true });
            }
            window.scrollTo(0, 0);
        } catch (error) {
            if (navigation.signal.aborted) return;
            if (addHistoryEntry) location.assign(url);
            else location.reload();
        } finally {
            if (pendingNavigation === navigation) pendingNavigation = undefined;
        }
    }

    function isSection(url) {
        return url.origin === siteRoot.origin && sectionPaths.has(url.pathname);
    }

    if (location.protocol === "file:") return;

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 ||
            event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

        const link = event.target.closest("a[href]");
        if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;

        const url = new URL(link.href);
        if (!isSection(url) || url.hash) return;

        event.preventDefault();
        showSection(url, true);
    });

    window.addEventListener("popstate", () => {
        const url = new URL(location.href);
        if (isSection(url)) showSection(url, false);
    });
})();
