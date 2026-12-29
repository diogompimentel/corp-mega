/* PROJETO — a ficha operacional.

   O primeiro ecrã responde a «em que ponto está isto e o que faço a
   seguir». O editor técnico do Licenciamento não vive aqui: no telemóvel
   dele só interessa o resumo — prazo, entidade, último ofício e próxima
   ação. */
import {esc, dinheiro, euros, fase, vazio} from "../formato.js";

function morada(p){
  /* Só a morada, e o país. O nome do projeto ia junto na procura — «Casa em
     Pêra de Cima» não é um lugar, e misturá-lo com a rua fazia o mapa
     aterrar onde calhava. Sem morada não há botão: um mapa que abre no
     sítio errado é pior do que um mapa que não abre. */
  if(!p.location) return null;
  return "https://maps.apple.com/maps?q="
    + encodeURIComponent(p.location + ", Portugal");
}


/* ---------- o prazo da câmara -------------------------------------------
   Vinha no modelo canónico desde que o Resumo do desktop o passou a mostrar
   — que prazo é, até quando, quantos dias faltam, o artigo que o fixa — e o
   telemóvel não o mostrava: tinha um cartão que lia «p.licensing», um campo
   que não existe em lado nenhum. O ecrã onde se decide se vale a pena ligar
   à câmara é este, e era o único que não dizia o prazo.

   Nada se recalcula aqui: o Core já decidiu o dia com os dias úteis e os
   feriados, e uma segunda conta no telemóvel discordaria da primeira. */
function cartaoDaCamara(m){
  if(!m) return "";
  const dias = (typeof m.faltam === "number") ? Math.abs(m.faltam) : null;
  const linha = m.expirado
    ? ("passou a " + (m.limite || "?")
       + (dias !== null ? (", há " + dias + " dia" + (dias === 1 ? "" : "s")) : "")
       + " — pode haver deferimento tácito")
    : ("até " + (m.limite || "?")
       + (dias !== null ? (", faltam " + dias + " dia" + (dias === 1 ? "" : "s")) : ""));
  return '<div class="cartao"><b>Câmara</b>'
    + '<p>' + esc(m.que || "prazo de decisão") + '</p>'
    + (m.expirado ? '<div class="velho">' + esc(linha) + '</div>'
                  : (m.limite ? '<p class="meta">' + esc(linha) + '</p>' : ''))
    + '<p class="meta">'
    + [m.artigo ? (/^(art|n\.º)/i.test(m.artigo) ? m.artigo : ("art. " + m.artigo)) : null,
       m.numero ? ("proc. " + m.numero) : null].filter(Boolean).map(esc).join(" · ")
    + '</p></div>';
}

/* ---------- de onde vem cada número -------------------------------------
   Um honorário lido de uma proposta de uma ronda, horas de uma folha que
   acaba em janeiro, faturação até ao fim do mês passado: o número é o mesmo
   e o que se pode decidir com ele não é. O desktop dizia-o; o telemóvel
   mostrava os quatro números como se fossem todos de hoje. */
function proveniencia(prov, campos){
  const linhas = campos
    .map(c => (prov && prov[c.campo]) ? (c.rotulo + ": " + prov[c.campo]) : null)
    .filter(Boolean);
  return linhas.length
    ? '<p class="meta">' + linhas.map(esc).join('<br>') + '</p>'
    : "";
}

function linhaDinheiro(rotulo, valor, semHonorarios){
  /* sem honorários, o que não foi faturado não está por saber: não há */
  return '<tr><td>' + esc(rotulo) + '</td><td>'
    + (typeof valor !== "number" && semHonorarios ? '<span class="meta">sem honorários</span>' : dinheiro(valor))
    + '</td></tr>';
}

/* Ao entrar no projeto, uma barra diz em que ponto está (Diogo,
   2026-12-23): um segmento por passo, cheios até ao atual, sem percentagem.
   Sai do passo da fase, não de horas nem de
   dinheiro. Sem passo conhecido não há barra: não se inventa. */
export function barraDoPasso(passo){
  const m = String(passo || "").match(/^(\d+)\/(\d+)$/);
  if(!m) return "";
  const n = +m[1], de = +m[2];
  if(!(de > 0) || n < 0 || n > de) return "";
  let seg = "";
  for(let k = 1; k <= de; k++) seg += '<span' + (k <= n ? ' class="cheio"' : '') + '></span>';
  return '<div class="passo" role="img" aria-label="Passo ' + n + ' de ' + de + '">'
    + '<div class="passo-barra">' + seg + '</div></div>';
}

