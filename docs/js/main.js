/* ============================================================
   Maquete do Strasser — scripts do site
   - Galeria única (acervo do projeto + Facebook) via galeria.json
   - Lightbox com teclado (← → ESC) e swipe
   - Nav com fundo ao rolar + revelação no scroll
   - Hero leve: fotos 2/3 diferidas e ciclo pausado fora da tela
   ============================================================ */

(() => {
  "use strict";

  const PREFIXO = "img/galeria/";
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbVideo = document.getElementById("lb-video");
  const lbLegenda = document.getElementById("lb-legenda");
  const lbContador = document.getElementById("lb-contador");

  let fotos = [];
  let listaAtiva = [];
  let atual = 0;

  /* ---------- Galeria ---------- */
  function carregarGaleria() {
    const grade = document.getElementById("grade-galeria");
    try {
      fotos = window.DADOS_GALERIA || [];
      if (!fotos.length) throw new Error("dados da galeria ausentes (js/dados-galeria.js)");
      const frag = document.createDocumentFragment();

      fotos.forEach((foto, i) => {
        const botao = document.createElement("button");
        botao.className = foto.youtube ? "foto foto--video revelar" : "foto revelar";
        botao.type = "button";
        botao.setAttribute("aria-label", foto.caption);
        botao.title = foto.caption;

        const img = document.createElement("img");
        img.src = `${PREFIXO}thumb-${foto.id}.jpg`;
        img.alt = foto.caption;
        img.loading = "lazy";

        botao.appendChild(img);
        if (foto.youtube) {
          const play = document.createElement("span");
          play.className = "foto__play";
          play.setAttribute("aria-hidden", "true");
          botao.appendChild(play);
        }
        botao.addEventListener("click", () => abrirLightbox(i));
        frag.appendChild(botao);
      });

      grade.appendChild(frag);
      observarRevelacao(grade.querySelectorAll(".revelar"));
    } catch (erro) {
      console.error("Não foi possível carregar a galeria:", erro);
      grade.innerHTML =
        '<p class="aviso">Não foi possível carregar as fotos agora.</p>';
    }
  }
  /* ---------- Lightbox ---------- */
  function abrirLightbox(i, lista) {
    listaAtiva = lista && lista.length ? lista : fotos;
    atual = (i + listaAtiva.length) % listaAtiva.length;
    const foto = listaAtiva[atual];
    if (foto.youtube) {
      lbImg.hidden = true;
      lbImg.src = "";
      lbImg.alt = "";
      lbVideo.hidden = false;
      lbVideo.src = `https://www.youtube.com/embed/${foto.youtube}?rel=0`;
      lbVideo.title = foto.caption;
    } else {
      lbVideo.hidden = true;
      lbVideo.src = "";
      lbVideo.title = "Vídeo";
      lbImg.hidden = false;
      lbImg.src = `${PREFIXO}${foto.id}.jpg`;
      lbImg.alt = foto.caption;
    }
    lbLegenda.textContent = foto.caption;
    lbContador.textContent = `${atual + 1} / ${listaAtiva.length}`;
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function fecharLightbox() {
    lb.hidden = true;
    lbImg.src = "";
    lbVideo.src = "";
    document.body.style.overflow = "";
  }

  function navegar(passo) {
    if (!lb.hidden && listaAtiva.length) abrirLightbox(atual + passo, listaAtiva);
  }

  document.getElementById("lb-fechar").addEventListener("click", fecharLightbox);
  document.getElementById("lb-ant").addEventListener("click", () => navegar(-1));
  document.getElementById("lb-prox").addEventListener("click", () => navegar(1));

  lb.addEventListener("click", (e) => {
    if (e.target === lb) fecharLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") fecharLightbox();
    if (e.key === "ArrowLeft") navegar(-1);
    if (e.key === "ArrowRight") navegar(1);
  });

  /* Deslizar para navegar no celular */
  let toqueX = null;
  lb.addEventListener(
    "touchstart",
    (e) => { toqueX = e.changedTouches[0].clientX; },
    { passive: true }
  );
  lb.addEventListener(
    "touchend",
    (e) => {
      if (toqueX === null) return;
      const dx = e.changedTouches[0].clientX - toqueX;
      if (Math.abs(dx) > 48) navegar(dx < 0 ? 1 : -1);
      toqueX = null;
    },
    { passive: true }
  );

  /* ---------- Fotos das seções "A Construção" e "Sistemas" no lightbox ---------- */
  const imgsObra = document.querySelectorAll("img[data-obra], img[data-sist]");
  const fotosObra = Array.from(imgsObra).map((img) => ({
    id: img.getAttribute("src").split("/").pop().replace(/\.jpe?g$/i, ""),
    caption: img.alt || "",
  }));
  imgsObra.forEach((img, i) => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", `Ampliar: ${img.alt}`);
    img.addEventListener("click", () => abrirLightbox(i, fotosObra));
    img.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        abrirLightbox(i, fotosObra);
      }
    });
  });

  /* ---------- Nav com fundo ao rolar ---------- */
  const nav = document.getElementById("nav");
  const aoRolar = () => nav.classList.toggle("nav--fixa", window.scrollY > 40);
  window.addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  /* ---------- Revelação no scroll ---------- */
  /* threshold 0: etapas muito altas (dezenas de fotos em coluna única no
     celular) nunca alcançam 12% de interseção; qualquer entrada revela. */
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const entrada of entradas) {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("visivel");
          observador.unobserve(entrada.target);
        }
      }
    },
    { threshold: 0 }
  );

  function observarRevelacao(alvos) {
    alvos.forEach((alvo) => observador.observe(alvo));
  }

  observarRevelacao(document.querySelectorAll(".revelar"));
  carregarGaleria();
  otimizarHero();

  /* ---------- Hero: ciclo leve ---------- */
  function otimizarHero() {
    // As fotos 2 e 3 do slideshow só baixam quando a página já carregou:
    // elas ficam invisíveis nos primeiros 9s/18s do ciclo de qualquer forma.
    const fundos = document.querySelectorAll(".hero__slide[data-fundo]");
    const aplicarFundos = () =>
      fundos.forEach((el) => {
        el.style.backgroundImage = `url("${el.dataset.fundo}")`;
      });
    if (fundos.length) {
      if ("requestIdleCallback" in window) {
        requestIdleCallback(aplicarFundos, { timeout: 2500 });
      } else {
        setTimeout(aplicarFundos, 1200);
      }
    }

    // Pausa a animação enquanto o hero não está visível e retoma ao voltar.
    const hero = document.getElementById("topo");
    if (!hero || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(
      (entradas) => {
        hero.classList.toggle("hero--pausa", !entradas[0].isIntersecting);
      },
      { threshold: 0 }
    ).observe(hero);
  }
})();