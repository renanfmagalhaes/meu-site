/* ============================================================
   Renan Magalhães - Renderização a partir dos arquivos JSON
   Reutilizado em todas as páginas (categorias + home)
   ============================================================ */

/**
 * Converte uma data em texto para um objeto Date, aceitando tanto o formato
 * esperado (AAAA-MM-DD) quanto o formato brasileiro (DD/MM/AAAA), caso
 * alguém digite errado no JSON sem querer.
 */
function parseData(dateStr) {
    if (!dateStr) return new Date(0);

    const br = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (br) {
        const [, dd, mm, yyyy] = br;
        return new Date(`${yyyy}-${mm}-${dd}T00:00:00`);
    }

    const brTraco = dateStr.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (brTraco) {
        const [, dd, mm, yyyy] = brTraco;
        return new Date(`${yyyy}-${mm}-${dd}T00:00:00`);
    }

    const iso = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
        return new Date(`${dateStr}T00:00:00`);
    }

    // Formato desconhecido: tenta do jeito padrão e avisa no console
    console.warn(`Data em formato inesperado: "${dateStr}". Use AAAA-MM-DD.`);
    return new Date(dateStr);
}

/**
 * Devolve o ano de um item como texto (ex: "2026"). Usa o campo "year" do
 * item, se existir; senão, tira o ano do campo "date".
 */
function anoDoItem(item) {
    if (item.year) return String(item.year);
    if (!item.date) return "";
    const d = parseData(item.date);
    return isNaN(d) || d.getTime() === 0 ? "" : String(d.getFullYear());
}

/**
 * Busca um arquivo JSON de dados e devolve os itens já ordenados
 * do mais recente para o mais antigo (usando o campo "date").
 */
async function loadItems(jsonPath) {
    const res = await fetch(jsonPath);
    if (!res.ok) {
        throw new Error(`Não foi possível carregar ${jsonPath} (status ${res.status})`);
    }
    const items = await res.json();
    items.sort((a, b) => parseData(b.date) - parseData(a.date));
    return items;
}

/**
 * Extrai o ID de 11 caracteres de um link do YouTube, aceitando os formatos
 * mais comuns: watch?v=, youtu.be/, embed/ e shorts/.
 */
function extractYoutubeId(url) {
    if (!url) return null;
    const patterns = [
        /(?:youtube\.com\/watch\?v=)([\w-]{11})/,
        /(?:youtu\.be\/)([\w-]{11})/,
        /(?:youtube\.com\/embed\/)([\w-]{11})/,
        /(?:youtube\.com\/shorts\/)([\w-]{11})/
    ];
    for (const re of patterns) {
        const m = url.match(re);
        if (m) return m[1];
    }
    return null;
}

