/* FINANCEIRO — o resumo, e só o resumo.

   A reconciliação documental do Moloni fica no desktop. Aqui interessa
   saber quanto está por faturar e por receber, e em que projetos.

   Um total só se soma com valores que se podem afirmar: o que fica de fora
   diz-se, em vez de desaparecer para a conta ficar bonita. */
import {esc, euros, dinheiro, vazio, idadeDaFonte, numerar, celulaDoNumero} from "../formato.js";

/* Um trabalho com honorários de 0 € por decisão do atelier não tem nada
   por faturar nem por receber: dizer que o faturado dele está «por
   confirmar» era pôr na lista do que falta saber trinta projetos em que não
   falta nada (Diogo, 2026-12-22). Conta-se à parte, como «sem honorários». */
export function semHonorarios(f){ return !!f && f.fees === 0; }

function somar(projetos, campo){
  let total = 0, contados = 0, fora = 0, sem = 0;
  projetos.forEach(p => {
    const f = p.finance || {}, v = f[campo];
    if(typeof v === "number"){ total += v; contados++; }
    else if(campo !== "fees" && semHonorarios(f)) sem++;
    else fora++;
  });
  return {total:contados ? total : null, contados, fora, sem};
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

/* Os gastos do atelier: um ano por tabela, a categoria parada à esquerda e
   os meses a correr por baixo do dedo. O total e a média vêm primeiro, que é
   o que se vê sem arrastar. */
const CURTOS = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const MES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto",
             "setembro","outubro","novembro","dezembro"];
/* a moeda diz-se uma vez, em cima da tabela, e os doze meses cabem */
const v = x => typeof x === "number" ? esc(euros(x).replace(/\s*€$/, "")) : '<span class="leve">–</span>';

export function gastosPorAno(anos){
  return (anos || []).filter(a => a && a.months).sort((a, b) => b.year - a.year).map(a => {
    const meses = Object.keys(a.months).sort();
    const linhas = (a.categories || []).map(c => {
      const por = {};
      let total = 0;
      meses.forEach(m => { const x = a.months[m][c.id]; if(typeof x === "number"){ por[m] = x; total += x; } });
      /* fixo, de projeto ou fora; o que foi publicado antes não o dizia */
      const grupo = c.grupo || (c.gasto === false ? "fora" : (c.id === "parceiros" ? "projeto" : "fixo"));
      return {nome:c.nome, familia:c.familia || c.nome, grupo, meses:por, total, media:total / meses.length};
    }).filter(l => Object.keys(l.meses).length);
    const somar = (nome, grupos) => {
      const soma = {};
      let total = 0;
      linhas.filter(l => grupos.includes(l.grupo)).forEach(l => {
        total += l.total;
        Object.keys(l.meses).forEach(m => { soma[m] = (soma[m] || 0) + l.meses[m]; });
      });
      return {nome, meses:soma, total, media:total / meses.length};
    };
    return {ano:a.year, ate:a.through, meses, linhas,
            fixo:somar("Gastos fixos", ["fixo"]), total:somar("Total com os projetos", ["fixo", "projeto"])};
  });
}