export function render(modelo){
  modelo = modelo || {};
  const p = modelo.projeto;
  if(!p) return vazio("Projeto não encontrado.", "Volte à carteira e escolha outro.");

  const f = p.finance || {};
  const c = modelo.cliente || null;
  const tel = c && (c.phones || [])[0];
  const mail = c && (c.emails || [])[0];
  const mapa = morada(p);
  const conflito = (p.health || []).indexOf("fees-review") >= 0;
  /* Houve aqui um cronómetro de horas. Saiu: as horas que ele contava
     nunca chegavam ao Hours Tracker — o comando ficava «failed» no Data Hub
     — e um botão que promete o que não cumpre é pior do que a ausência
     dele. As horas continuam a contar-se onde sempre se contaram. */

  /* «A aguardar Câmara» sem «há 23 dias» não deixa decidir se é altura de
     insistir. O número vinha no modelo e só o Hoje o usava. */
  const espera = (typeof p.waitingDays === "number")
    ? (p.waitingDays === 0 ? "desde hoje"
       : ("há " + p.waitingDays + " dia" + (p.waitingDays === 1 ? "" : "s")))
    : null;

  /* Os valores que se podem mudar são eles próprios caixas de opções
     (Diogo, 2026-12-23): sem folha de editar, sem botão. Sem o Core, leem-se. */
  const c2 = modelo.controlos || null;
  const onde = [p.location, p.code].filter(Boolean).map(esc).join(" · ");

  return '<h1>' + esc(p.name || p.folderRef || "projeto") + '</h1>'
    + (c2 ? (onde ? '<p class="sub">' + onde + '</p>' : '')
          : '<p class="sub">' + esc(fase(p.phase, p.phaseLabel, p.phaseStep) || "fase por saber")
            + (p.operationalState && p.operationalState !== p.phaseLabel
                ? " · " + esc(p.operationalState) + (espera ? " " + esc(espera) : "") : "")
            + (onde ? " · " + onde : "") + '</p>')
    + barraDoPasso(p.phaseStep)
    + (c2 ? '<dl class="ficha">'
        + '<div><dt>Próxima ação</dt><dd>' + c2.verbo + c2.oque + '</dd></div>'
        + (c2.prazo ? '<div><dt>Prazo</dt><dd>' + c2.prazo + '</dd></div>' : '')
        + '<div><dt>Fase</dt><dd>' + c2.fase + (c2.inicio ? '<span class="desde">desde ' + c2.inicio + '</span>' : '') + '</dd></div>'
        + '<div><dt>Estado</dt><dd>' + c2.estado + (c2.desde ? '<span class="desde">desde ' + c2.desde + '</span>' : '') + '</dd></div>'
        + '</dl>' : '')

    /* As fases da proposta, com o que está concluído e o que está faturado:
       vê-se e muda-se com um toque (Diogo, 2026-12-29). */
    + (c2 && c2.fases && c2.fases.length ? '<div class="cartao"><b>Fases</b><ul class="fases">'
        + c2.fases.map(x => '<li><span class="nome' + (x.work === "em-curso" ? ' em-curso' : '') + '">' + esc(x.rotulo)
            + (x.incluidaEm ? ' <span class="meta">incluída em ' + esc(x.incluidaEm.toLowerCase()) + '</span>' : '') + '</span>'
            + (x.valor ? '<span class="euros">' + esc((x.faturado && x.faturado !== x.valor ? x.faturado + " de " : "") + x.valor) + '</span>' : '')
            + '<span class="t">' + x.feita + '</span>'
            + (x.faturada ? '<span class="f">' + x.faturada + '</span>' : '')
            + '</li>').join("") + '</ul></div>' : '')

    /* A próxima ação é a pergunta do dia — «o que é que isto está à espera
       que aconteça» —, e está sempre à mão, na ficha acima. */
    + (c2 ? '' : '<div class="cartao"><b>Próxima ação</b>'
        + (p.nextAction ? '<p>' + esc(p.nextAction) + '</p>' : '<p class="porsaber">por definir</p>') + '</div>')
    + (conflito && !modelo.semFinanceiro
        ? '<div class="erro" role="alert">Honorários a rever: já foi faturado mais do que os '
          + 'honorários conhecidos.</div>'
        : '')

    /* O que está por resolver neste projeto. A fila de qualidade chegava ao
       telemóvel e só o Hoje a mostrava — e só os itens que bloqueiam. Aqui
       está onde se abre o projeto para o resolver, com a frase do Core em
       vez do nome do tipo. */
    + (modelo.qualidade && modelo.qualidade.length
        ? '<div class="cartao"><b>Por resolver</b><ul class="lista">'
          + modelo.qualidade.map(q =>
              '<li class="linha"><span class="titulo">' + esc(q.rotulo || "Resolver")
              + '</span><span class="meta">' + esc(q.message || q.type || "") + '</span>'
              + (q.blocking ? '<span class="etiq etiq-bloqueio">bloqueia</span>' : '')
              + '</li>').join("")
          + '</ul></div>'
        : '')

    /* Quem não pode ver o financeiro não vê a tabela — e não vê um cartão
       vazio onde ela estava, que seria dizer-lhe que ali havia qualquer
       coisa. Sem dinheiro e sem horas, o cartão não existe. */
    + (function(){
        /* «Recebido», «Despesas» e o prémio de êxito existiam no modelo e
           não apareciam: por receber sem recebido não diz se o cliente pagou
           metade ou nada, e uma despesa reembolsável somada aos honorários
           inventa trabalho que não houve. */
        /* Quatro números à vista; o resto a um toque. */
        var mais = modelo.semFinanceiro ? "" : (linhaDinheiro("Recebido", f.received, f.fees === 0)
            + linhaDinheiro("Por receber", f.toReceive, f.fees === 0)
            + (typeof f.expenses === "number"
                ? linhaDinheiro("Despesas", f.expenses) : "")
            + (f.prize ? linhaDinheiro("Prémio do concurso, à parte", f.prize) : ""));
        var linhas = (modelo.semFinanceiro ? ""
          : (c2 && c2.honorarios ? '<tr><td>Honorários</td><td>' + c2.honorarios + '</td></tr>'
                                 : linhaDinheiro("Honorários", f.fees))
            + (typeof f.successFee === "number"
                /* Prevista na proposta, só é devida se o concurso for ganho;
                   já faturada, é sinal de que foi. */
                ? linhaDinheiro((typeof f.invoiced === "number" && typeof f.fees === "number" && f.invoiced > f.fees)
                    ? "Success fee" : "Success fee, se ganhar", f.successFee) : "")
            + linhaDinheiro("Faturado", f.invoiced, f.fees === 0)
            + linhaDinheiro("Por faturar", f.toInvoice, f.fees === 0))
          + (typeof f.hours === "number"
              ? '<tr><td>Horas</td><td>' + String(f.hours).replace(".", ",") + " h"
                + (typeof f.eurPerHour === "number" && !modelo.semFinanceiro
                    ? " · " + esc(euros(f.eurPerHour)) + "/h" : "")
                + '</td></tr>'
              : "");
        if(!linhas) return "";
        /* As ressalvas: um honorário lido de uma proposta de uma ronda não é
           o do trabalho todo, e um trabalho com a faturação fechada não tem
           nada por faturar, mesmo que a subtração diga que tem. */
        var notas = modelo.semFinanceiro ? [] : [
          f.feesPartial ? "honorários de uma ronda: o total do trabalho pode ser maior" : null,
          f.billingClosed ? "faturação fechada: o que não foi faturado não vai ser" : null,
          (typeof f.contract === "number" && f.contract !== f.fees)
            ? ("o que sai em fatura é " + euros(f.contract)) : null
        ].filter(Boolean);
        return '<div class="cartao"><table class="dinheiro"><tbody>' + linhas
          + '</tbody></table>'
          + (notas.length ? '<p class="meta">' + notas.map(esc).join('<br>') + '</p>' : "")
          + (modelo.semFinanceiro ? "" : ('<details class="mais"><summary>Recebido e de onde vêm</summary>'
              + '<table class="dinheiro"><tbody>' + mais + '</tbody></table>'
              + proveniencia(p.provenance, [
                  {campo:"fees", rotulo:"honorários"},
                  {campo:"invoiced", rotulo:"faturado"},
                  {campo:"received", rotulo:"recebido"},
                  {campo:"hours", rotulo:"horas"}])
              + '</details>'))
          + '</div>';
      })()

    + cartaoDaCamara(p.municipal)

    + '<div class="acoes">'
    + (tel ? '<a class="acao" href="tel:' + esc(tel) + '">Telefonar</a>'
           : '<button type="button" class="acao" disabled>Telefonar</button>')
    + (mail ? '<a class="acao" href="mailto:' + esc(mail) + '?subject='
              + encodeURIComponent(p.name || "") + '">Email</a>'
            : '<button type="button" class="acao" disabled>Email</button>')
    + (mapa ? '<a class="acao" href="' + esc(mapa) + '" rel="noopener">Mapa</a>'
            : '<button type="button" class="acao" disabled>Mapa</button>')
    + (modelo.documentos
        ? '<a class="acao" href="' + esc(modelo.documentos) + '" rel="noopener">Documentos</a>'
        : '<button type="button" class="acao" disabled>Documentos</button>')
    + '</div>'

    + '<div class="acoes">'
    + '<button type="button" class="acao" data-acao="nova-nota"'
    + ' data-projeto="' + esc(p.id) + '">Nota/decisão</button>'
    + '</div>'

    + ((modelo.tarefas && modelo.tarefas.length) || (c2 && c2.novaTarefa) ? '<h2>Tarefas</h2>' : '')
    + (modelo.tarefas && modelo.tarefas.length
        ? '<p class="sub">Toque numa para a concluir.</p><ul class="lista">' + modelo.tarefas.map(t =>
            '<li class="com-ed"><button type="button" class="linha" data-acao="concluir-tarefa"'
            + ' data-item="' + esc(t.id) + '">'
            + '<span class="titulo">' + esc(t.title || t.titulo) + '</span>'
            + '</button>' + (modelo.prazoDaTarefa ? modelo.prazoDaTarefa(t) : '') + '</li>').join("")
          + '</ul>'
        : '')
    + (c2 && c2.novaTarefa ? '<div class="nova-tarefa">' + c2.novaTarefa + '</div>' : '')

    + (modelo.notas && modelo.notas.length
        ? '<h2>Notas e decisões</h2><ul class="lista">' + modelo.notas.map(n =>
            '<li class="linha"><span>' + esc(n.text || n.texto) + '</span>'
            + '<span class="meta">' + esc(n.createdAt || "") + '</span></li>').join("")
          + '</ul>'
        : '');
}
