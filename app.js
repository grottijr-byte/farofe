(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;

  /* ── Rolagem suave com inércia (só desktop) ───────────────────────────── */
  let lenis = null;
  if (!reduzir && !celular && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.95 });
    const rodar = (t) => { lenis.raf(t); requestAnimationFrame(rodar); };
    requestAnimationFrame(rodar);
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (ev) => {
      const alvo = document.querySelector(a.getAttribute("href"));
      if (!alvo) return;
      ev.preventDefault();
      lenis.scrollTo(alvo, { offset: a.getAttribute("href") === "#inicio" ? 0 : -10, duration: 1.6 });
    }));
  }

  /* ── Rolagem que toca o vídeo ─────────────────────────────────────────── */
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const momentos = [...cine.querySelectorAll(".momento")];
    let alvo = 0, atual = 0, desenhado = -1;

    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };

    carregar(0);
    if (!reduzir) {
      const fila = [];
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!fila.includes(i)) fila.push(i);
      let k = 0;
      const lote = () => { for (let n = 0; n < 6 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) setTimeout(lote, 40); };
      lote();
    }

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhado = -1;
      desenhar(Math.round(atual), true);
    };

    // Filme centralizado ocupando a tela toda (sem a faixa escura que havia à esquerda).
    // Para voltar a deslocar o filme para a direita, use um valor como 0.1.
    const DESLOCAR = 0;
    const FUNDO = "#2b1c13";
    // Celular em pé (mesma regra do CSS): faixa com 60% da altura, centro a 42% da tela
    const retrato = matchMedia("(max-width: 860px) and (orientation: portrait)");
    const FAIXA_ALTURA = 0.60, FAIXA_CENTRO = 0.42;
    retrato.addEventListener("change", () => { desenhado = -1; desenhar(Math.round(atual), true); });
    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      // Celular em pé: em vez de ampliar até cobrir a tela (sobrava só 1/4 da cena),
      // a cena ocupa 60% da altura, mostra o dobro da imagem e se dissolve no fundo em cima e embaixo.
      if (retrato.matches) {
        const h = ch * FAIXA_ALTURA, w = h * img.naturalWidth / img.naturalHeight;
        const y = ch * FAIXA_CENTRO - h / 2;
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(img, (cw - w) / 2, y, w, h);
        ctx.globalCompositeOperation = "destination-out";
        const sumir = (de, ate) => {
          const g = ctx.createLinearGradient(0, de, 0, ate);
          g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g; ctx.fillRect(0, Math.min(de, ate), cw, Math.abs(ate - de));
        };
        sumir(y, y + h * 0.16);
        sumir(y + h, y + h * 0.80);
        ctx.globalCompositeOperation = "source-over";
        desenhado = j;
        return;
      }
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      const x = (cw - w) / 2 + cw * DESLOCAR;
      if (DESLOCAR) { ctx.fillStyle = FUNDO; ctx.fillRect(0, 0, cw, ch); }
      ctx.drawImage(img, x, (ch - h) / 2, w, h);
      if (DESLOCAR) {
        const borda = Math.max(0, x);
        const g = ctx.createLinearGradient(borda - 2, 0, borda + cw * 0.14, 0);
        g.addColorStop(0, FUNDO);
        g.addColorStop(0.35, "rgba(43, 28, 19, .7)");
        g.addColorStop(1, "rgba(43, 28, 19, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, borda + cw * 0.14, ch);
      }
      desenhado = j;
    }

    const progresso = () => {
      const r = cine.getBoundingClientRect();
      const curso = cine.offsetHeight - innerHeight;
      return Math.min(1, Math.max(0, -r.top / (curso || 1)));
    };

    const atualizarMomentos = (p) => {
      for (const m of momentos) {
        const de = parseFloat(m.dataset.de || 0), ate = parseFloat(m.dataset.ate || 1);
        m.classList.toggle("ativo", p >= de && (p < ate || (ate >= 1 && p >= 1)));
      }
      cine.classList.toggle("andou", p > 0.02);
    };

    const quadro = () => {
      alvo = progresso() * (total - 1);
      atual += (alvo - atual) * 0.18;
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      atualizarMomentos(atual / (total - 1));
      requestAnimationFrame(quadro);
    };

    addEventListener("resize", ajustar);
    ajustar();
    if (reduzir) atualizarMomentos(0);
    else requestAnimationFrame(quadro);
  }

  /* ── Títulos: quebra em palavras para subirem uma a uma ───────────────── */
  document.querySelectorAll(".titulo-anima").forEach((h) => {
    let i = 0;
    const embrulhar = (no) => {
      [...no.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((parte) => {
            if (!parte) return;
            if (/^\s+$/.test(parte)) { frag.append(" "); return; }
            const pa = document.createElement("span");
            pa.className = "pa";
            const dentro = document.createElement("span");
            dentro.textContent = parte;
            dentro.style.setProperty("--i", i++);
            pa.append(dentro);
            frag.append(pa);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) embrulhar(n);
      });
    };
    embrulhar(h);
  });

  /* ── Loop sem engasgo (vídeos com data-duplo): dois vídeos iguais se revezam.
     Quando um termina, o outro (já parado no 1º quadro) assume na hora; o navegador
     nunca precisa "voltar ao início", que é onde o loop comum dá uma travadinha.
     O fim e o começo do vídeo são escuros (mocha), então a troca não aparece. ── */
  document.querySelectorAll(".filme video[data-duplo]").forEach((a) => {
    const b = a.cloneNode(false);
    b.removeAttribute("poster");
    b.muted = true; // o clone nem sempre herda o "mudo", e sem ele o navegador não deixa tocar sozinho
    a.loop = b.loop = false;
    a.classList.add("ativo");
    a.after(b);
    const trocar = (de, para) => {
      para.classList.add("ativo"); de.classList.remove("ativo");
      if (!reduzir) para.play().catch(() => {});
      de.pause(); de.currentTime = 0; // fica pronto, parado no começo, por baixo
    };
    a.addEventListener("ended", () => trocar(a, b));
    b.addEventListener("ended", () => trocar(b, a));
  });

  /* ── Filmes das seções: carregam e tocam só quando aparecem ───────────── */
  const filmes = [...document.querySelectorAll(".filme")];
  const ioFilme = new IntersectionObserver((es) => es.forEach((e) => {
    const vs = [...e.target.querySelectorAll("video")];
    const v = vs.find((x) => x.classList.contains("ativo")) || vs[0];
    if (e.isIntersecting) {
      e.target.classList.add("visto");
      vs.forEach((x) => { if (!x.src && x.dataset.src) { x.preload = "auto"; x.src = x.dataset.src; x.load(); } });
      if (v && !reduzir) v.play().catch(() => {});
    } else vs.forEach((x) => x.pause());
  }), { rootMargin: "15% 0px" });
  filmes.forEach((f) => ioFilme.observe(f));

  /* ── Parallax leve nos filmes + barra de progresso ────────────────────── */
  const barra = document.querySelector(".progresso");
  const mover = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (barra) barra.style.setProperty("--p", (scrollY / (max || 1)).toFixed(4));
    if (reduzir) return;
    for (const f of filmes) {
      const r = f.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      f.style.transform = `translate3d(0, ${(c * -70).toFixed(1)}px, 0)`;
    }
  };
  addEventListener("scroll", () => requestAnimationFrame(mover), { passive: true });
  mover();

  /* ── Topo, revelar e ano ──────────────────────────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  let formNaTela = false;
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  const formEl = document.querySelector(".form");
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── WhatsApp: todos os botões com data-whats ─────────────────────────── */
  if (S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const url = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    document.querySelectorAll("[data-whats]").forEach((a) => (a.href = url));
    // Botões "Seja um revendedor": mesmo WhatsApp, com a mensagem de revenda
    const urlRevenda = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagemRevenda || S.whatsapp.mensagem || "")}`;
    document.querySelectorAll("[data-revenda]").forEach((a) => (a.href = urlRevenda));
  }

  /* ── Formulário → e-mail ──────────────────────────────────────────────── */
  const form = document.querySelector(".form");
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return;
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados.", "falha");

      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      const assunto = S.contato.assunto || `Novo contato pelo site ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Recebemos sua mensagem. Em breve a Farofê fala com você.", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar("Não foi possível enviar agora. Chame a gente no WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