/** Gera o HTML de um único card. Se o item tiver "link" (ou uma "category" for passada), o card inteiro vira um link clicável. */
function cardHTML(item, options = {}) {
    const { showBadge = false, badgeLabel = "", category = null, respeitarTamanho = false } = options;

    // Campo opcional "tamanho" no JSON: "inteira" (ou "real") mostra a foto sem corte,
    // no tamanho real, ocupando a linha toda. Qualquer outro valor (ou sem o campo)
    // mantém o cartão padrão. Só vale nas páginas de categoria, não na home.
    const tamanho = String(item.tamanho || "").toLowerCase();
    const fotoInteira = respeitarTamanho && ["inteira", "real", "full"].includes(tamanho);
    const cardClasse = fotoInteira ? "media-card card-inteira" : "media-card";
    const badge = showBadge ? `<span class="card-category">${badgeLabel}</span>` : "";
    const favoritoLabels = {
        filmes: "Filme favorito",
        livros: "Livro favorito",
    };
    const favoritoLabel =
        favoritoLabels[category] && item.favorito === true
            ? `<p class="card-favorito-label">${favoritoLabels[category]}</p>`
            : "";
    const platformBadge = item.platform
        ? `<span class="card-platform">🎮 ${item.platform}</span>`
        : "";
    const platformAttr = item.platform ? ` data-platform="${item.platform}"` : "";
    const ano = anoDoItem(item);
    const yearBadge = ano ? `<span class="card-year">📅 ${ano}</span>` : "";
    const yearAttr = ano ? ` data-year="${ano}"` : "";
    const tagsData = item.tags.join(" ");
    const tagSpans = item.tags
        .map(t => `<span class="tag" data-tag="${t}">${t}</span>`)
        .join("");

    const ratingBadge =
        item.rating !== undefined && item.rating !== null
            ? `<span class="card-rating">⭐ ${item.rating}</span>`
            : "";

    // Se o item tiver "youtube", trata como vídeo: usa a thumbnail do YouTube
    // (a não ser que um "img" próprio tenha sido definido) e mostra um ícone de play.
    const videoId = item.youtube ? extractYoutubeId(item.youtube) : null;
    const imgSrc = item.img || (videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : "");
    const playIcon = videoId ? `<span class="play-icon">▶</span>` : "";
    const videoAttr = videoId ? ` data-youtube="${videoId}"` : "";

    const cardInner = `
        <div class="${cardClasse}" data-tags="${tagsData}"${platformAttr}${yearAttr}>
            ${favoritoLabel}
            <div class="card-image"${videoAttr}>
                <img src="${imgSrc}" alt="${item.title}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.parentElement.classList.add('img-fallback');">
                ${playIcon}
                ${badge}
                ${platformBadge}
                ${yearBadge}
                ${ratingBadge}
            </div>
            <div class="card-content">
                <h3>${item.title}</h3>
                <p class="sinopse">${item.sinopse}</p>
                <div class="card-tags">${tagSpans}</div>
            </div>
        </div>`;

    // Vídeos nunca navegam para lugar nenhum — o clique só toca o player no próprio card.
    // Só itens sem "youtube" podem virar um link (para a página de detalhe ou um link customizado).
    if (videoId) return cardInner;

    // Prioridade: link customizado do item (ex: tutoriais) > página de detalhe genérica (ex: filmes, séries...)
    const detailLink =
        item.link || (category && item.id ? `detalhe.html?cat=${category}&id=${item.id}` : null);

    return detailLink ? `<a class="card-link" href="${detailLink}">${cardInner}</a>` : cardInner;
}

/* ---- Carregador da API do YouTube, compartilhado entre todos os players da página ---- */
let youtubeApiPromise = null;
function carregarYoutubeApi() {
    if (youtubeApiPromise) return youtubeApiPromise;
    youtubeApiPromise = new Promise(resolve => {
        if (window.YT && window.YT.Player) {
            resolve(window.YT);
            return;
        }
        const anterior = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (anterior) anterior();
            resolve(window.YT);
        };
        if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
            const tag = document.createElement("script");
            tag.src = "https://www.youtube.com/iframe_api";
            document.head.appendChild(tag);
        }
    });
    return youtubeApiPromise;
}

let ytPlayerContador = 0;

/** Pede tela cheia pro elemento, direto no gesto do usuário (exigência dos navegadores). */
function pedirTelaCheiaNativa(el) {
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    if (!req) return;
    try {
        const resultado = req.call(el);
        if (resultado && resultado.catch) resultado.catch(() => {});
    } catch (e) {
        // Navegador recusou (ex: iOS Safari não suporta em divs) — o modo CSS abaixo garante a experiência mesmo assim
    }
}

/** Ativa a "tela cheia" via CSS puro — cobre a tela inteira mesmo em navegadores
 *  (como o Safari do iPhone) que não suportam a Fullscreen API nativa em divs. */
function ativarModoTelaCheiaCss(el) {
    el.classList.add("tela-cheia-css");
    document.body.classList.add("travar-scroll");
}

/** Cria (ou reaproveita) o botão de fechar sobre o player em tela cheia. */
function anexarBotaoFechar(el, player) {
    let botao = el.querySelector(".fechar-tela-cheia");
    if (!botao) {
        botao = document.createElement("button");
        botao.className = "fechar-tela-cheia";
        botao.setAttribute("aria-label", "Fechar vídeo");
        botao.textContent = "✕";
        el.appendChild(botao);
    }
    botao.onclick = ev => {
        ev.stopPropagation();
        sairDoModoTelaCheia(el, player);
    };
}

/** Sai do modo tela cheia (CSS e nativo, se algum estiver ativo) e pausa o vídeo. */
function sairDoModoTelaCheia(el, player) {
    el.classList.remove("tela-cheia-css");
    document.body.classList.remove("travar-scroll");
    if (document.fullscreenElement || document.webkitFullscreenElement) {
        const sair = document.exitFullscreen || document.webkitExitFullscreen;
        if (sair) {
            const resultado = sair.call(document);
            if (resultado && resultado.catch) resultado.catch(() => {});
        }
    }
    if (player) player.pauseVideo();
}