function blocoGastos(lista){
  const anos = gastosPorAno(lista);
  if(!anos.length) return "";
  const ate = String(anos[0].ate || "");
  const linha = (l, meses, classe) => '<tr' + (classe ? ' class="' + classe + '"' : '') + '>'
    + '<th scope="row">' + esc(l.nome) + '</th><td class="ano">' + v(l.total) + '</td>'
    + '<td class="ano">' + v(l.media) + '</td>'
    + meses.map(m => '<td>' + v(l.meses[m]) + '</td>').join("") + '</tr>';
  const curta = (nome, x) => '<span class="fat-nome">' + esc(nome) + '</span><span class="leve"></span><span class="fat-v leve">'
    + esc(euros(x.total)) + '</span><span class="fat-v">' + esc(euros(x.media)) + '</span>';
  return '<h2>Gastos fixos</h2><div class="cartao faturacao"><div class="fat-linha fat-cab"><span></span><span class="leve"></span>'
    + '<span class="fat-v leve">No ano</span><span class="fat-v">Por mês</span></div>'
    + anos.map((a, i) => {
        const de = g => a.linhas.filter(l => l.grupo === g);
        const titulo = x => '<tr class="fora"><th scope="row">' + x + '</th><td></td><td></td>'
          + a.meses.map(() => '<td></td>').join("") + '</tr>';
        const projeto = de("projeto"), fora = de("fora"), familias = [];
        de("fixo").forEach(l => {
          let f = familias.filter(x => x.nome === l.familia)[0];
          if(!f){ f = {nome:l.familia, linhas:[], total:0, media:0}; familias.push(f); }
          f.linhas.push(l); f.total += l.total; f.media += l.media;
        });
        familias.sort((x, y) => y.total - x.total);
        return '<details class="fat-ano"' + (i === 0 ? " open" : "") + '><summary class="fat-linha">' + curta(a.ano, a.fixo) + '</summary>'
          + familias.map(f => f.linhas.length < 2
              ? '<div class="fat-linha fat-sub">' + curta(f.linhas[0].nome, f) + '</div>'
              : '<details class="fat-tri"><summary class="fat-linha">' + curta(f.nome, f) + '</summary><div class="fat-docs">'
                + f.linhas.map(l => '<div class="fat-linha">' + curta(l.nome, l) + '</div>').join("") + '</div></details>').join("")
          /* Os parceiros dependem do trabalho de cada projeto: somados aos
             fixos, um ano com mais obra parecia um atelier mais caro. */
          + projeto.map(l => '<div class="fat-linha fat-sub">' + curta(l.nome + ", à parte", l) + '</div>').join("")
          + '<details class="fat-tri"><summary class="fat-linha"><span class="fat-nome">Mês a mês</span></summary>'
          + '<div class="gastos-rolo"><table class="gastos"><thead><tr><th></th><th class="ano">Ano</th>'
          + '<th class="ano">Média</th>' + a.meses.map(m => '<th>' + CURTOS[+m - 1] + '</th>').join("")
          + '</tr></thead><tbody>'
          + de("fixo").map(l => linha(l, a.meses)).join("")
          + linha(a.fixo, a.meses, "total")
          + (projeto.length ? titulo("De cada projeto") + projeto.map(l => linha(l, a.meses)).join("")
              + linha(a.total, a.meses, "total") : "")
          + (fora.length ? titulo("Saiu, mas não é gasto") + fora.map(l => linha(l, a.meses, "leve")).join("") : "")
          + '</tbody></table></div></details></details>';
      }).join("") + '</div><p class="meta">Pelo banco'
    + (/^\d{4}-\d{2}$/.test(ate) ? ', até ' + MES[+ate.slice(5) - 1] + ' de ' + ate.slice(0, 4) : '')
    + '. Sem o IVA que o atelier recupera.</p>';
}

