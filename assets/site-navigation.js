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
        function buildWavyPaperPath(w, h) {
            const padX = w * (14 / 460);
            const padY = h * (14 / 300);
            const ampX = w * (6.5 / 460);
            const ampY = h * (6.5 / 300);
            const left = padX;
            const right = w - padX;
            const top = padY;
            const bottom = h - padY;
            const hWaves = 10;
            const vWaves = 7;

            const pts = [];
            for (let i = 0; i < hWaves; i++) {
                const x = left + (right - left) * (i / hWaves);
                const y = top + (i % 2 === 0 ? -1 : 1) * ampY * (0.8 + 0.25 * Math.sin(i * 1.7));
                pts.push({ x, y });
            }
            for (let i = 0; i < vWaves; i++) {
                const y = top + (bottom - top) * (i / vWaves);
                const x = right + (i % 2 === 0 ? 1 : -1) * ampX * (0.8 + 0.25 * Math.cos(i * 1.9));
                pts.push({ x, y });
            }
            for (let i = 0; i < hWaves; i++) {
                const x = right - (right - left) * (i / hWaves);
                const y = bottom + (i % 2 === 0 ? 1 : -1) * ampY * (0.8 + 0.25 * Math.sin(i * 1.5 + 0.7));
                pts.push({ x, y });
            }
            for (let i = 0; i < vWaves; i++) {
                const y = bottom - (bottom - top) * (i / vWaves);
                const x = left + (i % 2 === 0 ? -1 : 1) * ampX * (0.8 + 0.25 * Math.cos(i * 1.6 + 0.4));
                pts.push({ x, y });
            }

            const mid = (a, b) => `${((a.x + b.x) / 2).toFixed(2)} ${((a.y + b.y) / 2).toFixed(2)}`;
            let d = `M ${mid(pts[pts.length - 1], pts[0])}`;
            for (let i = 0; i < pts.length; i++) {
                const curr = pts[i];
                const next = pts[(i + 1) % pts.length];
                d += ` Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}, ${mid(curr, next)}`;
            }
            return d + " Z";
        }

        const sheetPath = buildWavyPaperPath(460, 300);
        const welcome = document.createElement("dialog");
        welcome.className = "site-welcome";
        welcome.setAttribute("aria-labelledby", "site-welcome-message");
        welcome.innerHTML = `
            <canvas class="site-welcome-fire" aria-hidden="true"></canvas>
            <div class="site-welcome-paper">
                <svg class="site-welcome-sheet" viewBox="0 0 460 300" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                        <linearGradient id="site-welcome-paper-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#f3e5c8" />
                            <stop offset="55%" stop-color="#ead7b0" />
                            <stop offset="100%" stop-color="#dcc292" />
                        </linearGradient>
                        <radialGradient id="site-welcome-paper-vignette" cx="50%" cy="48%" r="65%">
                            <stop offset="58%" stop-color="#fff8e8" stop-opacity="0" />
                            <stop offset="100%" stop-color="#9e7643" stop-opacity="0.34" />
                        </radialGradient>
                        <filter id="site-welcome-paper-grain" x="0%" y="0%" width="100%" height="100%">
                            <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" seed="4" result="grain" />
                            <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.31  0 0 0 0 0.16  0 0 0 0.06 0" in="grain" result="tinted" />
                            <feComposite in="tinted" in2="SourceGraphic" operator="in" result="clippedGrain" />
                            <feMerge>
                                <feMergeNode in="SourceGraphic" />
                                <feMergeNode in="clippedGrain" />
                            </feMerge>
                        </filter>
                    </defs>
                    <g filter="url(#site-welcome-paper-grain)">
                        <path d="${sheetPath}" fill="url(#site-welcome-paper-grad)" stroke="#b89460" stroke-width="2" />
                        <path d="${sheetPath}" fill="url(#site-welcome-paper-vignette)" />
                    </g>
                </svg>
                <svg class="site-welcome-boat" width="120" height="86" viewBox="0 0 120 86" role="img" aria-label="Barco em chamas">
                    <path fill="#ed783f" d="M36 52c-11-13 4-21 2-33 8 4 10 11 10 17 9-9 2-19 12-30-1 13 13 17 13 31 6-4 8-10 7-16 10 8 14 20 6 31Z"/>
                    <path fill="#ffd17c" d="M48 52c-3-8 4-12 6-19 4 4 4 8 4 10 6-4 8-10 7-16 8 7 12 17 7 25Z"/>
                    <path fill="#986042" stroke="#e8b682" stroke-width="2" stroke-linejoin="round" d="M17 50h86L87 69H34Z"/>
                    <path fill="none" stroke="#7ba7b6" stroke-width="2" stroke-linecap="round" d="M10 74q8-4 16 0t16 0t16 0t16 0t16 0t16 0 M30 81q8-4 16 0t16 0t16 0t16 0"/>
                </svg>
                <p id="site-welcome-message">Queime o barco</p>
                <button type="button" autofocus>Queimar</button>
            </div>
        `;
        document.body.append(welcome);

        const paper = welcome.querySelector(".site-welcome-paper");
        const enterButton = welcome.querySelector("button");
        const fireCanvas = welcome.querySelector(".site-welcome-fire");
        let isBurning = false;
        let burnAnimationId = 0;
        let stopFireResize = null;
        let postBurnAshesCanvas = null;
        let stopAshesAnimation = null;

        function schedulePostBurnAshes() {
            if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

            const canvas = document.createElement("canvas");
            canvas.className = "site-welcome-ashes";
            canvas.setAttribute("aria-hidden", "true");
            Object.assign(canvas.style, {
                position: "fixed",
                inset: "0",
                width: "100%",
                height: "100%",
                pointerEvents: "none",
                zIndex: welcome.open ? "3" : "9998"
            });
            (welcome.open ? welcome : document.body).append(canvas);
            postBurnAshesCanvas = canvas;

            const ctx = canvas.getContext("2d");
            if (!ctx) {
                canvas.remove();
                postBurnAshesCanvas = null;
                return;
            }

            let vw = 0;
            let vh = 0;
            function syncSize() {
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                vw = window.innerWidth;
                vh = window.innerHeight;
                canvas.width = Math.floor(vw * dpr);
                canvas.height = Math.floor(vh * dpr);
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            }
            syncSize();
            window.addEventListener("resize", syncSize);

            const palette = [
                [224, 214, 198],
                [188, 177, 162],
                [150, 140, 128],
                [204, 192, 176]
            ];

            const totalFlakes = Math.max(120, Math.min(260, Math.floor((vw * vh) / 7000)));
            const flakes = Array.from({ length: totalFlakes }, () => {
                const sides = 4 + Math.floor(Math.random() * 3);
                const stretch = 0.55 + Math.random() * 0.7;
                const vertices = Array.from({ length: sides }, (_, idx) => {
                    const angle = (idx / sides) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
                    const dist = 0.5 + Math.random() * 0.55;
                    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * stretch };
                });
                const color = palette[Math.floor(Math.random() * palette.length)];
                return {
                    x: Math.random() * (vw + 80) - 40,
                    y: Math.random() * (vh + 80) - 40,
                    vx: (Math.random() - 0.35) * 26,
                    vy: 14 + Math.random() * 38,
                    size: 2.2 + Math.random() * 5.6,
                    rot: Math.random() * Math.PI * 2,
                    vRot: (Math.random() - 0.5) * 2.4,
                    swayFreq: 1.4 + Math.random() * 2.2,
                    swayPhase: Math.random() * Math.PI * 2,
                    swayAmp: 12 + Math.random() * 24,
                    alpha: 0.32 + Math.random() * 0.52,
                    delay: Math.random() * 0.06,
                    ember: Math.random() < 0.14,
                    color,
                    vertices
                };
            });

            const duration = 8000;
            const start = performance.now();
            let last = start;
            let ashesRafId = 0;

            function cleanup() {
                if (ashesRafId) {
                    cancelAnimationFrame(ashesRafId);
                    ashesRafId = 0;
                }
                window.removeEventListener("resize", syncSize);
                canvas.remove();
                if (postBurnAshesCanvas === canvas) postBurnAshesCanvas = null;
                if (stopAshesAnimation === cleanup) stopAshesAnimation = null;
            }
            stopAshesAnimation = cleanup;

            function frame(now) {
                const elapsed = now - start;
                const progress = Math.min(elapsed / duration, 1);
                const dt = Math.min((now - last) / 1000, 0.05);
                last = now;

                ctx.clearRect(0, 0, vw, vh);

                const fadeOut = progress > 0.72
                    ? 1 - ((progress - 0.72) / 0.28) * ((progress - 0.72) / 0.28) * (3 - 2 * ((progress - 0.72) / 0.28))
                    : 1;

                for (let i = 0; i < flakes.length; i++) {
                    const f = flakes[i];
                    const appearRaw = Math.max(0, Math.min((progress - f.delay) / 0.10, 1));
                    const appear = appearRaw * appearRaw * (3 - 2 * appearRaw);
                    const alpha = f.alpha * appear * fadeOut;
                    if (alpha <= 0.005) continue;

                    const timeSec = elapsed / 1000;
                    f.x += (f.vx + Math.sin(timeSec * f.swayFreq + f.swayPhase) * f.swayAmp) * dt;
                    f.y += (f.vy + Math.cos(timeSec * f.swayFreq * 0.7 + f.swayPhase) * 6) * dt;
                    f.rot += f.vRot * dt;

                    if (f.y > vh + 30) f.y = -25;
                    if (f.x > vw + 40) f.x = -35;
                    else if (f.x < -40) f.x = vw + 35;

                    ctx.save();
                    ctx.translate(f.x, f.y);
                    ctx.rotate(f.rot);
                    if (f.ember && progress < 0.35) {
                        const cool = progress / 0.35;
                        const r = Math.round(232 + (f.color[0] - 232) * cool);
                        const g = Math.round(115 + (f.color[1] - 115) * cool);
                        const b = Math.round(45 + (f.color[2] - 45) * cool);
                        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
                    } else {
                        ctx.fillStyle = `rgba(${f.color[0]}, ${f.color[1]}, ${f.color[2]}, ${alpha.toFixed(3)})`;
                    }
                    ctx.beginPath();
                    for (let v = 0; v < f.vertices.length; v++) {
                        const pt = f.vertices[v];
                        if (v === 0) ctx.moveTo(pt.x * f.size, pt.y * f.size);
                        else ctx.lineTo(pt.x * f.size, pt.y * f.size);
                    }
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }

                if (progress < 1) {
                    ashesRafId = requestAnimationFrame(frame);
                } else {
                    ashesRafId = 0;
                    cleanup();
                }
            }

            ashesRafId = requestAnimationFrame(frame);
        }

        function closeWelcome() {
            if (burnAnimationId) {
                cancelAnimationFrame(burnAnimationId);
                burnAnimationId = 0;
            }
            if (stopFireResize) {
                stopFireResize();
                stopFireResize = null;
            }
            if (postBurnAshesCanvas && postBurnAshesCanvas.isConnected) {
                postBurnAshesCanvas.style.zIndex = "9998";
                document.body.append(postBurnAshesCanvas);
            }
            if (welcome.open) welcome.close();
        }

        function createBurnOverlay(width, height, ignitionCount) {
            const svgNS = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(svgNS, "svg");
            svg.setAttribute("class", "site-welcome-burn-overlay");
            svg.setAttribute("aria-hidden", "true");
            svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

            const seed = Math.floor(Math.random() * 100);
            const pad = 80;
            const filterAttrs = `filterUnits="userSpaceOnUse" x="${-pad}" y="${-pad}" width="${width + pad * 2}" height="${height + pad * 2}"`;
            svg.innerHTML = `
                <defs>
                    <filter id="site-welcome-turbulence" ${filterAttrs}>
                        <feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="4" seed="${seed}" result="noise" />
                        <feDisplacementMap in="SourceGraphic" in2="noise" scale="34" xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                    <filter id="site-welcome-ember-glow" ${filterAttrs}>
                        <feGaussianBlur stdDeviation="4" result="blur" />
                        <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                    <mask id="site-welcome-paper-mask" maskUnits="userSpaceOnUse" x="${-pad}" y="${-pad}" width="${width + pad * 2}" height="${height + pad * 2}">
                        <path d="${buildWavyPaperPath(width, height)}" fill="white" stroke="white" stroke-width="2" />
                        <g class="burn-mask-holes" filter="url(#site-welcome-turbulence)"></g>
                    </mask>
                </defs>
                <g mask="url(#site-welcome-paper-mask)">
                    <g filter="url(#site-welcome-turbulence)">
                        <g class="burn-scorch-rings"></g>
                        <g class="burn-ember-rings" filter="url(#site-welcome-ember-glow)"></g>
                        <g class="burn-filament-rings"></g>
                    </g>
                </g>
            `;

            const maskGroup = svg.querySelector(".burn-mask-holes");
            const scorchGroup = svg.querySelector(".burn-scorch-rings");
            const emberGroup = svg.querySelector(".burn-ember-rings");
            const filamentGroup = svg.querySelector(".burn-filament-rings");

            const ringRefs = [];
            for (let i = 0; i < ignitionCount; i++) {
                const maskHole = document.createElementNS(svgNS, "circle");
                maskHole.setAttribute("fill", "black");
                maskHole.setAttribute("r", "0");

                const scorch = document.createElementNS(svgNS, "circle");
                scorch.setAttribute("fill", "#140904");
                scorch.setAttribute("opacity", "0.94");
                scorch.setAttribute("r", "0");

                const ember = document.createElementNS(svgNS, "circle");
                ember.setAttribute("fill", "none");
                ember.setAttribute("stroke", "#ff5c16");
                ember.setAttribute("stroke-width", "10");
                ember.setAttribute("r", "0");

                const filament = document.createElementNS(svgNS, "circle");
                filament.setAttribute("fill", "none");
                filament.setAttribute("stroke", "#ffe194");
                filament.setAttribute("stroke-width", "3.5");
                filament.setAttribute("r", "0");

                maskGroup.append(maskHole);
                scorchGroup.append(scorch);
                emberGroup.append(ember);
                filamentGroup.append(filament);
                ringRefs.push({ maskHole, scorch, ember, filament });
            }

            paper.append(svg);
            return ringRefs;
        }

        function burnWelcomeDialog() {
            if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
                closeWelcome();
                return;
            }

            const ctx = fireCanvas.getContext("2d");
            let paperRect = paper.getBoundingClientRect();
            const width = Math.max(1, Math.round(paperRect.width));
            const height = Math.max(1, Math.round(paperRect.height));
            if (!ctx || width <= 1 || height <= 1) {
                closeWelcome();
                return;
            }

            const maxRadius = Math.hypot(width * 0.5, Math.max(height - 56, 56)) + 50;
            const ignitions = [
                { cx: width * 0.50, cy: 56, start: 0.00, end: 0.90, maxR: maxRadius, r: 0 }
            ];

            const ringRefs = createBurnOverlay(width, height, ignitions.length);
            paper.classList.add("is-burning");

            function syncCanvasSize() {
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                fireCanvas.width = Math.floor(window.innerWidth * dpr);
                fireCanvas.height = Math.floor(window.innerHeight * dpr);
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                paperRect = paper.getBoundingClientRect();
            }
            syncCanvasSize();
            window.addEventListener("resize", syncCanvasSize);
            stopFireResize = () => window.removeEventListener("resize", syncCanvasSize);

            const flames = [];
            const sparks = [];
            const ashes = [];

            function spawnFlame(x, y, scale = 1) {
                flames.push({
                    x,
                    y,
                    vx: (Math.random() - 0.5) * 28 * scale,
                    vy: -(34 + Math.random() * 64) * scale,
                    size: (7 + Math.random() * 13) * scale,
                    age: 0,
                    life: 0.32 + Math.random() * 0.36,
                    wobble: Math.random() * Math.PI * 2
                });
            }

            function spawnSpark(x, y) {
                sparks.push({
                    x,
                    y,
                    vx: (Math.random() - 0.5) * 44,
                    vy: -(60 + Math.random() * 98),
                    size: 1.1 + Math.random() * 2.1,
                    age: 0,
                    life: 0.65 + Math.random() * 0.85,
                    freq: 3.5 + Math.random() * 5,
                    phase: Math.random() * Math.PI * 2,
                    hot: Math.random() > 0.35
                });
            }

            function spawnAsh(x, y) {
                const sides = 4 + Math.floor(Math.random() * 2);
                const vertices = Array.from({ length: sides }, (_, idx) => {
                    const angle = (idx / sides) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
                    const dist = 0.55 + Math.random() * 0.55;
                    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
                });
                ashes.push({
                    x,
                    y,
                    vx: (Math.random() - 0.45) * 32,
                    vy: -(18 + Math.random() * 44),
                    size: 2.8 + Math.random() * 5.2,
                    rot: Math.random() * Math.PI * 2,
                    vRot: (Math.random() - 0.5) * 3.5,
                    age: 0,
                    life: 0.9 + Math.random() * 0.9,
                    glowing: Math.random() < 0.25,
                    vertices
                });
            }

            // Explosão inicial de fogo saindo do barco ao clicar em Entrar.
            const boatX = paperRect.left + width * 0.5;
            const boatY = paperRect.top + 52;
            for (let i = 0; i < 32; i++) {
                spawnFlame(boatX + (Math.random() - 0.5) * 56, boatY + (Math.random() - 0.5) * 20, 1.25);
            }
            for (let i = 0; i < 24; i++) {
                spawnSpark(boatX + (Math.random() - 0.5) * 54, boatY + (Math.random() - 0.5) * 18);
            }
            for (let i = 0; i < 10; i++) {
                spawnAsh(boatX + (Math.random() - 0.5) * 48, boatY + (Math.random() - 0.5) * 14);
            }

            const totalDuration = 9000;
            const startTime = performance.now();
            let lastTime = startTime;
            let backdropFading = false;
            let ashesStarted = false;

            function tick(now) {
                const elapsed = now - startTime;
                const progress = Math.min(elapsed / totalDuration, 1);
                const dt = Math.min((now - lastTime) / 1000, 0.05);
                lastTime = now;

                const burnProgress = Math.min(progress / 0.92, 1);
                const tailAlpha = progress > 0.92 ? Math.max(0, 1 - (progress - 0.92) / 0.08) : 1;
                if (!backdropFading && progress >= 0.80) {
                    backdropFading = true;
                    welcome.classList.add("is-fading-backdrop");
                }
                if (!ashesStarted && progress >= 0.72) {
                    ashesStarted = true;
                    schedulePostBurnAshes();
                }

                // Atualiza os furos orgânicos do papel e suas bordas em brasa.
                for (let i = 0; i < ignitions.length; i++) {
                    const ig = ignitions[i];
                    const local = Math.max(0, Math.min((progress - ig.start) / (ig.end - ig.start), 1));
                    const eased = Math.pow(local, 1.15);
                    ig.r = ig.maxR * eased;

                    const refs = ringRefs[i];
                    const visible = ig.r > 0.5 ? 1 : 0;
                    refs.maskHole.setAttribute("cx", ig.cx.toFixed(1));
                    refs.maskHole.setAttribute("cy", ig.cy.toFixed(1));
                    refs.maskHole.setAttribute("r", ig.r.toFixed(1));

                    refs.scorch.setAttribute("cx", ig.cx.toFixed(1));
                    refs.scorch.setAttribute("cy", ig.cy.toFixed(1));
                    refs.scorch.setAttribute("r", (visible ? ig.r + 16 : 0).toFixed(1));

                    refs.ember.setAttribute("cx", ig.cx.toFixed(1));
                    refs.ember.setAttribute("cy", ig.cy.toFixed(1));
                    refs.ember.setAttribute("r", (visible ? ig.r + 5 : 0).toFixed(1));

                    refs.filament.setAttribute("cx", ig.cx.toFixed(1));
                    refs.filament.setAttribute("cy", ig.cy.toFixed(1));
                    refs.filament.setAttribute("r", (visible ? ig.r + 1.5 : 0).toFixed(1));
                }

                // O papel se curva levemente com o calor e escurece antes de sumir por completo.
                const fadeTail = progress > 0.86 ? Math.max(0, 1 - (progress - 0.86) / 0.09) : 1;
                paper.style.opacity = fadeTail.toFixed(3);
                paper.style.transform = `translateY(${(-burnProgress * 10).toFixed(2)}px) scale(${(1 - burnProgress * 0.045).toFixed(4)}) rotate(${(Math.sin(burnProgress * 5) * 0.6).toFixed(2)}deg)`;
                paper.style.filter = `sepia(${Math.min(0.68, burnProgress * 0.85).toFixed(3)}) brightness(${(1 - burnProgress * 0.2).toFixed(3)}) contrast(${(1 + burnProgress * 0.15).toFixed(3)})`;

                // Emite chamas, faíscas e cinzas apenas nas bordas do papel que ainda está queimando.
                if (progress < 0.90) {
                    const currentRect = paper.getBoundingClientRect();
                    for (let i = 0; i < ignitions.length; i++) {
                        const ig = ignitions[i];
                        if (ig.r < 3 || ig.r > ig.maxR * 0.94) continue;

                        for (let s = 0; s < 10; s++) {
                            const angle = Math.random() * Math.PI * 2;
                            const px = ig.cx + Math.cos(angle) * ig.r + (Math.random() - 0.5) * 14;
                            const py = ig.cy + Math.sin(angle) * ig.r + (Math.random() - 0.5) * 14;
                            if (px < -10 || px > width + 10 || py < -10 || py > height + 10) continue;

                            const vx = currentRect.left + px;
                            const vy = currentRect.top + py;
                            spawnFlame(vx, vy, 0.9 + Math.random() * 0.5);
                            if (Math.random() < 0.65) spawnSpark(vx, vy);
                            if (Math.random() < 0.55) spawnAsh(vx, vy);
                        }
                    }
                }

                ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

                // Brilho quente das chamas iluminando o papel em combustão.
                const glowAlpha = Math.sin(Math.min(progress / 0.85, 1) * Math.PI) * 0.24 * tailAlpha;
                if (glowAlpha > 0.005) {
                    const gx = paperRect.left + width * 0.5;
                    const gy = paperRect.top + height * 0.5;
                    const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(width, height) * 0.85);
                    glow.addColorStop(0, `rgba(255, 130, 35, ${glowAlpha.toFixed(3)})`);
                    glow.addColorStop(0.55, `rgba(220, 65, 12, ${(glowAlpha * 0.45).toFixed(3)})`);
                    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
                    ctx.fillStyle = glow;
                    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
                }

                // Desenha cinzas primeiro, depois chamas e faíscas em modo aditivo.
                for (let i = ashes.length - 1; i >= 0; i--) {
                    const a = ashes[i];
                    a.age += dt;
                    if (a.age >= a.life) {
                        ashes.splice(i, 1);
                        continue;
                    }
                    const k = a.age / a.life;
                    a.vx += Math.sin(a.age * 5 + a.rot) * 18 * dt;
                    a.x += a.vx * dt;
                    a.y += a.vy * dt;
                    a.rot += a.vRot * dt;

                    const alpha = (1 - k) * 0.85 * tailAlpha;
                    const scale = a.size * (1 - k * 0.45);
                    ctx.save();
                    ctx.translate(a.x, a.y);
                    ctx.rotate(a.rot);
                    ctx.fillStyle = a.glowing && k < 0.45
                        ? `rgba(215, 92, 24, ${alpha.toFixed(3)})`
                        : `rgba(34, 27, 21, ${alpha.toFixed(3)})`;
                    ctx.beginPath();
                    for (let v = 0; v < a.vertices.length; v++) {
                        const pt = a.vertices[v];
                        if (v === 0) ctx.moveTo(pt.x * scale, pt.y * scale);
                        else ctx.lineTo(pt.x * scale, pt.y * scale);
                    }
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }

                ctx.save();
                ctx.globalCompositeOperation = "lighter";

                for (let i = flames.length - 1; i >= 0; i--) {
                    const f = flames[i];
                    f.age += dt;
                    if (f.age >= f.life) {
                        flames.splice(i, 1);
                        continue;
                    }
                    const k = f.age / f.life;
                    f.x += (f.vx + Math.sin(f.age * 14 + f.wobble) * 18) * dt;
                    f.y += f.vy * dt;
                    const r = f.size * (1 - k * 0.35);
                    const alpha = (1 - k) * 0.62 * tailAlpha;

                    const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
                    grad.addColorStop(0, `rgba(255, 244, 188, ${alpha.toFixed(3)})`);
                    grad.addColorStop(0.45, `rgba(255, 118, 28, ${(alpha * 0.8).toFixed(3)})`);
                    grad.addColorStop(1, "rgba(180, 32, 0, 0)");
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
                    ctx.fill();
                }

                for (let i = sparks.length - 1; i >= 0; i--) {
                    const s = sparks[i];
                    s.age += dt;
                    if (s.age >= s.life) {
                        sparks.splice(i, 1);
                        continue;
                    }
                    const k = s.age / s.life;
                    s.x += (s.vx + Math.sin(s.age * s.freq + s.phase) * 28) * dt;
                    s.y += s.vy * dt;
                    const alpha = (1 - k) * 0.95 * tailAlpha;

                    ctx.fillStyle = s.hot
                        ? `rgba(255, 224, 130, ${alpha.toFixed(3)})`
                        : `rgba(255, 112, 32, ${alpha.toFixed(3)})`;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, s.size * (1 - k * 0.4), 0, Math.PI * 2);
                    ctx.fill();
                }

                ctx.restore();

                if (progress < 1) {
                    burnAnimationId = requestAnimationFrame(tick);
                } else {
                    burnAnimationId = 0;
                    closeWelcome();
                    if (!ashesStarted) {
                        ashesStarted = true;
                        schedulePostBurnAshes();
                    }
                }
            }

            burnAnimationId = requestAnimationFrame(tick);
        }

        enterButton.addEventListener("click", () => {
            if (isBurning) return;
            isBurning = true;
            enterButton.textContent = "Não é sobre barcos";
            enterButton.disabled = true;
            try {
                sessionStorage.setItem(welcomeKey, "yes");
            } catch {
                // O botão funciona mesmo sem gravar a preferência da sessão.
            }
            tryToPlay();
            burnWelcomeDialog();
        });
        welcome.addEventListener("cancel", () => {
            if (burnAnimationId) {
                cancelAnimationFrame(burnAnimationId);
                burnAnimationId = 0;
            }
            if (stopAshesAnimation) {
                stopAshesAnimation();
            }
        });
        welcome.addEventListener("close", () => {
            if (burnAnimationId) {
                cancelAnimationFrame(burnAnimationId);
                burnAnimationId = 0;
            }
            if (stopFireResize) {
                stopFireResize();
                stopFireResize = null;
            }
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