/** Se o modo nativo do navegador realmente engatou, encerra tudo (CSS incluso) quando ele terminar. */
function monitorarSaidaTelaCheiaNativa(el, player) {
    const aoMudar = () => {
        const ativo = document.fullscreenElement || document.webkitFullscreenElement;
        if (!ativo) {
            sairDoModoTelaCheia(el, player);
            document.removeEventListener("fullscreenchange", aoMudar);
            document.removeEventListener("webkitfullscreenchange", aoMudar);
        }
    };
    document.addEventListener("fullscreenchange", aoMudar);
    document.addEventListener("webkitfullscreenchange", aoMudar);
}

/**
 * Cria, dentro de um elemento, um player do YouTube "blindado": os controles
 * nativos ficam desligados e um escudo transparente por cima bloqueia
 * qualquer clique que levaria ao canal ou ao YouTube — só toca e pausa.
 * Retorna uma Promise que resolve com a instância do player.
 */
function criarPlayerBlindado(containerEl, videoId, { autoplay = true } = {}) {
    const playerId = `yt-player-${++ytPlayerContador}`;
    containerEl.innerHTML = `
        <div class="yt-embed-wrap">
            <div id="${playerId}"></div>
            <div class="yt-click-shield"></div>
        </div>`;

    return carregarYoutubeApi().then(YT => new Promise(resolve => {
        const player = new YT.Player(playerId, {
            videoId,
            playerVars: {
                autoplay: autoplay ? 1 : 0,
                // Começa mudo: é a única forma de garantir que o autoplay realmente
                // funcione em qualquer navegador (Chrome, Safari/iOS etc. bloqueiam
                // autoplay com som). Sem isso, o vídeo fica parado — e o ícone de
                // pausa do próprio YouTube continua visível, preso na tela.
                mute: autoplay ? 1 : 0,
                controls: 0,
                disablekb: 1,
                modestbranding: 1,
                rel: 0,
                iv_load_policy: 3,
                playsinline: 1
            },
            events: {
                onReady: e => {
                    if (autoplay) {
                        e.target.mute();
                        e.target.playVideo();
                    }
                    resolve(player);
                }
            }
        });

        let tocando = !!autoplay;
        let silenciado = !!autoplay;

        const embedWrap = containerEl.querySelector(".yt-embed-wrap");
        const avisoSom = document.createElement("span");
        avisoSom.className = "aviso-som";
        avisoSom.textContent = "🔇 Toque para ativar o som";
        avisoSom.style.display = silenciado ? "flex" : "none";
        embedWrap.appendChild(avisoSom);

        const shield = containerEl.querySelector(".yt-click-shield");
        shield.addEventListener("click", () => {
            // Primeiro toque, com o vídeo mudo: só ativa o som (o vídeo já está tocando)
            if (silenciado) {
                player.unMute();
                player.setVolume(100);
                silenciado = false;
                avisoSom.style.display = "none";
                if (!tocando) {
                    player.playVideo();
                    tocando = true;
                }
                return;
            }

            if (tocando) {
                player.pauseVideo();
            } else {
                pedirTelaCheiaNativa(containerEl);
                ativarModoTelaCheiaCss(containerEl);
                anexarBotaoFechar(containerEl, player);
                player.playVideo();
            }
            tocando = !tocando;
        });
    }));
}

/** Troca a thumbnail de um card de vídeo pelo player blindado, tocando ali mesmo em tela cheia. */
function reproduzirVideoNoCard(cardImageEl) {
    const videoId = cardImageEl.dataset.youtube;
    if (!videoId || cardImageEl.classList.contains("playing")) return;
    cardImageEl.classList.add("playing");

    // Tenta o modo nativo do navegador já dentro do clique (exige o gesto do usuário)
    pedirTelaCheiaNativa(cardImageEl);
    // Reforço via CSS puro: cobre a tela inteira mesmo onde o modo nativo falha (iOS Safari)
    ativarModoTelaCheiaCss(cardImageEl);

    criarPlayerBlindado(cardImageEl, videoId, { autoplay: true }).then(player => {
        anexarBotaoFechar(cardImageEl, player);
        monitorarSaidaTelaCheiaNativa(cardImageEl, player);
    });
}

