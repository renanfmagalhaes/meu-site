(() => {
    const siteRoot = new URL("../", document.currentScript.src);
    const sectionPaths = new Set([
        "", "index.html", "filmes.html", "series.html", "livros.html", "musicas.html",
        "jogos.html", "tutoriais.html", "devaneio.html", "detalhe.html", "fotos.html"
    ].map(page => new URL(page, siteRoot).pathname));
    let currentPage = new URL(location.href);
    let pendingNavigation;

    const player = document.createElement("section");
    player.className = "site-music";
    player.setAttribute("aria-labelledby", "site-music-title");
    player.innerHTML = `
        <h2 id="site-music-title" class="home-label">O Anjo Mais Velho · O Teatro Mágico</h2>
        <audio controls aria-labelledby="site-music-title"></audio>
    `;
    const audio = player.querySelector("audio");
    audio.src = new URL("assets/audio/o-anjo-mais-velho.mp3", siteRoot);
    document.querySelector("main").before(player);

    function stopWaitingForClick() {
        document.removeEventListener("click", playOnFirstClick, true);
    }

    function playOnFirstClick(event) {
        if (!event.isTrusted || audio.contains(event.target)) return;
        stopWaitingForClick();
        audio.play().catch(() => {
            // Os controles nativos continuam disponíveis se a tentativa falhar.
        });
    }

    document.addEventListener("click", playOnFirstClick, true);
    audio.addEventListener("play", stopWaitingForClick, { once: true });
    audio.play().catch(error => {
        if (error.name !== "NotAllowedError") stopWaitingForClick();
    });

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
