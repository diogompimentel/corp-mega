/* FINANCEIRO — o resumo, e só o resumo.

   A reconciliação documental do Moloni fica no desktop. Aqui interessa
   saber quanto está por faturar e por receber, e em que projetos.

   Um total só se soma com valores que se podem afirmar: o que fica de fora
   diz-se, em vez de desaparecer para a conta ficar bonita. */
import {esc, euros, dinheiro, vazio, idadeDaFonte, numerar, celulaDoNumero} from "../formato.js";

function somar(projetos, campo){
  let total = 0, contados = 0, fora = 0;
  projetos.forEach(p => {
    const v = (p.finance || {})[campo];
    if(typeof v === "number"){ total += v; contados++; }
    else fora++;
  });
  return {total:contados ? total : null, contados, fora};
}

/* A faturação como no Moloni: por ano, cada ano aberto em trimestres, e
   cada trimestre nos seus documentos. Uma anulada mostra-se e não conta;
   uma nota de crédito já vem com sinal menos. */
const soma = (docs, campo) => docs.reduce((t, d) =>
  t + (!d.cancelled && typeof d[campo] === "number" ? d[campo] : 0), 0);
const trimestre = d => Math.floor((Number(String(d.date).slice(5, 7)) - 1) / 3) + 1;
const MESES = {1:"jan · fev · mar", 2:"abr · mai · jun", 3:"jul · ago · set", 4:"out · nov · dez"};

function linhaDeValores(docs){
  return '<span class="fat-v">' + esc(euros(soma(docs, "base"))) + '</span>'
    + '<span class="fat-v leve">' + esc(euros(soma(docs, "vat"))) + '</span>'
    + '<span class="fat-v leve">' + esc(euros(soma(docs, "total"))) + '</span>';
}

function porAnos(faturacao){
  const anos = faturacao.slice().sort((a, b) => b.year - a.year);
  if(!anos.length) return "";
  return '<h2>Faturação por ano</h2><div class="cartao faturacao">'
    + '<div class="fat-linha fat-cab"><span></span><span class="fat-v">Sem IVA</span>'
    + '<span class="fat-v leve">IVA</span><span class="fat-v leve">Total</span></div>'
    + anos.map((a, i) =>
      '<details class="fat-ano"' + (i === 0 ? " open" : "") + '><summary class="fat-linha">'
      + '<span class="fat-nome">' + esc(a.year) + '</span>' + linhaDeValores(a.documents)
      + '</summary>'
      + [4, 3, 2, 1].map(t => {
          const docs = a.documents.filter(d => trimestre(d) === t);
          if(!docs.length) return "";
          return '<details class="fat-tri"><summary class="fat-linha"><span class="fat-nome">'
            + t + '.º trimestre <span class="meta">' + MESES[t] + '</span></span>'
            + linhaDeValores(docs) + '</summary><ul class="fat-docs">'
            + docs.map(d => '<li class="fat-linha' + (d.cancelled ? " anulada" : "") + '">'
                + '<span class="fat-nome">' + esc(d.number) + ' <span class="meta">'
                + esc([String(d.date).slice(0, 10).split("-").reverse().join("/"), d.client,
                       d.cancelled ? "anulada" : ""].filter(Boolean).join(" · "))
                + '</span></span>' + '<span class="fat-v">' + dinheiro(d.base) + '</span>'
                + '<span class="fat-v leve">' + dinheiro(d.vat) + '</span>'
                + '<span class="fat-v leve">' + dinheiro(d.total) + '</span></li>').join("")
            + '</ul></details>';
        }).join("") + '</details>').join("") + '</div>';
}

export function render(modelo){
  modelo = modelo || {};
  const projetos = modelo.projetos || [];
  if(!projetos.length)
    return '<h1>Financeiro</h1>' + vazio("Sem carteira carregada.", "Sincronize no Perfil.");

  /* «fees» são os honorários acordados, e é assim que o Atelier lhes
     chama. Aqui chamavam-se «Contratado» — o mesmo número, 907.893 €, com
     dois nomes em dois ecrãs da mesma casa, e «contrato» é ainda por cima
     outro campo do contrato canónico. Quem olha para os dois fica sem
     saber se vê a mesma grandeza ou duas. */
  const honorarios = somar(projetos, "fees");
  const faturado = somar(projetos, "invoiced");
  const porFaturar = somar(projetos, "toInvoice");
  const porReceber = somar(projetos, "toReceive");

  const linha = (rotulo, r) =>
    '<tr><td>' + esc(rotulo) + '</td><td>' + dinheiro(r.total)
    + (r.fora ? '<br><span class="meta">' + r.fora + ' por confirmar</span>' : '')
    + '</td></tr>';

  const devedores = projetos
    .filter(p => typeof (p.finance || {}).toInvoice === "number" && p.finance.toInvoice > 0)
    .sort((a, b) => b.finance.toInvoice - a.finance.toInvoice)
    .slice(0, 12);

  /* A data antes dos números, não depois: quem abre este ecrã decide com
     eles, e 924.257 € sem data lê-se como o dinheiro de hoje. */
  return '<h1>Financeiro</h1>'
    + idadeDaFonte((modelo.frescura || {}).finance)
    + porAnos(modelo.faturacao || [])
    + '<h2>Carteira</h2>'
    + '<div class="cartao"><table class="dinheiro"><tbody>'
    + linha("Honorários", honorarios)
    + linha("Faturado", faturado)
    + linha("Por faturar", porFaturar)
    + linha("Por receber", porReceber)
    + '</tbody></table></div>'
    + (devedores.length
        ? '<h2>Por faturar, projeto a projeto</h2><ul class="lista">'
          + devedores.map(p =>
              '<li><button type="button" class="linha com-num" data-acao="abrir-projeto"'
              + ' data-projeto="' + esc(p.id) + '">'
              + celulaDoNumero(numerar(p.folderRef).n)
              + '<span class="titulo">' + esc(numerar(p.name || p.folderRef).nome) + '</span>'
              + '<span class="meta">' + esc(euros(p.finance.toInvoice)) + ' por faturar</span>'
              + '</button></li>').join("") + '</ul>'
        : '');
}