/** Mostra/esconde os cards do grid conforme a tag, plataforma ou ano selecionado. */
function filtrarTag(valorSelecionado, gridEl, filtersEl) {
    gridEl.querySelectorAll(".media-card").forEach(card => {
        let visivel;
        if (valorSelecionado === "todos") {
            visivel = true;
        } else if (valorSelecionado.startsWith("plat:")) {
            const plataforma = valorSelecionado.slice(5);
            visivel = card.getAttribute("data-platform") === plataforma;
        } else if (valorSelecionado.startsWith("ano:")) {
            const ano = valorSelecionado.slice(4);
            visivel = card.getAttribute("data-year") === ano;
        } else {
            const tagsDoCard = card.getAttribute("data-tags") || "";
            visivel = tagsDoCard.includes(valorSelecionado);
        }
        card.style.display = visivel ? "block" : "none";
    });

    if (filtersEl) {
        filtersEl.querySelectorAll(".tag-btn").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.tag === valorSelecionado);
        });
    }
}

/**
 * Monta uma página de categoria completa:
 * - busca o JSON
 * - desenha os botões de filtro (com base nas tags realmente usadas)
 * - desenha os cards, do mais recente para o mais antigo
 */
async function initCategoryPage(jsonPath, gridSelector, filtersSelector, categorySlug = null) {
    const gridEl = document.querySelector(gridSelector);
    const filtersEl = document.querySelector(filtersSelector);
    gridEl.innerHTML = '<p class="loading-state">Carregando...</p>';

    try {
        const items = await loadItems(jsonPath);

        if (items.length === 0) {
            gridEl.innerHTML = '<p class="empty-state">Nenhum item cadastrado ainda.</p>';
            return;
        }

        // Botões de filtro dinâmicos, a partir das tags, plataformas e anos presentes nos itens
        const tagsUnicas = [...new Set(items.flatMap(i => i.tags))];
        const plataformasUnicas = [...new Set(items.filter(i => i.platform).map(i => i.platform))];

        let filtrosHTML =
            '<button class="tag-btn active" data-tag="todos">#Todos</button>' +
            tagsUnicas
                .map(t => `<button class="tag-btn" data-tag="${t}">${t}</button>`)
                .join("");

        if (plataformasUnicas.length > 0) {
            filtrosHTML += plataformasUnicas
                .map(p => `<button class="tag-btn platform-btn" data-tag="plat:${p}">🎮 ${p}</button>`)
                .join("");
        }

        // Anos presentes nos itens (do mais recente para o mais antigo)
        const anosUnicos = [...new Set(items.map(anoDoItem).filter(Boolean))].sort((a, b) => b - a);
        if (anosUnicos.length > 0) {
            filtrosHTML += anosUnicos
                .map(a => `<button class="tag-btn year-btn" data-tag="ano:${a}">📅 ${a}</button>`)
                .join("");
        }

        filtersEl.innerHTML = filtrosHTML;

        filtersEl.addEventListener("click", e => {
            if (e.target.matches(".tag-btn")) {
                filtrarTag(e.target.dataset.tag, gridEl, filtersEl);
            }
        });

        // Item favorito (filmes e livros): marque "favorito": true no JSON para fixá-lo como primeiro card.
        if (categorySlug === "filmes" || categorySlug === "livros") {
            items.sort((a, b) => (b.favorito === true ? 1 : 0) - (a.favorito === true ? 1 : 0));
        }

        // Renderiza os cards
        gridEl.innerHTML = items.map(item => cardHTML(item, { category: categorySlug, respeitarTamanho: true })).join("");

        // Clicar numa tag dentro de um card também filtra (e não deve navegar, se o card for um link)
        gridEl.addEventListener("click", e => {
            if (e.target.matches(".tag")) {
                e.preventDefault();
                e.stopPropagation();
                filtrarTag(e.target.dataset.tag, gridEl, filtersEl);
                return;
            }

            // Clicar num card de vídeo toca o player ali mesmo, sem sair da página
            const cardImage = e.target.closest(".card-image[data-youtube]");
            if (cardImage) {
                e.preventDefault();
                reproduzirVideoNoCard(cardImage);
            }
        });
    } catch (err) {
        console.error(err);
        gridEl.innerHTML = '<p class="empty-state">Erro ao carregar os itens. Verifique o arquivo JSON.</p>';
    }
}

/**
 * Monta a home: para cada categoria, busca o JSON e mostra
 * apenas o item mais recente (items[0], já que loadItems ordena por data).
 */
