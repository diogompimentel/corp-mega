/* PROJETOS — a carteira, em cartões.

   As colunas do desktop não cabem aqui, e encolhê-las daria uma tabela
   ilegível. O que fica é o que se precisa de saber de pé: em que fase está,
   quem tem a bola e quanto falta faturar. */
import {esc, euros, fase, vazio, avisoVelho, numerar, celulaDoNumero, emColunas} from "../formato.js";

function financeiroCurto(f){
  if(!f) return "";
  /* Como na lista do Atelier: só o número que pede alguma coisa. */
  return (typeof f.toInvoice === "number" && f.toInvoice > 0)
    ? (euros(f.toInvoice) + " por faturar") : "";
}

function achatar(s){
  return String(s == null ? "" : s).toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function render(modelo){
  modelo = modelo || {};
  /* A lista chega ordenada: quem a ordena é o «app.js», que é quem tem o
     Core à mão. Uma vista que fosse buscar o «window» deixava de ser uma
     função pura e de se poder provar sem browser. */
  const todos = modelo.projetos || [];
  const q = String(modelo.filtro || "").trim();
  /* Quarenta e seis linhas quase iguais — «fase por saber · Ação CO.RP» —
     não se percorrem com o polegar. Filtrar é o que torna a lista usável. */
  const alvo = achatar(q);
  const projetos = alvo
    ? todos.filter(p => [p.name, p.folderRef, p.code, p.location, p.operationalState]
        .some(v => achatar(v).indexOf(alvo) >= 0))
    : todos;

  const fechado = p => p.operationalState === "Concluído";
  const ativos = projetos.filter(p => !fechado(p)), fechados = projetos.filter(fechado);

  if(!todos.length)
    return '<h1>Projetos</h1>'
      + vazio("Ainda não há carteira.",
              "Sincronize no Login para trazer os projetos do Data Hub.");

  const campo = '<input type="search" data-campo="filtro" value="' + esc(q)
    + '" placeholder="filtrar por nome, código ou local" autocomplete="off"'
    + ' enterkeyhint="search" aria-label="Filtrar projetos">';

  return (modelo.stale ? avisoVelho(modelo.lastSync) : "")
    + '<h1>Projetos</h1>'
    + '<p class="sub">' + (q ? projetos.length + " de " + todos.length
                             : todos.length + (todos.length === 1 ? " projeto" : " projetos")) + '</p>'
    + campo
    + (q && !projetos.length
        ? vazio("Nada casa com «" + q + "».",
                "Talvez esteja escrito de outra maneira.")
        : "")
    /* Os ativos primeiro, os concluídos por baixo, num grupo à parte
       (Diogo, 2026-12-23), cada um pela ordem em que chegou. */
    + (ativos.length ? '<ul class="lista">' + ativos.map(linha).join("") + '</ul>' : '')
    + (fechados.length ? (ativos.length ? '<h2 class="grupo-lista">Concluídos · ' + fechados.length + '</h2>' : '') + '<ul class="lista">'
        + fechados.map(linha).join("") + '</ul>' : '');

  function linha(p){
        const conflito = (p.health || []).indexOf("fees-review") >= 0;
        /* O prazo da câmara passado é a única coisa que ganha ao dinheiro
           nesta lista: é irreversível e tem um dia certo. Vinha no modelo e
           só aparecia se alguém abrisse o projeto. */
        const mun = p.municipal || null;
        const passado = mun && mun.expirado;
        return '<li><button type="button" class="linha com-num" data-acao="abrir-projeto"'
          + ' data-projeto="' + esc(p.id) + '">'
          + celulaDoNumero(numerar(p.folderRef).n)
          + '<span class="titulo">' + esc(numerar(p.name || p.folderRef).nome || "sem nome") + '</span>'
          /* No PC a fase e o estado são colunas; no telemóvel, uma frase. */
          + emColunas([fase(p.phase, p.phaseLabel),
            /* «Concluído 5/5 · Concluído» dizia o mesmo duas vezes */
            [p.phaseLabel === p.operationalState ? null : p.operationalState,
             mun && mun.limite && !passado ? "câmara até " + mun.limite : null].filter(Boolean).join(" · ")].map(esc), esc(p.phaseStep || ""))
          + (passado ? '<span class="etiq etiq-vencido">prazo da câmara passado</span>' : '')
          + (modelo.semFinanceiro ? ''
              : (conflito
                  ? '<span class="etiq etiq-bloqueio">honorários a rever</span>'
                  : (financeiroCurto(p.finance) ? '<span class="meta val">' + esc(financeiroCurto(p.finance)) + '</span>' : '')))
          + '</button></li>';
  }
}
