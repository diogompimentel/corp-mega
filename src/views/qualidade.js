/* POR RESOLVER — a fila de qualidade inteira.

   O Hoje mostra o que bloqueia, porque é o que decide o dia. O resto da fila
   — uma morada incompleta, uma fase por saber, horas ambíguas — não bloqueia
   nada e também não desaparece: é trabalho de arrumação que alguém tem de
   fazer, e sem um sítio onde se veja não se faz.

   O que aparece aqui é o que o Sync Agent publicou. Uma exceção resolvida, ou
   explicada por escrito, não volta a pedir o mesmo trabalho — isso decide-se
   na leitura, antes de chegar a este ecrã.

   Resolver é no computador: estes avisos são sobre dados que vivem em
   ficheiros. Daqui abre-se o projeto, que é onde se percebe o que falta. */
import {esc, vazio} from "../formato.js";

function nomeDoProjeto(q, projetos){
  const p = (projetos || []).filter(x => x.id === q.projectId)[0];
  if(p) return p.name || p.folderRef || null;
  /* Sem identidade canónica — que é uma das coisas que esta fila acusa — a
     pasta é o que há, e é melhor do que uma linha que não diz de quem fala. */
  return q.projectRef || null;
}

function linha(q, projetos){
  const projeto = nomeDoProjeto(q, projetos);
  const corpo = '<span class="titulo">' + esc(q.rotulo || "Resolver") + '</span>'
    + '<span class="meta">'
    + [projeto, q.message].filter(Boolean).map(esc).join(" · ") + '</span>'
    + (q.blocking ? '<span class="etiq etiq-bloqueio">bloqueia</span>' : '');
  return q.projectId
    ? '<li><button type="button" class="linha" data-acao="abrir-projeto"'
      + ' data-projeto="' + esc(q.projectId) + '">' + corpo + '</button></li>'
    : '<li class="linha">' + corpo + '</li>';
}

export function render(modelo){
  modelo = modelo || {};
  const fila = modelo.qualidade || [];
  if(!fila.length)
    return '<h1>Por resolver</h1>'
      + vazio("Nada por resolver.", "Os dados da carteira estão todos afirmáveis.");

  const bloqueiam = fila.filter(q => q.blocking);
  const resto = fila.filter(q => !q.blocking);

  return '<h1>Por resolver</h1>'
    + '<p class="sub">' + fila.length + ' por resolver'
    + (bloqueiam.length ? ', ' + bloqueiam.length + ' a bloquear' : '') + '</p>'
    + (bloqueiam.length
        ? '<h2>Bloqueiam</h2><ul class="lista">'
          + bloqueiam.map(q => linha(q, modelo.projetos)).join("") + '</ul>'
        : '')
    + (resto.length
        ? '<h2>Arrumação</h2><ul class="lista">'
          + resto.map(q => linha(q, modelo.projetos)).join("") + '</ul>'
        : '');
}