async function initHomePage(categorias, containerSelector) {
    const container = document.querySelector(containerSelector);
    container.innerHTML = '<p class="loading-state">Carregando...</p>';
    const linhas = [];
    let favorito = null;
    const esc = t => String(t == null ? "" : t);
    const nota = r => (r !== undefined && r !== null && r !== "") ? `<span class="home-score">${esc(r).replace(".", ",")}</span>` : "";

    for (const cat of categorias) {
        try {
            const items = await loadItems(`assets/data/${cat.file}`);
            if (items.length === 0) continue;
            const recente = items[0];
            // Livro favorito: marque "favorito": true no livros.json. Sem marcação, usa o mais recente.
            if (cat.file === "livros.json") favorito = { item: items.find(i => i.favorito === true) || recente, cat };
            const ano = anoDoItem(recente);
            const tipo = cat.badge.charAt(0).toUpperCase() + cat.badge.slice(1) + (recente.platform ? ` no ${recente.platform}` : "") + (ano ? `, ${ano}` : "");
            const href = recente.link || (recente.id ? `detalhe.html?cat=${cat.file.replace(".json", "")}&id=${recente.id}` : cat.link);
            linhas.push(`
                <li class="home-entry">
                    <a class="home-entry-cover" href="${href}"><img src="${recente.img || ""}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"></a>
                    <div class="home-entry-text">
                        <p class="home-kind">${tipo}</p>
                        <h3><a href="${href}">${recente.title}</a></h3>
                        <p class="home-line">${recente.sinopse || ""}</p>
                    </div>
                    ${nota(recente.rating)}
                </li>`);
        } catch (err) {
            console.error(`Erro ao carregar ${cat.file}:`, err);
        }
    }

    if (!linhas.length) {
        container.innerHTML = '<p class="empty-state">Nenhum item cadastrado ainda.</p>';
        return;
    }
    const fav = favorito ? favorito.item : null;
    const favHref = fav ? (fav.link || (fav.id ? `detalhe.html?cat=livros&id=${fav.id}` : "livros.html")) : "";
    const destaque = fav ? `
        <section class="home-feature">
            <p class="home-label">Livro favorito</p>
            <a href="${favHref}"><img class="home-feature-img" src="${fav.img || ""}" alt="Capa de ${fav.title}" referrerpolicy="no-referrer"></a>
            <h2><a href="${favHref}">${fav.title}</a></h2>
            ${fav.rating !== undefined && fav.rating !== null ? `<p class="home-score home-score-big">Nota ${esc(fav.rating).replace(".", ",")}</p>` : ""}
        </section>` : "";
    container.innerHTML = `
        <div class="home-main">
            ${destaque}
            <section class="home-list">
                <p class="home-label">Últimos</p>
                <ul>${linhas.join("")}</ul>
            </section>
        </div>`;
}

/**
 * Metadados de cada categoria, usados pela página de detalhe genérica
 * (detalhe.html) para saber qual JSON buscar e para onde voltar.
 */
const CATEGORY_META = {
    filmes: { label: "Filmes", file: "filmes.json", page: "filmes.html" },
    series: { label: "Séries", file: "series.json", page: "series.html" },
    livros: { label: "Livros", file: "livros.json", page: "livros.html" },
    musicas: { label: "Músicas", file: "musicas.json", page: "musicas.html" },
    jogos: { label: "Jogos", file: "jogos.json", page: "jogos.html" },
    fotos: { label: "Fotos", file: "fotos.json", page: "fotos.html" },
};

/** Formata a data (AAAA-MM-DD ou DD/MM/AAAA) como "18/07/2026". */
function formatarData(dateStr) {
    return parseData(dateStr).toLocaleDateString("pt-BR");
}

/**
 * Monta a página de detalhe genérica (detalhe.html?cat=filmes&id=a-origem):
 * busca o item certo no JSON da categoria e mostra tudo, sem cortar a sinopse.
 */