/* O IVA a pagar, com as frases que o núcleo já escreveu. */
function blocoDoIVA(lista){
  const q = ((lista || []).filter(a => a && Array.isArray(a.quarters))[0] || {}).quarters || [];
  if(!q.length) return "";
  const proximo = q.filter(x => x.state === "estimado").slice(-1)[0], anos = {};
  q.forEach(x => { (anos[x.year] || (anos[x.year] = [])).push(x); });
  const d = x => typeof x === "number" ? esc(euros(x)) : "–";
  return '<h2>IVA a pagar</h2>'
    + (proximo ? '<p class="iva-topo"><b>' + d(Math.round(proximo.toPay)) + '</b> ' + proximo.quarter + '.º trimestre · '
        + esc(proximo.label) + '</p>' + (proximo.note ? '<p class="meta">' + esc(proximo.note) + '</p>' : "") : "")
    + '<div class="cartao faturacao iva"><div class="fat-linha fat-cab"><span></span><span class="fat-v leve">Das faturas</span>'
    + '<span class="fat-v leve">Das compras</span><span class="fat-v">A pagar</span></div>'
    + Object.keys(anos).sort().reverse().map((ano, i) =>
        '<details class="fat-ano"' + (i === 0 ? " open" : "") + '><summary class="fat-linha"><span class="fat-nome">' + esc(ano)
        + '</span></summary>' + anos[ano].map(x => '<div class="fat-linha"><span class="fat-nome">' + x.quarter
            + '.º trimestre <span class="meta">' + esc(x.label) + '</span></span><span class="fat-v leve">' + d(x.charged)
            + '</span><span class="fat-v leve">' + d(x.deducted) + '</span><span class="fat-v">' + d(x.toPay) + '</span></div>').join("")
        + '</details>').join("") + '</div>';
}

/* O que falta faturar, pelo trimestre em que se pode faturar. À vista o que
   já se pode e o que tem data; o que não tem data fica dobrado. */
function blocoDaPrevisao(p){
  if(!p || !(p.ja.itens.length || p.trimestres.length || p.semData.itens.length)) return "";
  const dia = d => d ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "";
  const linha = x => '<button type="button" class="fat-linha prev-linha" data-acao="abrir-projeto" data-projeto="' + esc(x.id) + '">'
      + '<span class="fat-nome">' + esc(numerar(x.name || x.folderRef).nome) + '</span>'
      + '<span class="prev-porque">' + esc([x.porque, x.quando ? x.quando : x.fatura ? "entrega " + dia(x.data) + ", fatura até " + dia(x.fatura) : dia(x.data)].filter(Boolean).join(" · ")) + '</span>'
      + '<span class="fat-v">' + esc(euros(x.valor)) + '</span></button>';
  const grupo = (nome, g, aberto) => !g.itens.length ? "" : '<details class="fat-ano"' + (aberto ? " open" : "")
    + '><summary class="fat-linha"><span class="fat-nome">' + esc(nome) + '</span><span class="fat-v">' + esc(euros(g.total))
    + '</span></summary>' + g.itens.map(linha).join("") + '</details>';
  return '<h2>Previsão de faturação</h2><p class="sub">Sem IVA, no trimestre da fatura: na entrega da fase, ou mais tarde se o contrato o diz.</p>'
    + '<div class="cartao faturacao">' + grupo("Já se pode faturar", p.ja, true)
    + p.trimestres.map(t => grupo(t.trimestre + ".º trimestre de " + t.ano, t, true)).join("")
    + grupo("Sem data", p.semData, false) + '</div>';
}

function porFaturarEm(projetos, titulo, soValor){
  const devedores = projetos
    .filter(p => typeof (p.finance || {}).toInvoice === "number" && p.finance.toInvoice > 0)
    .sort((a, b) => b.finance.toInvoice - a.finance.toInvoice)
    .slice(0, 12);
  return !devedores.length ? "" : '<h2>' + titulo + '</h2>'
    + (soValor && devedores.length > 1 ? '<p class="iva-topo"><b>' + esc(euros(somar(projetos, "toInvoice").total)) + '</b></p>' : '')
    + '<ul class="lista">'
    + devedores.map(p =>
        '<li><button type="button" class="linha com-num" data-acao="abrir-projeto"'
        + ' data-projeto="' + esc(p.id) + '">'
        + celulaDoNumero(numerar(p.folderRef).n)
        + '<span class="titulo">' + esc(numerar(p.name || p.folderRef).nome) + '</span>'
        + '<span class="meta val">' + esc(euros(p.finance.toInvoice)) + (soValor ? '' : ' por faturar') + '</span>'
        + '</button></li>').join("") + '</ul>';
}

