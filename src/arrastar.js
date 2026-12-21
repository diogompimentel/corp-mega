/* ARRASTAR NO CALENDÁRIO — com o rato, ou com o dedo depois de segurar.

   Feito com eventos de ponteiro e não com o arrastar do browser, que não
   existe no telemóvel. Os ouvintes vivem no documento: a página pode ser
   repintada a meio (mudar de mês enquanto se arrasta) sem perder a mão.

   «largar(tipo, id, dia)» só é chamado sobre um dia do calendário. */
const LIMIAR = 6, SEGURAR = 350, VIRAR = 650, BORDA = 80;

export function ligarArrasto({raiz, pode, largar, virarMes}){
  let a = null, naoClicar = false;

  function comecar(){
    a.vivo = true;
    clearTimeout(a.espera);
    a.fantasma = document.createElement("div");
    a.fantasma.className = "cal-na-mao";
    a.fantasma.textContent = a.nome;
    document.body.appendChild(a.fantasma);
    document.body.classList.add("a-arrastar");
    /* perto do cimo ou do fundo do ecrã, a página acompanha */
    a.rolar = setInterval(() => {
      const n = a.y < BORDA ? -10 : a.y > window.innerHeight - BORDA ? 10 : 0;
      if(n){ window.scrollBy(0, n); mover(a.x, a.y); }
    }, 16);
    mover(a.x, a.y);
  }
  function mover(x, y){
    a.x = x; a.y = y;
    a.fantasma.style.transform = "translate(" + (x + 12) + "px," + (y + 12) + "px)";
    const em = document.elementFromPoint(x, y);
    const dia = em && em.closest ? em.closest("[data-dia]") : null;
    if(dia !== a.dia){
      if(a.dia) a.dia.classList.remove("cal-alvo");
      if(dia) dia.classList.add("cal-alvo");
      a.dia = dia;
    }
    /* parado em cima de ‹ ou ›, o mês vira */
    const seta = em && em.closest ? em.closest('[data-acao="cal-mes"]') : null;
    const n = seta ? Number(seta.getAttribute("data-item")) : 0;
    if(n !== a.seta){
      clearInterval(a.virar);
      a.seta = n;
      if(n) a.virar = setInterval(() => { virarMes(n); }, VIRAR);
    }
  }
  function acabar(){
    if(!a) return;
    clearTimeout(a.espera); clearInterval(a.virar); clearInterval(a.rolar);
    if(a.dia) a.dia.classList.remove("cal-alvo");
    if(a.fantasma) a.fantasma.remove();
    document.body.classList.remove("a-arrastar");
    a = null;
  }

  document.addEventListener("pointerdown", ev => {
    if(a || ev.button || !ev.isPrimary) return;
    naoClicar = false;
    const el = ev.target.closest ? ev.target.closest("[data-arrasta]") : null;
    if(!el || !raiz().contains(el) || !pode()) return;
    a = {tipo:el.getAttribute("data-arrasta"), id:el.getAttribute("data-item"), nome:el.getAttribute("data-nome"),
         x0:ev.clientX, y0:ev.clientY, x:ev.clientX, y:ev.clientY, dedo:ev.pointerType === "touch",
         ponteiro:ev.pointerId, vivo:false, dia:null, seta:0};
    /* o toque fica preso ao elemento onde começou: solta-se, para o
       movimento continuar a chegar se a página for repintada */
    if(a.dedo){
      if(el.hasPointerCapture && el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
      a.espera = setTimeout(() => { if(a) comecar(); }, SEGURAR);
    }
  });
  document.addEventListener("pointermove", ev => {
    if(!a || ev.pointerId !== a.ponteiro) return;
    if(!a.vivo){
      const longe = Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0) > LIMIAR;
      if(!longe) return;
      if(a.dedo) return acabar();          /* mexeu antes de segurar: é deslizar */
      comecar();
    }
    mover(ev.clientX, ev.clientY);
  });
  document.addEventListener("pointerup", ev => {
    if(!a || ev.pointerId !== a.ponteiro) return;
    const {vivo, tipo, id} = a, dia = a.dia && a.dia.getAttribute("data-dia");
    acabar();
    if(!vivo) return;
    /* o clique que o browser manda a seguir a largar não é um clique */
    naoClicar = true; setTimeout(() => { naoClicar = false; }, 0);
    if(dia) largar(tipo, id, dia);
  });
  document.addEventListener("pointercancel", acabar);
  document.addEventListener("keydown", ev => { if(ev.key === "Escape") acabar(); });
  document.addEventListener("click", ev => {
    if(naoClicar){ naoClicar = false; ev.preventDefault(); ev.stopPropagation(); }
  }, true);
  /* com o post na mão, o dedo não desliza a página */
  document.addEventListener("touchmove", ev => { if(a && a.vivo) ev.preventDefault(); }, {passive:false});
  document.addEventListener("contextmenu", ev => { if(a) ev.preventDefault(); });
}
