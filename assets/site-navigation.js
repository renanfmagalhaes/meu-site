(() => {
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
        <h2 id="site-music-title" class="home-label">O Anjo Mais Velho · O Teatro Mágico</h2>
        <audio controls loop aria-labelledby="site-music-title"></audio>
    `;
    const audio = player.querySelector("audio");
    audio.src = new URL("assets/audio/o-anjo-mais-velho.mp3", siteRoot);

    const countdown = document.createElement("section");
    countdown.setAttribute("aria-labelledby", "site-countdown-title");
    countdown.innerHTML = `
        <h2 id="site-countdown-title" class="home-label">Contagem regressiva para <time datetime="2028-01-20">20/01/2028</time></h2>
        <p class="site-countdown" role="timer"></p>
    `;
    const timer = countdown.querySelector("[role=timer]");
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
    siteTools.append(player, countdown);
    document.querySelector("main").before(siteTools);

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
            <p id="site-welcome-message">Não subestime: eu já queimei o barco comigo dentro para me forçar a nadar.</p>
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