async function initDetailPage(containerSelector) {
    const container = document.querySelector(containerSelector);
    const params = new URLSearchParams(window.location.search);
    const cat = params.get("cat");
    const id = params.get("id");
    const meta = CATEGORY_META[cat];

    if (!meta || !id) {
        container.innerHTML = '<p class="empty-state">Item não encontrado.</p>';
        return;
    }

    // Destaca o item de menu correspondente à categoria
    document.querySelectorAll("header nav a").forEach(a => {
        if (a.getAttribute("href") === meta.page) a.classList.add("active");
    });

    try {
        const items = await loadItems(`assets/data/${meta.file}`);
        const item = items.find(i => i.id === id);

        if (!item) {
            container.innerHTML = '<p class="empty-state">Item não encontrado.</p>';
            return;
        }

        document.title = `${item.title} - Renan Magalhães`;

        const metaParts = [];
        if (item.rating !== undefined && item.rating !== null) metaParts.push(`⭐ ${item.rating}`);
        if (item.platform) metaParts.push(`🎮 ${item.platform}`);
        metaParts.push(formatarData(item.date));

        const tagsHTML = item.tags.map(t => `<span class="tag">${t}</span>`).join("");
        const analiseHTML = item.analise
            ? `<h2>Minha análise</h2><p>${item.analise}</p>`
            : "";

        // Se o item tiver "youtube", mostra o player blindado no lugar da imagem de capa.
        const videoId = item.youtube ? extractYoutubeId(item.youtube) : null;
        const midiaHTML = videoId
            ? `<div class="video-embed-wrap" id="video-embed-detalhe"></div>`
            : `<img class="article-cover" src="${item.img}" alt="${item.title}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.classList.add('img-fallback');">`;

        container.innerHTML = `
            <article class="article">
                <a class="voltar" href="${meta.page}">&larr; Voltar para ${meta.label}</a>
                ${midiaHTML}
                <h1>${item.title}</h1>
                <p class="article-meta">${metaParts.join(" · ")}</p>
                <div class="card-tags article-tags">${tagsHTML}</div>
                <p>${item.sinopse}</p>
                ${analiseHTML}
            </article>`;

        if (videoId) {
            const elVideo = document.getElementById("video-embed-detalhe");
            criarPlayerBlindado(elVideo, videoId, { autoplay: true }).then(player => {
                ativarModoTelaCheiaCss(elVideo);
                anexarBotaoFechar(elVideo, player);
            });
        }
    } catch (err) {
        console.error(err);
        container.innerHTML = '<p class="empty-state">Erro ao carregar o item. Verifique o arquivo JSON.</p>';
    }
}

/**
 * Monta a página de Devaneio: blocos simples empilhados (não é um grid de
 * cards), sem imagem, sem clique — cada bloco só cresce/encolhe conforme
 * o tamanho do texto.
 */
async function initDevaneioPage(jsonPath, containerSelector) {
    const container = document.querySelector(containerSelector);
    container.innerHTML = '<p class="loading-state">Carregando...</p>';

    try {
        const itens = await loadItems(jsonPath);

        if (itens.length === 0) {
            container.innerHTML = '<p class="empty-state">Nenhum devaneio ainda.</p>';
            return;
        }

        const cards = itens.map(item => `
            <article class="devaneio-card">
                <p>${item.text}</p>
                <span>${formatarData(item.date)}</span>
            </article>`);

        container.innerHTML = `<div class="devaneio-grid">${cards.join("")}</div>`;
    } catch (err) {
        console.error(err);
        container.innerHTML = '<p class="empty-state">Erro ao carregar os devaneios. Verifique o arquivo JSON.</p>';
    }
}

/**
 * Adiciona ao final da home o devaneio marcado com "destaque": true no JSON.
 */
async function initHomeDevaneio(jsonPath, containerSelector, link) {
    const container = document.querySelector(containerSelector);

    try {
        const itens = await loadItems(jsonPath);
        const destaque = itens.find(item => item.destaque === true) || itens[0];
        if (!destaque) return;

        const bloco = document.createElement("div");
        bloco.className = "home-item home-quote";
        bloco.innerHTML = `
            <div class="devaneio-bloco">
                <p class="devaneio-texto">${destaque.text}</p>
                <p class="devaneio-data">${formatarData(destaque.date)}</p>
            </div>
            <a class="ver-todos" href="${link}">Ver todos &rarr;</a>`;
        container.appendChild(bloco);
    } catch (err) {
        console.error(err);
    }
}

async function initWorkoutPage() {
    const container = document.querySelector(".workout-page");
    let workoutUrl = container.querySelector("a").href;

    try {
        const workouts = await loadItems("assets/data/treinos.json");
        const current = workouts.find(workout => workout.current && workout.file);
        if (current) workoutUrl = current.file;
    } catch (error) {
        console.error("Não foi possível determinar o treino atual, usando o padrão.", error);
    }

    if (!container.isConnected) return;

    const frame = document.createElement("iframe");
    frame.title = "Ficha de treino";
    frame.addEventListener("load", () => {
        // O cabeçalho principal já está visível acima da ficha.
        const header = frame.contentDocument?.querySelector("body > header");
        if (header) header.hidden = true;
    });
    frame.src = workoutUrl;
    container.replaceChildren(frame);
}