/* Na OPERE interessa o peso dela no volume de negócios e o que falta
   faturar; IVA, gastos e trimestres são da casa e estão na CO.RP (Diogo,
   2026-12-29). */
const pct = n => n === null ? "–" : n.toLocaleString("pt-PT", {minimumFractionDigits:1, maximumFractionDigits:1}) + "%";
function daOpere(modelo, projetos){
  const p = modelo.peso || {anos:[]}, este = p.anos[0];
  const linha = (nome, x, classe) => '<div class="fat-linha peso-linha' + (classe || "") + '"><span class="fat-nome">' + esc(nome)
    + '</span><span class="fat-v">' + esc(euros(x.opere)) + '</span><span class="fat-v peso-corp">' + esc(euros(x.corp))
    + '</span><span class="fat-v">' + esc(pct(x.peso)) + '</span></div>';
  return '<h1>Financeiro</h1>' + idadeDaFonte((modelo.frescura || {}).finance)
    + (!este ? "" : '<h2>Carteira</h2><p class="iva-topo"><b>' + esc(pct(este.peso)) + '</b> do volume de negócios em ' + este.ano + '</p>'
      + '<div class="cartao faturacao"><div class="fat-linha peso-linha fat-cab"><span>Sem IVA</span><span class="fat-v">OPERE</span>'
      + '<span class="fat-v">CO.RP</span><span class="fat-v">Peso</span></div>'
      + p.anos.map(x => linha(String(x.ano), x)).join("") + (p.anos.length > 1 ? linha("Total", p.tudo, " peso-total") : "") + '</div>')
    + (porFaturarEm(projetos, "Por faturar", true) || '<h2>Por faturar</h2><p class="sub">Nada por faturar.</p>');
}

export function render(modelo){
  modelo = modelo || {};
  const projetos = modelo.projetos || [];
  if(!projetos.length)
    return '<h1>Financeiro</h1>' + vazio("Sem carteira carregada.", "Sincronize no Login.");

  if(modelo.marca === "opere") return daOpere(modelo, projetos);

  /* «fees» são os honorários acordados, e é assim que o Atelier lhes
     chama. Aqui chamavam-se «Contratado» — o mesmo número, 907.893 €, com
     dois nomes em dois ecrãs da mesma casa, e «contrato» é ainda por cima
     outro campo do contrato canónico. Quem olha para os dois fica sem
     saber se vê a mesma grandeza ou duas. */
  const honorarios = somar(projetos, "fees");
  const faturado = somar(projetos, "invoiced");
  const porFaturar = somar(projetos, "toInvoice");
  const porReceber = somar(projetos, "toReceive");

  /* Só o total. A conta dos projetos «por confirmar» e «sem honorários»
     por baixo de cada número não ajudava a ler a carteira (Diogo,
     2026-12-23): o que falta vê-se na ficha de cada projeto. */
  const linha = (rotulo, r) =>
    '<div class="fat-linha"><span class="fat-nome">' + esc(rotulo) + '</span><span class="fat-v da-carteira">' + dinheiro(r.total) + '</span></div>';

  /* A data antes dos números, não depois: quem abre este ecrã decide com
     eles, e 924.257 € sem data lê-se como o dinheiro de hoje. */
  return '<h1>Financeiro</h1>'
    + idadeDaFonte((modelo.frescura || {}).finance)
    + blocoDoIVA(modelo.faturacao || [])
    + blocoDaPrevisao(modelo.previsao)
    + porAnos((modelo.faturacao || []).filter(a => Array.isArray(a.documents)))
    + blocoGastos(modelo.faturacao || [])
    + '<h2>Carteira</h2>'
    + '<div class="cartao faturacao">'
    + linha("Honorários", honorarios)
    + linha("Faturado", faturado)
    + linha("Por faturar", porFaturar)
    + linha("Por receber", porReceber)
    + '</div>'
    + (modelo.previsao ? "" : porFaturarEm(projetos, "Por faturar, projeto a projeto"));
}
