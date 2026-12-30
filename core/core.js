/* Core canónico CO.RP — gerado por mobile/build.py a partir de nucleo/.

   Não editar aqui: editar em nucleo/ e voltar a construir. */

/* ---- nucleo/identidade.js ---- */
/* =======================================================================
   IDENTIDADE CANÓNICA — UMA ASSOCIAÇÃO SÓ QUANDO É INEQUÍVOCA

   Isto esteve em «adaptadores/identidade-projetos.js», onde só o desktop
   lhe chegava. A Mega App precisa da mesma decisão em três sítios — no
   desktop, no Sync Agent que corre em Node e na PWA do telemóvel — e uma
   regra de identidade repetida em três sítios é uma regra que diverge.

   Aqui não há browser, disco nem rede: entra texto e candidatos, sai um
   estado. «associado» quando a evidência é inequívoca, «ambiguo» quando há
   mais do que um candidato compatível, «nao-associado» quando não há
   nenhum. Nunca se decide por substring casual: um nome que aparece dentro
   de vários candidatos deixa o caso ambíguo, para a confirmação humana o
   resolver com um alias que fica escrito.
   ======================================================================= */
(function(){
"use strict";

var NUC = window.NUC || (window.NUC = {});

/* Os tipos de obra que a casa usa, em português e em inglês — o website
   escreve «houses», a pasta escreve «Casas». Duas grafias do mesmo tipo
   não podem separar identidades; dois tipos diferentes não podem juntá-las. */
var TIPOS = {
  house:"casa", houses:"casas", casa:"casa", casas:"casas",
  apartment:"apartamento", apartments:"apartamento", apartamento:"apartamento", apartamentos:"apartamento",
  patio:"patio", patios:"patio", "pátio":"patio", "pátios":"patio",
  building:"edificio", buildings:"edificio", edificio:"edificio", edificios:"edificio",
  housing:"habitacao", habitacao:"habitacao", barn:"celeiro", celeiro:"celeiro",
  market:"mercado", mercado:"mercado", pavilion:"pavilhao", pavilhao:"pavilhao"
};
var PARAR = {in:1, at:1, of:1, the:1, a:1, o:1, os:1, as:1, em:1, no:1, na:1, nos:1, nas:1,
  do:1, da:1, dos:1, das:1, de:1, d:1, and:1, e:1, project:1, projeto:1,
  architecture:1, arquitetura:1};

function semAcentos(s){
  return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/* O número da pasta é arrumação da casa, não nome do trabalho: «35. Casas
   no Rogil» e «Casas no Rogil» são o mesmo projeto. */
NUC.normalizarIdentidade = function(s){
  return semAcentos(s).replace(/^\s*\d+\s*[.\-_]\s*/, "")
    .replace(/[_\-]+/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
};

function assinatura(s){
  var bruto = NUC.normalizarIdentidade(s).split(/\s+/).filter(Boolean), tipo = null, lugar = [];
  bruto.forEach(function(t){
    var x = TIPOS[t] || t;
    if(TIPOS[t] && !tipo) tipo = TIPOS[t];
    if(!PARAR[x] && !TIPOS[t]) lugar.push(x);
  });
  return {normal:NUC.normalizarIdentidade(s), tipo:tipo, lugar:lugar, lugarTxt:lugar.join(" ")};
}
function nomeDe(c){
  return (c && typeof c === "object") ? (c.nome || c.titulo || c.pasta || c.name || "") : String(c || "");
}
function aliasesDe(c){
  return (c && typeof c === "object" && Array.isArray(c.aliases)) ? c.aliases : [];
}
function resultado(estado, candidato, origem, candidatos){
  return {estado:estado, candidato:candidato || null, origem:origem || null,
          candidatos:(candidatos || []).slice()};
}
function compativelTipo(a, b){ return !(a.tipo && b.tipo && a.tipo !== b.tipo); }
function subconjunto(a, b){
  if(!a.length || !b.length) return false;
  return a.every(function(x){ return b.indexOf(x) >= 0; });
}

/* A ordem é a aprovada: nome normalizado exato, alias confirmado e só
   depois os tokens distintivos — e estes apenas quando dão um único
   candidato. Cada passo diz de onde veio a decisão em «origem». */
NUC.resolverIdentidade = function(nome, candidatos){
  candidatos = Array.isArray(candidatos) ? candidatos : [];
  var alvo = assinatura(nome), exatos = [], alias = [];
  if(!alvo.normal) return resultado("nao-associado");
  candidatos.forEach(function(c){
    if(NUC.normalizarIdentidade(nomeDe(c)) === alvo.normal) exatos.push(c);
    aliasesDe(c).forEach(function(a){
      if(NUC.normalizarIdentidade(a) === alvo.normal) alias.push(c);
    });
  });
  if(exatos.length === 1) return resultado("associado", exatos[0], "exato");
  if(exatos.length > 1) return resultado("ambiguo", null, "exato", exatos);
  alias = alias.filter(function(c, i, a){ return a.indexOf(c) === i; });
  if(alias.length === 1) return resultado("associado", alias[0], "alias");
  if(alias.length > 1) return resultado("ambiguo", null, "alias", alias);

  var possiveis = [];
  candidatos.forEach(function(c){
    var q = assinatura(nomeDe(c));
    if(!q.lugar.length || !alvo.lugar.length || !compativelTipo(alvo, q)) return;
    var exatoLugar = (q.lugarTxt === alvo.lugarTxt);
    var contem = subconjunto(alvo.lugar, q.lugar) || subconjunto(q.lugar, alvo.lugar);
    if(!exatoLugar && !contem) return;
    var comuns = alvo.lugar.filter(function(x, i, a){
      return a.indexOf(x) === i && q.lugar.indexOf(x) >= 0;
    }).length;
    if(comuns < 1) return;
    possiveis.push({c:c, exatoLugar:exatoLugar, comuns:comuns, tamanho:q.lugar.length});
  });
  var lugarExato = possiveis.filter(function(x){ return x.exatoLugar; });
  if(lugarExato.length === 1) return resultado("associado", lugarExato[0].c, "tokens");
  if(lugarExato.length > 1)
    return resultado("ambiguo", null, "tokens", lugarExato.map(function(x){ return x.c; }));
  if(possiveis.length === 1) return resultado("associado", possiveis[0].c, "tokens");
  if(possiveis.length > 1)
    return resultado("ambiguo", null, "tokens", possiveis.map(function(x){ return x.c; }));
  return resultado("nao-associado");
};

})();

/* =======================================================================
   A GRAFIA DA CASA

   Uma lista com «Carlos Pereira» ao lado de «DIRK JUUL PAUL LEROY» tem duas
   grafias, e uma delas está a gritar. O Moloni e as cadernetas exportam o
   que o formulário guardou — tudo em maiúsculas — porque são formulários,
   não capas de processo.

   Isto vive no núcleo e não num adaptador porque a grafia tem de ser a
   mesma nas três apps: o que o Atelier mostra, o que o telemóvel mostra e
   o que vai para o Data Hub. Uma por sítio seria três.

   Só se corrige o que está claramente a gritar — um nome sem uma única
   minúscula. Um nome escrito à mão, com maiúsculas e minúsculas, é uma
   decisão de alguém, e a app não reescreve decisões.
   ======================================================================= */
(function(){
"use strict";
var NUC = window.NUC || (window.NUC = {});

var LIGACOES = /^(de|da|do|das|dos|e|em|a|o|as|os|à|ao|van|von|der|den)$/;
var FORMAS = {"lda":"Lda", "ldª":"Lda", "sa":"SA", "s.a.":"S.A.", "sarl":"SARL",
              "unipessoal":"Unipessoal", "crl":"CRL", "sgps":"SGPS", "eirl":"EIRL"};

function _palavra(w, i, anterior){
  var limpo = w.replace(/[.,;]$/, ""), pont = w.slice(limpo.length);
  if(FORMAS[w]) return FORMAS[w];
  if(FORMAS[limpo]) return FORMAS[limpo] + pont;
  /* A letra de um andar não é a conjunção «e». «2.º E» é o lado esquerdo
     do segundo piso, e escrevê-lo «2.º e» transforma uma morada em erro —
     apareceu à primeira morada real que passou por aqui. Uma letra sozinha
     a seguir a um ordinal é designação, não ligação. */
  if(limpo.length === 1 && /[0-9]\s*[ºª°.]*$/.test(String(anterior || "").trim()))
    return limpo.toUpperCase() + pont;
  if(i > 0 && LIGACOES.test(limpo)) return w;
  if(/^\d/.test(limpo)) return w;
  if(/^[ivxlcdm]+$/i.test(limpo) && limpo.length > 1) return limpo.toUpperCase() + pont;
  /* Um topónimo com hífens não é uma palavra só: «Montemor-o-Novo» tem duas
     maiúsculas e um conector no meio. Capitalizar só a primeira letra dava
     «Montemor-o-novo». */
  return w.split("-").map(function(parte, k){
    if(!parte) return parte;
    if(k > 0 && LIGACOES.test(parte.replace(/[.,;]$/, ""))) return parte;
    /* Uma abreviatura leva a letra seguinte em maiúscula e o espaço que lhe
       falta: «D.joão» é «D. João». O ponto final da palavra não conta —
       senão «Lda.» ficava com um espaço pendurado. */
    var subs = parte.split(".");
    return subs.map(function(sub, n){
      if(!sub) return sub;
      return sub.charAt(0).toUpperCase() + sub.slice(1);
    }).join(".").replace(/\.(?=[A-Za-zÀ-ÿ])/g, ". ");
  }).join("-");
}

NUC.grafiaDaCasa = function(t){
  var partes = String(t || "").toLowerCase().split(/(\s+)/);
  var anterior = "";
  return partes.map(function(w, i){
    if(/^\s+$/.test(w)) return w;
    var r = _palavra(w, i, anterior);
    anterior = w;
    return r;
  }).join("");
};

/* O nome como se escreve numa capa de processo. Devolve-o intacto se
   alguém já lhe deu forma. */
NUC.nomeLegivel = function(nome){
  var t = String(nome == null ? "" : nome).trim();
  if(!t) return t;
  if(/[a-záàâãéêíóôõúçñ]/.test(t)) return t;
  /* Uma sigla escreve-se como se escreve. «LMO» é o nome do cliente e não
     uma palavra gritada: passá-la pela grafia da casa dava «Lmo», que não
     é o nome de ninguém. Uma palavra só, curta e toda em maiúsculas, é
     sigla — «IST», «SRU», «LMO» —; duas palavras já são um nome escrito em
     maiúsculas e esse endireita-se. */
  if(/^[A-ZÀ-Þ0-9&.]{2,5}$/.test(t)) return t;
  return NUC.grafiaDaCasa(t);
};

})();


/* ---- nucleo/canonico.js ---- */
/* =======================================================================
   CONTRATO CANÓNICO V1 — PROJETO, CLIENTE E CONSULTA

   O desktop, o Sync Agent e a PWA leem a mesma projeção. Para isso a forma
   tem de ser fixa: os mesmos campos, sempre, mesmo quando estão vazios. Um
   campo que às vezes existe e às vezes não obriga cada ecrã a adivinhar, e
   é assim que se voltam a escrever três leituras financeiras diferentes.

   Aqui não se lê fonte nenhuma. A evidência chega já resolvida — proposta
   associada, Moloni reconciliado, horas consolidadas — e o que este
   ficheiro faz é dizer o que se pode afirmar com ela:

     · o que não se sabe fica «null», nunca zero;
     · uma conta só se faz quando as duas bases são fiáveis;
     · faturar acima dos honorários conhecidos não dá saldo negativo:
       dá «honorários a rever», que é o estado real;
     · a proveniência viaja com o valor.
   ======================================================================= */
(function(){
"use strict";

var NUC = window.NUC || (window.NUC = {});

NUC.VERSAO_MEGA = 1;

/* Quando é que o que falta faturar se pode faturar (Diogo, 2026-12-30).
   Fatura-se no fim da fase: conta no trimestre em que a fase a correr se
   entrega, e só quando essa entrega tem data — escrita na próxima ação ou
   dada pelas semanas da fase. Uma fase acabada, ou um projeto concluído, já
   se pode faturar. Quando o contrato só deixa faturar dias depois da entrega,
   conta o dia da fatura, que é o que decide o trimestre do IVA. O resto fica «sem data», com aquilo de que depende:
   nenhuma data se inventa. As três partes somam sempre o que falta. */
NUC.entradasPrevistas = function(projetos, hoje){
  var agora = String(hoje || "").slice(0, 10), ja = [], semData = [], por = {};
  function c(v){ return Math.round(v * 100) / 100; }
  function porMes(d){ return ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro",
    "outubro", "novembro", "dezembro"][Number(d.slice(5, 7)) - 1] + " de " + d.slice(0, 4); }
  (projetos || []).forEach(function(p){
    var f = (p && p.finance) || {}, dinheiro = Array.isArray(f.phases) ? f.phases : [];
    var fechado = p && (p.operationalState === "Concluído"), parado = p && p.operationalState === "Suspenso";
    var falta = typeof f.toInvoice === "number" ? f.toInvoice
      /* um trabalho novo, sem fatura nenhuma, tem tudo por faturar */
      : (f.invoiced == null && !fechado && !parado
          ? c(dinheiro.reduce(function(t, x){ return t + (x.billed === "sim" ? 0 : (x.value || 0) - (x.invoiced || 0)); }, 0)) : 0);
    if(!(falta >= 1)) return;
    var item = function(valor, porque, data){ return {id:p.id, folderRef:p.folderRef, name:p.name, valor:c(valor), porque:porque, data:data || null}; };
    if(fechado){ ja.push(item(falta, "projeto concluído")); return; }
    var estado = {}, atual = null, passou = false, acabadas = 0, desta = 0;
    (p.phases || []).forEach(function(x){ estado[x.id] = x; if(x.work === "em-curso" && !atual) atual = x; });
    dinheiro.forEach(function(x){
      if(x.billed === "sim") return;
      var v = Math.max(0, (x.value || 0) - (x.invoiced || 0)), e = estado[x.id];
      if(e && e.work === "feita") acabadas += v;
      else if(atual && x.id === atual.id) desta += v;
    });
    acabadas = c(Math.min(acabadas, falta)); desta = c(Math.min(desta, falta - acabadas));
    if(acabadas >= 1) ja.push(item(acabadas, "fase concluída")); else acabadas = 0;
    var entrega = !parado && /^Entregar\b/.test(String(p.nextAction || ""));
    var escrita = entrega && NUC.dataNaAcao ? NUC.dataNaAcao(p.nextAction, agora) : null;
    var data = entrega ? ((escrita && escrita.data) || (p.delivery && p.delivery.limite) || null) : null;
    /* só o mês: conta-se pelo último dia, que é o mais tarde que pode ser */
    var mes = !data && !parado && p.delivery && p.delivery.mes;
    if(mes) data = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0, 12)).toISOString().slice(0, 10);
    if(data && desta >= 1){
      /* um prazo que já passou não se fatura no passado */
      var espera = Number(p.delivery && p.delivery.faturaDias) || 0;
      var fatura = espera ? new Date(Date.parse(data + "T12:00:00Z") + espera * 86400000).toISOString().slice(0, 10) : data;
      var d = fatura < agora ? agora : fatura, tri = Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1, k = d.slice(0, 4) + "T" + tri;
      var q = por[k] || (por[k] = {id:k, ano:Number(d.slice(0, 4)), trimestre:tri, total:0, itens:[]});
      var x = item(desta, atual.label, data); if(espera) x.fatura = fatura;
      if(mes) x.quando = "entrega em " + porMes(mes) + (espera ? ", fatura até " + porMes(fatura) : "");
      q.itens.push(x); q.total = c(q.total + desta);
    }else desta = 0;
    var resto = c(falta - acabadas - desta);
    if(resto >= 1) semData.push(item(resto, parado ? "projeto suspenso"
      : (desta ? "fases seguintes" : (p.nextAction || "sem próxima ação"))));
  });
  function maior(a, b){ return b.valor - a.valor; }
  function soma(l){ return c(l.reduce(function(t, x){ return t + x.valor; }, 0)); }
  var trimestres = Object.keys(por).sort().map(function(k){ por[k].itens.sort(maior); return por[k]; });
  return {ja:{total:soma(ja), itens:ja.sort(maior)}, trimestres:trimestres,
          semData:{total:soma(semData), itens:semData.sort(maior)}};
};

/* O peso da OPERE no volume de negócios, por ano (Diogo, 2026-12-29): o que
   cada marca faturou sem IVA. Uma anulada não conta e uma nota de crédito
   já vem com sinal menos. Sem faturação positiva não há percentagem. */
NUC.pesoDaMarca = function(documentos){
  var anos = {}, tudo = {ano:null, opere:0, corp:0};
  (documentos || []).forEach(function(d){
    var ano = d && String(d.date || "").slice(0, 4), marca = d && d.brand;
    if(!d || d.cancelled || typeof d.base !== "number" || !/^\d{4}$/.test(ano)) return;
    if(marca !== "corp" && marca !== "opere") return;
    var a = anos[ano] || (anos[ano] = {ano:Number(ano), opere:0, corp:0});
    a[marca] += d.base; tudo[marca] += d.base;
  });
  function fechar(x){
    x.opere = Math.round(x.opere * 100) / 100;
    x.corp = Math.round(x.corp * 100) / 100;
    x.total = Math.round((x.opere + x.corp) * 100) / 100;
    x.peso = x.total > 0 ? Math.round(x.opere / x.total * 1000) / 10 : null;
    return x;
  }
  return {anos:Object.keys(anos).sort().reverse().map(function(k){ return fechar(anos[k]); }),
          tudo:fechar(tudo)};
};

var MARCAS = {corp:1, opere:1};

function cent(v){ return Math.round(v * 100) / 100; }
function num(v){ return (typeof v === "number" && isFinite(v)) ? v : null; }
function texto(v){
  var s = (v === undefined || v === null) ? "" : String(v);
  return s ? s : null;
}
function lista(v){ return Array.isArray(v) ? v.slice() : []; }
function marca(v){
  var m = String(v || "").toLowerCase();
  return MARCAS[m] ? m : null;
}
function marcas(v){
  var vistas = {}, r = [];
  lista(v).forEach(function(x){
    var m = marca(x);
    if(m && !vistas[m]){ vistas[m] = 1; r.push(m); }
  });
  return r;
}
function nomeCanonico(v){
  return (typeof NUC.normalizarIdentidade === "function") ? NUC.normalizarIdentidade(v) : null;
}

/* ---------- contra o que é que se fatura --------------------------------
   Nem sempre o que se fatura é o que fica em casa: em alguns projetos a
   CO.RP contrata o trabalho todo e as especialidades faturam-lhe a ela
   depois. Aí «fees» é a quota da arquitetura — a receita, e o que divide as
   horas — e «contract» é o que sai em fatura para o cliente. O que falta
   faturar, e o que conta como faturar a mais, medem-se contra o segundo.

   Isto vive aqui e chama-se de fora porque estava escrito em dois sítios e
   os dois discordavam: a qualidade comparava o faturado com a quota e
   marcava «honorários a rever» nos quatro contratos públicos — os de maior
   valor da casa — enquanto o Financeiro, na mesma sessão, mostrava
   honorários acima do faturado. Uma regra escrita duas vezes é uma regra
   que diverge; escrita uma vez, não. */
NUC.baseFaturavel = function(f){
  f = f || {};
  var fees = (typeof f.fees === "number") ? f.fees : null;
  var contract = (typeof f.contract === "number") ? f.contract : null;
  return (contract !== null && (fees === null || contract > fees)) ? contract : fees;
};

/* ---------- quanto rendeu a hora ----------------------------------------
   Uma divisão precisa de um divisor que signifique alguma coisa. Os
   honorários são de vida inteira do projeto e as horas só existem desde
   16-06-2026: um projeto antigo que tenha três minutos medidos dá uma taxa
   que não é uma taxa. Na Rua do Beato liam-se «1.653.113 €/h» sobre 0,05 h,
   e no Monte Só «1.881.000 €/h» sobre 0,01 h — números que ninguém pode
   usar e que empurram a média da casa para cima.

   Abaixo de uma hora medida não se afirma taxa nenhuma, e diz-se porquê. A
   hora é o mínimo por ser a menor unidade em que a frase «este projeto
   rendeu X por hora» ainda quer dizer alguma coisa. */
NUC.HORAS_MINIMAS_PARA_TAXA = 1;

NUC.taxaHoraria = function(valor, horas){
  if(typeof valor !== "number" || valor === 0) return null;
  if(typeof horas !== "number" || !horas) return null;
  if(horas < NUC.HORAS_MINIMAS_PARA_TAXA) return null;
  return Math.round(valor / horas * 100) / 100;
};

NUC.porqueSemTaxaHoraria = function(valor, horas){
  if(typeof horas === "number" && horas > 0 && horas < NUC.HORAS_MINIMAS_PARA_TAXA)
    return "menos de uma hora medida neste projeto";
  return null;
};

/* ---------- o dinheiro -------------------------------------------------
   Cada conta tem os seus requisitos, e um requisito em falta dá «por
   saber». Zero é uma afirmação: só aparece quando a fonte o disse. */
function financeiro(f, saude){
  f = f || {};
  var fees = num(f.fees), invoiced = num(f.invoiced), received = num(f.received),
      produced = num(f.produced), hours = num(f.hours), contract = num(f.contract),
      expenses = num(f.expenses);
  /* Despesas refaturadas — deslocações, visitas — saem na fatura e o cliente
     paga-as, mas não são honorários. Ficam no «invoiced», que é o que a
     contabilidade viu, e descontam-se só na comparação com o acordado: sem
     isto, qualquer projeto que refature deslocações acusava «faturado mais do
     que os honorários» para sempre. No Monte Só eram 276,13 EUR de cada lado,
     que são exactamente as visitas. Dito pelo Diogo a 2026-09-08. */
  /* E o prémio do concurso, quando alguém disse que é à parte do contrato
     («custos.premioAParte»): no Cabeço da Bola são 7.000 € (Diogo,
     2026-12-29). Por projeto e nunca por regra: noutros entra no acordado. */
  var honorariosFaturados = (invoiced === null) ? null
    : cent(invoiced - (expenses || 0) - (num(f.prize) || 0));

  var faturavel = NUC.baseFaturavel({fees:fees, contract:contract});

  /* Faturar mais do que o que há para faturar é um desacordo entre duas
     fontes que se dizem ambas certas. Mostrar um «por faturar» negativo
     seria trocar um número falso por um matematicamente correto e
     igualmente enganador; limar a zero seria esconder. */
  /* Um honorário lido de uma ronda, numa consulta que arquiva várias, não
     desacorda de nada: o que falta é o acordado das outras rondas. Em
     «0_69. Embaixada_FEZ» as duas propostas somam exactamente o faturado,
     e com uma só a carteira mandava rever uma faturação certa. Fica na
     fila pelo que é — o acordado por completar — e não como conflito. */
  /* Entra, e não sai: a forma do projeto canónico é um contrato com o Data
     Hub e com o telemóvel, e o que isto muda são as contas — «toInvoice» e a
     fila de exceções — não os campos. Quantas propostas são di-lo a
     proveniência, que é texto e é onde se explicam os números. */
  var parcial = (f.feesPartial === true);
  /* Um honorário incompleto é um mínimo: o acordado só pode ser esse ou
     mais. Enquanto o faturado lhe fica abaixo, a subtração continua a
     dizer uma verdade — falta faturar pelo menos isto — e na Matinha são
     5.815 € que não se ganha nada em esconder. O que o incompleto tira é
     só a conta do outro lado, onde o faturado o passa: aí a diferença não
     é dívida nenhuma, é o resto do acordado por ler. */
  /* O prémio de êxito escrito na proposta — «em caso de vitória a Success
     Fee é devida» — é dinheiro que a proposta autoriza e que a vitória
     torna devido. Faturá-lo não é faturar acima do acordado: no Torreão
     são 1.200 € sobre 2.800 €, e o concurso ganhou-se. */
  var premio = num(f.successFee) || 0;
  var teto = (faturavel === null) ? null : cent(faturavel + premio);
  if(premio && teto !== null && honorariosFaturados !== null
     && honorariosFaturados > faturavel && honorariosFaturados <= teto)
    faturavel = teto;
  var acimaDoLido = (teto !== null && honorariosFaturados !== null
                     && honorariosFaturados > teto);
  var conflito = (!parcial && acimaDoLido);
  if(conflito && saude.indexOf("fees-review") < 0) saude.push("fees-review");
  if(parcial && saude.indexOf("fees-partial") < 0) saude.push("fees-partial");

  /* O excesso de recebimentos entra na fila de exceções pelo mesmo caminho
     que os honorários a rever: é um desacordo entre duas fontes, não um
     erro de cálculo desta função. */
  if(invoiced !== null && received !== null && received > invoiced
     && saude.indexOf("over-received") < 0) saude.push("over-received");

  return {
    fees: fees,
    produced: produced,
    invoiced: invoiced,
    expenses: expenses,
    /* o que do faturado é honorário: é este que se compara com o acordado */
    invoicedFees: honorariosFaturados,
    /* a success fee escrita na proposta, devida se o concurso for ganho */
    successFee: premio || null,
    contract: contract,
    /* O que falta faturar mede-se contra o que do faturado foi honorário: as
       despesas refaturadas não abatem ao acordado. No Monte Só Guest House,
       4.500 EUR acordados com 1.440 EUR de honorários faturados deixam
       3.060 EUR — e não 2.783,87 EUR, que era o mesmo desconto das visitas a
       aparecer outra vez, agora do lado errado da conta. */
    /* Um processo que morreu não deixa nada por faturar. O Monte Só Guest
       House tem 4.500 € acordados e 1.440 € faturados, e a diferença não é
       trabalho por cobrar — é trabalho que não se fez e não se vai fazer.
       Anunciar «faturar o que falta: 3.060 €» é pedir uma fatura que não
       existe. Quem sabe que o processo acabou escreve-o no projeto, e a
       conta passa a dizer zero em vez de inventar uma dívida do cliente. */
    toInvoice: f.billingClosed ? 0
      : ((faturavel !== null && honorariosFaturados !== null && !conflito
          && !(parcial && acimaDoLido))
          ? cent(faturavel - honorariosFaturados) : null),
    billingClosed: !!f.billingClosed,
    received: received,
    /* Receber mais do que se faturou não é uma dívida negativa. Na Casa em
       Pêra de Cima, 1.650 € faturados contra 2.366,80 € recebidos davam
       «−716,80 € por receber» — um número que não quer dizer nada e que
       ninguém sabe o que fazer com ele. Por receber é zero: não há nada a
       cobrar. O excesso não desaparece por isso — sai ao lado, com o valor,
       porque pode ser um adiantamento, uma nota de crédito, uma associação
       errada ou uma regularização, e nenhuma dessas se adivinha daqui. */
    toReceive: (invoiced !== null && received !== null)
      ? Math.max(0, cent(invoiced - received)) : null,
    overReceived: (invoiced !== null && received !== null && received > invoiced)
      ? cent(received - invoiced) : null,
    hours: hours,
    /* Honorários zero não é um honorário pequeno: é trabalho que a casa
       decidiu não cobrar. Dividi-lo por horas daria «0 €/h», que se lê
       como um projeto ruinoso quando é uma decisão.

       Divide a quota da arquitetura e não o contrato: é ela a receita da
       casa, e é dela que as horas saíram. */
    eurPerHour: NUC.taxaHoraria(fees, hours)
  };
}

/* ---------- a ordem da carteira -----------------------------------------
   A numeração da casa é a ordem do portfólio, do mais recente para o mais
   antigo: o 47 está em cima porque é nele que se está a trabalhar, e o 01
   em baixo porque acabou há anos. Estado e alertas ficam nas colunas — se
   mudassem a posição, o projeto saltava de sítio de cada vez que algo lhe
   acontecesse, e não se voltava a encontrar nada onde estava.

   Vive aqui, e não na carteira do desktop onde nasceu, porque o telemóvel
   precisa da mesma ordem e o build já lhe copia este ficheiro. Duas listas
   dos mesmos projetos por ordens diferentes são duas carteiras.

   Aceita as duas formas que existem: a linha da carteira, que já traz
   «numero» e «nome», e o projeto canónico, que traz «folderRef». */
NUC.numeroDoProjeto = function(ref){
  var m = String(ref == null ? "" : ref).trim().match(/^(\d+)\s*[.\-]/);
  return m ? parseInt(m[1], 10) : null;
};
function nomeParaOrdem(p){
  p = p || {};
  return String(p.nome || p.name || p.folderRef || p.pasta || "")
    .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function numeroParaOrdem(p){
  p = p || {};
  if(typeof p.numero === "number") return p.numero;
  return NUC.numeroDoProjeto(p.folderRef || p.pasta || p.code || p.name || p.nome);
}
NUC.compararProjetos = function(a, b){
  var na = numeroParaOrdem(a), nb = numeroParaOrdem(b);
  if(na !== null && nb !== null && na !== nb) return nb - na;
  if(na !== null && nb === null) return -1;
  if(na === null && nb !== null) return 1;
  var xa = nomeParaOrdem(a), xb = nomeParaOrdem(b);
  return xa < xb ? -1 : (xa > xb ? 1 : 0);
};
NUC.ordenarProjetos = function(lista){
  return (lista || []).slice().sort(NUC.compararProjetos);
};

function municipal(m){
  if(!m || typeof m !== "object") return null;
  return {que:texto(m.que), limite:texto(m.limite), faltam:num(m.faltam),
          expirado:m.expirado === true, artigo:texto(m.artigo), numero:texto(m.numero)};
}

function entrega(d){
  if(!d || typeof d !== "object" || !texto(d.fase)) return null;
  /* sem limite não há prazo, mas o início continua a poder editar-se */
  var e = {fase:texto(d.fase), semanas:num(d.semanas), semanasEscritas:num(d.semanasEscritas),
           semanasProposta:num(d.semanasProposta), desde:texto(d.desde),
           limite:texto(d.limite), fonte:texto(d.fonte)};
  if(num(d.faturaDias) > 0){ e.faturaDias = num(d.faturaDias); e.faturaFonte = texto(d.faturaFonte); }
  if(/^\d{4}-(0[1-9]|1[0-2])$/.test(texto(d.mes) || "")){ e.mes = texto(d.mes); e.mesFonte = texto(d.mesFonte); }
  return e;
}

NUC.projetoCanonico = function(input){
  input = input || {};
  var saude = lista(input.health).slice();
  var nome = texto(input.name);
  return {
    schemaVersion: NUC.VERSAO_MEGA,
    id: texto(input.id),
    brand: marca(input.brand),
    code: texto(input.code),
    name: nome,
    /* o nome canónico não é decoração: é a chave por que a identidade se
       compara, e sai da mesma função que o Sync e a PWA usam */
    canonicalName: nome ? nomeCanonico(nome) : null,
    folderRef: texto(input.folderRef),
    clientId: texto(input.clientId),
    location: texto(input.location),
    phase: texto(input.phase),
    operationalState: texto(input.operationalState),
    nextAction: texto(input.nextAction),
    /* Desde quando é que se espera. Um projeto «A aguardar Câmara» sem esta
       data é uma frase sem prazo: pode ser de ontem ou de há sete meses, e
       são coisas diferentes. Não se sabendo, fica por saber — nunca zero,
       que se leria como «desde hoje». */
    waitingSince: texto(input.waitingSince),
    waitingDays: num(input.waitingDays),
    /* O prazo da câmara, calculado pela projeção a partir do processo
       municipal escrito. Entrou a 2026-10-27, e de forma aditiva: a
       projeção já o calculava e o Hoje (prazo passado), o cartão da Câmara
       e a lista do telemóvel já o liam — mas este contrato deitava-o fora,
       e nenhum dos três chegou alguma vez a ver um prazo verdadeiro. */
    municipal: municipal(input.municipal),
    /* O prazo da entrega da fase em curso: as semanas da proposta contadas
       desde o início da fase escrito no processo. Calculado, e diz de onde
       (2026-12-23, aditivo — quem não o conhece não o lê). */
    delivery: entrega(input.delivery),
    /* As fases da proposta e se cada uma está concluída (2026-12-29,
       aditivo). Sem dinheiro: o que se faturou de cada uma vive em
       «finance.phases», que não chega a quem não o pode ver. */
    phases: Array.isArray(input.phases) ? input.phases : null,
    progress: num(input.progress),
    finance: financeiro(input.finance, saude),
    health: saude,
    provenance: input.provenance || {},
    updatedAt: texto(input.updatedAt)
  };
};

NUC.clienteCanonico = function(input){
  input = input || {};
  /* A grafia da casa aqui, e não em cada ecrã: o nome que sai daqui é o
     que o Atelier mostra, o que o telemóvel mostra e o que vai para o Data
     Hub. Três sítios a decidir a grafia seriam três grafias. */
  var nome = (typeof NUC.nomeLegivel === "function")
    ? NUC.nomeLegivel(texto(input.name)) : texto(input.name);
  return {
    schemaVersion: NUC.VERSAO_MEGA,
    id: texto(input.id),
    name: nome,
    canonicalName: nome ? nomeCanonico(nome) : null,
    fiscalName: texto(input.fiscalName),
    nif: texto(input.nif),
    emails: lista(input.emails),
    phones: lista(input.phones),
    /* Um cliente pode trabalhar com as duas marcas sem virar dois
       clientes: as marcas acumulam-se na mesma ficha. */
    brands: marcas(input.brands),
    moloniCustomerIds: lista(input.moloniCustomerIds).map(String),
    aliases: lista(input.aliases),
    updatedAt: texto(input.updatedAt)
  };
};

NUC.consultaCanonica = function(input){
  input = input || {};
  var obra = texto(input.workName);
  return {
    schemaVersion: NUC.VERSAO_MEGA,
    id: texto(input.id),
    brand: marca(input.brand),
    reference: texto(input.reference),
    clientId: texto(input.clientId),
    workName: obra,
    canonicalName: obra ? nomeCanonico(obra) : null,
    status: texto(input.status),
    proposalRefs: lista(input.proposalRefs),
    selectedProposalRef: texto(input.selectedProposalRef),
    /* Adjudicar não apaga a consulta: fica ligada ao projeto que gerou. */
    projectId: texto(input.projectId),
    createdAt: texto(input.createdAt),
    updatedAt: texto(input.updatedAt)
  };
};

/* ---------- trabalho que não é projeto ------------------------------------
   Nem tudo o que a casa fatura tem pasta em «02. Projetos». Duas coisas
   ficavam de fora, e o dinheiro delas não pertencia a nada:

   Uma COLABORAÇÃO é trabalho de arquitetura dentro do processo de outro — a
   Quadrante contrata a CO.RP para uma parte, e identifica cada trabalho por
   uma referência de contrato dela, «T2025-028-01». Não tem fases da casa nem
   licenciamento próprio, nasce da consulta e nunca migra para projeto. São
   32.650 € que estavam sem casa.

   Um PRÉMIO é o dinheiro de um concurso ganho. Não tem honorários acordados
   nem nada por faturar: recebe-se o que o júri decidiu. Tratá-lo como
   projeto punha um «por faturar» onde não há nada a faturar — 20.600 € que
   apareciam como trabalho por cobrar.

   Ambos são canónicos como os projetos: mesma versão de esquema, mesma
   identidade, mesma regra de que o que não se sabe fica nulo. */
NUC.colaboracaoCanonica = function(input){
  input = input || {};
  var nome = texto(input.name);
  var f = input.finance || {};
  var fees = num(f.fees), invoiced = num(f.invoiced);
  return {
    schemaVersion: NUC.VERSAO_MEGA,
    id: texto(input.id),
    brand: marca(input.brand),
    clientId: texto(input.clientId),
    /* a referência do cliente é o que identifica o trabalho do lado dele, e
       é por ela que as faturas se reconhecem umas às outras */
    clientRef: texto(input.clientRef),
    name: nome,
    canonicalName: nome ? nomeCanonico(nome) : null,
    consultationRef: texto(input.consultationRef),
    /* a última fatura: diz de quando é o trabalho */
    date: texto(input.date),
    /* uma colaboração que acabe por gerar projeto fica ligada a ele */
    projectId: texto(input.projectId),
    status: texto(input.status),
    finance: {
      fees: fees,
      invoiced: invoiced,
      toInvoice: (fees !== null && invoiced !== null && invoiced <= fees)
        ? cent(fees - invoiced) : null,
      hours: num(f.hours)
    },
    health: lista(input.health),
    provenance: input.provenance || {},
    createdAt: texto(input.createdAt),
    updatedAt: texto(input.updatedAt)
  };
};

NUC.premioCanonico = function(input){
  input = input || {};
  var nome = texto(input.name);
  return {
    schemaVersion: NUC.VERSAO_MEGA,
    id: texto(input.id),
    brand: marca(input.brand),
    name: nome,
    canonicalName: nome ? nomeCanonico(nome) : null,
    /* quem lançou o concurso: IHRU, SRU, IST */
    entity: texto(input.entity),
    clientId: texto(input.clientId),
    classification: texto(input.classification),
    /* o que o júri atribuiu, e o que já entrou em fatura */
    amount: num(input.amount),
    invoiced: num(input.invoiced),
    year: num(input.year),
    /* a pasta de «03. Concursos» e a última fatura */
    competitionRef: texto(input.competitionRef),
    date: texto(input.date),
    health: lista(input.health),
    provenance: input.provenance || {},
    createdAt: texto(input.createdAt),
    updatedAt: texto(input.updatedAt)
  };
};

/* ---------- vocabulário operacional -------------------------------------
   Fase e Estado dizem coisas diferentes, e o ecrã só deixa de as repetir se
   o vocabulário do estado não contiver fases. «Em licenciamento · a
   aguardar cliente» era a mesma informação duas vezes, uma delas errada de
   categoria.

   A lista é fechada de propósito: quando cada projeto inventa a sua frase,
   filtrar por «o que está à espera do cliente» deixa de ser possível. */
NUC.ESTADOS_OPERACIONAIS = ["A aguardar cliente", "A aguardar Câmara", "A aguardar terceiros",
                            "Ação CO.RP", "Ação OPERE", "Suspenso", "Concluído"];

NUC.estadoOperacionalCanonico = function(op, marca){
  if(!op || !op.estado) return null;
  var accao = (String(marca || "").toLowerCase() === "opere") ? "Ação OPERE" : "Ação CO.RP";
  var estado = String(op.estado);

  /* Um projeto fechado não está à espera de ninguém, escreva-se o que se
     escrever em «aguarda». */
  if(estado === "concluido") return "Concluído";
  if(estado === "suspenso") return "Suspenso";

  /* Quem escreveu «aguarda: cliente» disse quem tem a bola, e isso manda
     sobre o estado genérico: um projeto «ativo» à espera do cliente está à
     espera do cliente, não à espera de nós. */
  var quem = String(op.aguarda || "");
  if(quem || estado === "aguarda-terceiro"){
    if(quem === "cliente") return "A aguardar cliente";
    if(quem === "camara-entidade" || quem === "camara") return "A aguardar Câmara";
    if(quem === "corp") return (String(marca || "").toLowerCase() === "opere")
      ? "Ação OPERE" : "Ação CO.RP";
    /* As especialidades, um consultor, um laboratório: são terceiros, e não
       são o cliente nem a Câmara. */
    if(quem || estado === "aguarda-terceiro") return "A aguardar terceiros";
  }
  if(estado === "parado-corp" || estado === "sem-proxima-acao") return accao;
  if(estado === "ativo" || estado === "em-curso") return accao;
  return null;
};

/* ---------- progresso OPERE --------------------------------------------
   A regra aprovada tem três degraus e mais nenhum. Testes, drafts e
   revisões são trabalho dentro da produção, não percentagens; os 50/50 das
   condições de pagamento são faturação, não execução. */
var PROGRESSO_OPERE = {
  consulta: 0, "nao-adjudicado": 0,
  adjudicado: 50, producao: 50, "em-producao": 50,
  "entregue-concluido": 100, entregue: 100, concluido: 100
};
/* O caminho de volta do rótulo para o estado que o produziu.

   O telemóvel mostra o vocabulário canónico — «A aguardar cliente» — e é
   isso que a pessoa escolhe. Quem escreve no projeto precisa do par que o
   núcleo guarda: o estado e quem tem a bola. Sem esta função, cada sítio
   que quisesse escrever inventava a sua tradução, e duas traduções da mesma
   frase acabam por discordar.

   «Ação CO.RP» e «Ação OPERE» são o mesmo estado em marcas diferentes: quem
   tem a bola somos nós. */
NUC.doEstadoOperacionalCanonico = function(rotulo){
  var r = String(rotulo == null ? "" : rotulo).trim();
  if(r === "Concluído") return {estado:"concluido", aguarda:""};
  if(r === "Suspenso") return {estado:"suspenso", aguarda:""};
  if(r === "A aguardar cliente") return {estado:"aguarda-terceiro", aguarda:"cliente"};
  if(r === "A aguardar Câmara") return {estado:"aguarda-terceiro", aguarda:"camara-entidade"};
  if(r === "A aguardar terceiros") return {estado:"aguarda-terceiro", aguarda:"outro"};
  if(r === "Ação CO.RP" || r === "Ação OPERE") return {estado:"parado-corp", aguarda:"corp"};
  return null;
};

NUC.progressoOpere = function(fase){
  var id = String(fase == null ? "" : fase).toLowerCase();
  return Object.prototype.hasOwnProperty.call(PROGRESSO_OPERE, id) ? PROGRESSO_OPERE[id] : null;
};

/* ---------- frescura das fontes -----------------------------------------
   Um snapshot gerado hoje não faz de hoje tudo o que traz dentro. As fontes
   têm idades diferentes: as horas podem ser de anteontem, o SAF-T do Moloni
   ir só até ao dia 25, as mensagens pararem numa exportação de há duas
   semanas. Dizer «atualizado em 5 de setembro» sobre esse conjunto é dizer
   uma coisa que não é verdade de nada em particular.

   Aqui cada domínio responde por si: até que dia vai, quando foi lido, e se
   isso ainda serve. O que não se sabe fica por saber; uma fonte que não está
   ligada diz que não está ligada, e não passa por vazia.

   O limite é uma semana e está escrito num sítio só. Não é uma medida do
   universo: é a régua que a casa usa para decidir se um número ainda se
   pode apresentar sem uma nota ao lado. A data crua viaja sempre, para quem
   lê poder discordar da régua. */
NUC.DIAS_ATE_FONTE_VELHA = 7;

/* Os domínios que a app conhece. Estarem todos declarados é o que permite
   dizer «esta fonte não está ligada» em vez de não dizer nada — que se lê
   como «não há nada», e são coisas diferentes. */
NUC.DOMINIOS_DE_FONTE = ["hours", "finance", "messages", "calendar",
                         "proposals", "folders", "clients", "website"];

function diaDe(v){
  var m = String(v == null ? "" : v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : null;
}
function diasEntreDias(a, b){
  a = diaDe(a); b = diaDe(b);
  if(!a || !b) return null;
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}

NUC.frescuraDeUmaFonte = function(bruto, agora){
  var vazia = {status:"missing", source:null, generatedAt:null, sourceThrough:null,
               ageDays:null, message:null};
  if(!bruto || typeof bruto !== "object") return vazia;

  var fonte = texto(bruto.source || bruto.fonte);
  var gerada = texto(bruto.generatedAt || bruto.lidoEm);
  var ate = diaDe(bruto.sourceThrough || bruto.ate);
  var erro = texto(bruto.error || bruto.erro);

  if(erro){
    return {status:"error", source:fonte, generatedAt:gerada, sourceThrough:ate,
            ageDays:null, message:erro};
  }
  if(!fonte && !gerada && !ate) return vazia;

  /* Vale a data até onde a fonte vai; não a havendo, a da leitura. Uma
     exportação feita hoje de uma caixa que só foi lida até ao dia 23 não é
     informação de hoje — e é por isso que a primeira manda. */
  var referencia = ate || diaDe(gerada);
  var idade = referencia ? diasEntreDias(referencia, agora) : null;
  var recado = null;

  /* Uma fonte que vai «até» depois de hoje não é fresca: é uma fonte com um
     registo com data futura. O livro das horas tinha uma linha a 11-09 e o
     ecrã dizia «há -3 dias», que não quer dizer nada. A idade passa a ser
     zero — mais fresca do que hoje não há — e o que se sabe diz-se. */
  if(idade !== null && idade < 0){
    recado = "esta fonte tem registos com data posterior a hoje"
           + (ate ? (" — vai até " + ate) : "");
    idade = 0;
  }
  var estado = "unknown";
  if(idade !== null) estado = (idade > NUC.DIAS_ATE_FONTE_VELHA) ? "stale" : "ok";

  return {status:estado, source:fonte, generatedAt:gerada, sourceThrough:ate,
          ageDays:idade, message:recado};
};

NUC.frescuraDeFontes = function(bruto, agora){
  bruto = (bruto && typeof bruto === "object") ? bruto : {};
  var out = {};
  var nomes = NUC.DOMINIOS_DE_FONTE.slice();
  Object.keys(bruto).forEach(function(k){ if(nomes.indexOf(k) < 0) nomes.push(k); });
  nomes.forEach(function(k){ out[k] = NUC.frescuraDeUmaFonte(bruto[k], agora); });
  return out;
};

})();


/* ---- nucleo/qualidade.js ---- */
/* =======================================================================
   QUALIDADE DOS DADOS — UMA FILA DE TRABALHO, NÃO UM PAINEL

   O objetivo é operacional: zero pendentes bloqueantes. Por isso isto não
   produz métricas nem gráficos; produz uma lista de coisas por resolver,
   cada uma com o que falta, de onde veio e o que a resolve.

   Regra de fundo: uma ambiguidade nunca se resolve à força para o ecrã
   ficar bonito. Um projeto que não se sabe a que cliente pertence aparece
   aqui — não aparece associado ao cliente mais provável.

   Lê apenas o projeto canónico. Não conhece Moloni, Graph nem pastas: o
   que a fonte já concluiu chega em «projeto.health» e é honrado tal como
   vem.
   ======================================================================= */
(function(){
"use strict";

var NUC = window.NUC || (window.NUC = {});

/* O catálogo de exceções. «blocking» quer dizer que enquanto isto estiver
   por resolver há uma decisão que não se pode tomar com confiança. */
/* Uma via urbana sem número não é uma morada completa — e vai assim para o
   requerimento. Mas nem toda a morada tem número: um prédio rústico
   identifica-se pelo lugar, «Monte Só» ou «Vale Juncal», e pedir-lhe um
   número é pedir o que não existe. O que separa os dois casos é a via: quem
   diz «Rua» ou «Avenida» está numa morada urbana e deve o número. */
/* Os estados em que a bola está do nosso lado. É a mesma lista que o Hoje
   usa para decidir de quem se espera trabalho. */
var ACAO_DA_CASA = {"Ação CO.RP":1, "Ação OPERE":1};

var VIA_URBANA = /^\s*(rua|avenida|av\.?|travessa|tv\.?|largo|pra[çc]a|praceta|calçada|cal[çc]ada|beco|alameda|estrada|rotunda|escadinhas)\b/i;
function moradaUrbanaSemNumero(morada){
  var t = String(morada == null ? "" : morada).trim();
  if(!t) return false;
  if(!VIA_URBANA.test(t)) return false;
  /* «n.º 1», «lote 37», «12», «2.º E» — qualquer algarismo depois da via
     conta como identificação da parcela. */
  return !/\d/.test(t.replace(VIA_URBANA, ""));
}

/* Um valor em euros escrito à portuguesa. A mensagem de uma exceção é
   conteúdo, não apresentação: «716,80 €» decide-se, «há um excesso» não. */
function euros(v){
  if(typeof v !== "number" || !isFinite(v)) return "";
  var neg = v < 0;
  var partes = Math.abs(v).toFixed(2).split(".");
  var inteiro = partes[0], grupos = [];
  while(inteiro.length > 3){ grupos.unshift(inteiro.slice(-3)); inteiro = inteiro.slice(0, -3); }
  grupos.unshift(inteiro);
  return (neg ? "-" : "") + grupos.join(".") + "," + partes[1] + " €";
}

var CATALOGO = {
  /* A pasta existe, o trabalho existe, e o processo não. Enquanto não
     houver ficheiro não há identidade, cliente, fase nem morada — e nada
     disso se resolve sem primeiro haver onde escrever. */
  "missing-process": {rotulo:"Inicializar projeto", acao:"inicializar",
    severity:"media", field:null, blocking:false,
    message:"esta pasta ainda não tem processo: nada se pode escrever nela enquanto não for iniciado"},
  "missing-canonical-id": {rotulo:"Atribuir identidade", acao:"identidade", severity:"alta", field:"id", blocking:true,
    message:"este projeto ainda não tem identidade canónica: sem ela não se pode ligar com segurança a propostas, faturação ou tarefas"},
  "ambiguous-client": {rotulo:"Confirmar cliente", acao:"cliente", severity:"alta", field:"clientId", blocking:true,
    message:"o cliente deste projeto está por confirmar"},
  "ambiguous-proposal": {rotulo:"Escolher proposta", acao:"proposta", severity:"alta", field:"finance.fees", blocking:true,
    message:"há mais do que uma proposta plausível para este projeto e nenhuma foi confirmada"},
  "moloni-unmatched": {rotulo:"Associar documentos", acao:"moloni", severity:"alta", field:"finance.invoiced", blocking:true,
    message:"há documentos Moloni por associar: o faturado deste projeto ainda não se pode afirmar"},
  "unconfirmed-proposal": {rotulo:"Confirmar honorários", acao:"honorarios", severity:"alta", field:"finance.fees", blocking:false,
    message:"há uma proposta com um total, mas o documento não diz se é sem IVA nem "
          + "se é só a parte da CO.RP — confirmar antes de contar como honorários"},
  "fees-review": {rotulo:"Rever honorários", acao:"honorarios", severity:"alta", field:"finance.fees", blocking:true,
    message:"já foi faturado mais do que os honorários conhecidos — há honorários a rever"},
  /* A consulta arquiva as propostas de todas as rondas do mesmo trabalho e
     lê-se uma. O total lido é verdadeiro e não é o do trabalho: enquanto o
     resto não estiver escrito, não há «por faturar» que se possa afirmar.
     Não trava o trabalho de arquitetura — trava a conta. */
  "fees-partial": {rotulo:"Completar honorários", acao:"honorarios", severity:"media",
    field:"finance.fees", blocking:false,
    message:"o acordado não está todo lido — a consulta arquiva várias propostas, "
          + "rondas seguintes do mesmo trabalho, e leu-se uma"},
  /* Recebido acima do faturado. A causa pode ser um adiantamento, uma nota
     de crédito, um pagamento associado ao projeto errado ou uma
     regularização — e nenhuma delas se deduz dos dois números. Diz-se o que
     se vê e pede-se que alguém veja; não trava o projeto, porque o trabalho
     de arquitetura não depende disto. */
  "over-received": {rotulo:"Rever recebimentos", acao:"recebimentos",
    severity:"alta", field:"finance.received", blocking:false,
    message:"há mais recebimentos do que faturação neste projeto — rever "
          + "associação, adiantamento ou regularização"},
  /* O estado diz que a bola está do nosso lado e não há nada escrito para
     fazer. Não se inventa a tarefa: pede-se a quem sabe que a escreva. */
  "missing-next-action": {rotulo:"Escrever próxima ação", acao:"proxima-acao",
    severity:"media", field:"nextAction", blocking:false,
    message:"este projeto está em ação da casa e não tem próxima ação definida"},
  /* Escrito, mas a dizer o que já se sabia. «A aguardar cliente» como
     próxima ação de um projeto que está a aguardar cliente não diz o que
     fazer a seguir: diz duas vezes onde se está. No Hoje aparecem lado a
     lado, a mesma frase na coluna do que precisa e na do porquê, e a linha
     ocupa o lugar de trabalho verdadeiro. */
  "next-action-repeats-state": {rotulo:"Escrever próxima ação", acao:"proxima-acao",
    severity:"media", field:"nextAction", blocking:false,
    message:"a próxima ação repete o estado do projeto — não diz o que fazer a seguir"},
  /* Escrito, mas é o nome de uma fase ou de um estado — «Submissão», «Em
     obra». No Hoje ocupava a coluna do que é preciso fazer sem dizer o que
     fazer. Pede-se a frase, como quando falta. */
  "next-action-is-state": {rotulo:"Escrever próxima ação", acao:"proxima-acao",
    severity:"media", field:"nextAction", blocking:false,
    message:"a próxima ação diz onde se está, não o que se faz a seguir"},
  /* Duas linhas de horas para o mesmo nome. Escolher uma seria escolher ao
     acaso; somá-las seria contar duas vezes. */
  "ambiguous-hours": {rotulo:"Resolver horas ambíguas", acao:"horas",
    severity:"media", field:"finance.hours", blocking:false,
    message:"há mais do que uma linha de horas para este nome — as horas "
          + "deste projeto ainda não se podem afirmar"},
  "unknown-phase": {rotulo:"Definir fase", acao:"fase", severity:"media", field:"phase", blocking:false,
    message:"a fase deste projeto não está escrita nem se deduz da evidência"},
  "uncertain-location": {rotulo:"Confirmar localização", acao:"local", severity:"baixa", field:"location", blocking:false,
    message:"a localização deste projeto está por confirmar"},
  "incomplete-location": {rotulo:"Completar morada", acao:"local", severity:"baixa", field:"location", blocking:false,
    message:"a morada tem a via mas não o número de polícia — vai assim para "
          + "o requerimento da câmara"},
  "duplicate": {rotulo:"Resolver duplicado", acao:"duplicado", severity:"alta", field:"canonicalName", blocking:true,
    message:"há mais do que um projeto com esta identidade"},
  "alias-required": {rotulo:"Confirmar associação", acao:"alias", severity:"media", field:"canonicalName", blocking:false,
    message:"esta associação precisa de um alias confirmado para não voltar a ser perguntada"},
  "stale-source": {rotulo:"Atualizar fonte", acao:"fonte", severity:"media", field:"updatedAt", blocking:false,
    message:"a fonte deste projeto não é lida há tempo suficiente para os valores serem de confiança"}
};

function base(tipo){
  return CATALOGO[tipo] || {rotulo:"Resolver", acao:"generico",
                            severity:"media", field:null, blocking:false,
                            message:"há uma exceção de dados por resolver"};
}

/* O que resolve cada exceção, em palavras de quem a vai resolver: «Rever
   honorários», «Escolher proposta», «Associar documentos». Vive aqui, ao lado
   da severidade e do campo, porque estava numa tabela à parte no ecrã da
   qualidade — as mesmas chaves escritas duas vezes — e o «Hoje» não lhe
   chegava: mostrava «dados por resolver» em todas as linhas de qualidade,
   que é o nome do tipo do item e não uma razão. Um leitor com três linhas
   iguais na coluna «Porquê» não sabe qual delas abrir primeiro. */
NUC.acaoDaExcecao = function(tipo){
  var b = base(tipo);
  return {rotulo:b.rotulo || "Resolver", acao:b.acao || "generico"};
};
/* O id da exceção tem de ser estável entre leituras: é por ele que uma
   confirmação humana se lembra do que já foi resolvido. */
function idDe(projeto, tipo){
  return "q:" + (projeto.id || projeto.folderRef || projeto.canonicalName || "sem-identidade") + ":" + tipo;
}
/* Duas frases iguais a menos de maiúsculas, acentos e pontuação. */
function mesmaFrase(a, b){
  function achatar(v){
    return String(v == null ? "" : v).toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  return achatar(a) === achatar(b);
}

function excecao(projeto, tipo, extra){
  var b = base(tipo);
  extra = extra || {};
  var bloqueante = (extra.blocking === undefined) ? b.blocking : extra.blocking;
  return {
    id: idDe(projeto, tipo),
    /* De que projeto fala. Sem isto, «o cliente deste projeto está por
       confirmar» chega ao Hoje sem dizer qual, e quem lê fica a procurar
       em quarenta e seis pastas. Fica «null» quando o projeto ainda não
       tem identidade — que é, precisamente, uma das coisas que esta fila
       existe para acusar. */
    projectId: projeto.id || null,
    projectRef: projeto.folderRef || null,
    type: tipo,
    severity: b.severity,
    field: b.field,
    message: extra.message || b.message,
    candidates: extra.candidates || [],
    sources: extra.sources || [],
    blocking: !!bloqueante
  };
}

NUC.qualidadeDoProjeto = function(projeto){
  if(!projeto) return [];
  var fila = [], vistos = {};
  function juntar(tipo, extra){
    if(vistos[tipo]) return;
    vistos[tipo] = 1;
    fila.push(excecao(projeto, tipo, extra));
  }

  /* Sem processo, uma coisa só: abrir o processo. Tudo o resto que se
     acusaria — identidade, cliente, fase, morada — é consequência disto e
     resolve-se sozinho quando o ficheiro nascer. */
  if((projeto.health || []).indexOf("missing-process") >= 0){
    juntar("missing-process", {sources:["core"], blocking:false});
    return fila;
  }
  var fin = projeto.finance || {};
  /* Um projeto concluído ou suspenso já não tem trabalho vivo: o que lhe
     falta é arrumação de arquivo, não coisa que trave alguém. */
  var fechado = projeto.operationalState === "Concluído"
             || projeto.operationalState === "Suspenso";

  if(!projeto.id) juntar("missing-canonical-id", {sources:["core"]});
  if(!projeto.clientId){
    /* Num projeto fechado, saber quem foi o cliente é arrumação de arquivo
       e não trabalho por fazer. Continua na fila — mas não trava nada, e
       não vai encher o Hoje de quem tem trabalho vivo para despachar. */
    /* Uma exceção que diz «cliente por confirmar» e mais nada obriga a
       abrir o projeto para perceber de que cliente se fala. O nome que a
       consulta dá é a diferença entre uma fila que se despacha e uma lista
       que se ignora. */
    /* A pista já diz de onde vem o nome — da consulta, ou do requerente
       escrito no projeto. Repetir «a consulta diz» aqui dava a origem errada
       em dezassete dos dezoito casos, que são projetos sem consulta e com o
       requerente escrito à mão. Usa-se o que a proveniência afirma. */
    var pista = (projeto.provenance || {}).client || null;
    var nome = pista && String(pista).match(/«([^»]+)»/);
    var porque = pista ? String(pista).replace(/^por associar:\s*/, "") : null;
    juntar("ambiguous-client", {
      sources:["core"],
      blocking: !fechado,
      message: nome
        ? "o cliente deste projeto está por confirmar: " + porque
        : null,
      candidates: nome ? [nome[1]] : []
    });
  }
  /* Um projeto concluído ou suspenso não tem fase corrente: acabaram todas,
     ou pararam. Pedi-la enchia a fila com exceções que ninguém pode
     resolver — e uma fila com ruído é uma fila que se ignora. */
  if(!projeto.phase && !fechado) juntar("unknown-phase", {sources:["core"]});
  /* A morada não decide nada: impede abrir o mapa, não decidir o projeto.
     Enquanto bloqueou, 46 projetos entraram na fila por falta de morada e
     esconderam as exceções que travam mesmo trabalho.

     E na OPERE não se pede de todo. Vendem-se imagens a outros ateliers:
     não há processo na câmara, não há requerimento, não há visita à obra —
     a obra é de quem a projeta. Pedir a morada dos quarenta trabalhos
     enchia a fila com quarenta linhas que ninguém vai preencher e que não
     serviriam para nada; era a fila inteira a dizer ruído. */
  var daOpere = String(projeto.brand || "").toLowerCase() === "opere";
  if(!daOpere){
    if(!projeto.location) juntar("uncertain-location", {sources:["core"], blocking:false});
  }
  if(!daOpere && projeto.location && moradaUrbanaSemNumero(projeto.location))
    juntar("incomplete-location", {sources:["core"], blocking:false});
  /* Faturar acima do acordado mede-se contra o que há para faturar, que
     havendo contrato é o contrato e não a quota da arquitetura. A regra é a
     mesma do «canonico.js» — e é dele que vem, para não voltar a haver duas
     versões dela a discordarem no mesmo ecrã. */
  var faturavel = NUC.baseFaturavel(fin);
  /* Compara-se honorário com honorário: o que na fatura foi despesa
     refaturada não conta deste lado. */
  var faturadoEmHonorarios = (typeof fin.invoicedFees === "number")
    ? fin.invoicedFees : fin.invoiced;
  /* Salvo quando o acordado que se leu é de uma ronda e a consulta arquiva
     mais: aí a faturação não está acima de nada — está acima de uma parte.
     Quem resolve isto não revê faturas, vai ler as outras propostas. */
  /* Quem decide se há honorários a rever é o «canonico.js», ao compor o
     dinheiro: é lá que se sabe do prémio de êxito escrito na proposta, do
     contrato que não é a quota, e do acordado que só se leu por metade.
     Aqui repetia-se a conta sem saber nada disso, e a fila de qualidade
     contradizia a carteira: o Torreão aparecia com «faturado mais do que
     os honorários» — 4.000 € contra 2.800 € — que é exactamente o prémio
     do concurso que se ganhou, e que a carteira já dava por explicado.

     Uma segunda opinião sobre o mesmo número não é uma verificação: é uma
     discrepância à espera de acontecer. Lê-se o que foi decidido. */
  var saudeDita = projeto.health || [];
  if(saudeDita.indexOf("fees-partial") >= 0)
    juntar("fees-partial", {candidates:[faturavel, faturadoEmHonorarios],
                            sources:["propostas"]});
  else if(saudeDita.indexOf("fees-review") >= 0)
    juntar("fees-review", {candidates:[faturavel, faturadoEmHonorarios],
                           sources:["propostas","moloni"]});
  /* «Há mais recebimentos do que faturação» sem o número obriga a abrir o
     projeto para saber se são sete euros ou setecentos. */
  if(typeof fin.overReceived === "number" && fin.overReceived > 0){
    /* Dizer qual documento carrega o excesso poupa abrir as faturas todas:
       na Casa em Pêra de Cima são quatro, e o excesso está inteiro numa. */
    var onde = (projeto.provenance || {}).received || null;
    juntar("over-received", {
      candidates:[fin.invoiced, fin.received], sources:["moloni"],
      message:"recebimentos superiores ao faturado: " + euros(fin.overReceived)
            + (onde ? (" — " + onde) : "")
            + " — rever associação, adiantamento ou regularização"});
  }

  /* Uma proposta ambígua trava enquanto o honorário depender dela. Quando o
     honorário já está escrito — no projeto ou no catálogo do atelier —,
     escolher entre duas propostas não muda número nenhum: o Edifício na
     Ajuda tem 4.250 € de catálogo, 4.250 € faturados e 4.250 € recebidos, e
     estava a travar o Hoje por causa de uma escolha que não altera nada.

     Continua na fila, porque a repartição por fases ainda sai da proposta e
     essa continua por decidir. Deixa é de travar, e diz porquê. Entra antes
     do que vem da fonte para que seja esta a versão que fica. */
  if((projeto.health || []).indexOf("ambiguous-proposal") >= 0 && fin.fees !== null)
    juntar("ambiguous-proposal", {
      sources:["propostas"], blocking:false,
      message:"há mais do que uma proposta plausível para este projeto — o "
            + "honorário não depende dela, já está escrito, mas a repartição "
            + "por fases sai daí"});

  /* A próxima ação que só repete o estado. Compara-se pelo texto achatado:
     «A aguardar câmara» e «A aguardar Câmara» são a mesma frase.

     Só se pede quando a bola está do nosso lado. Um projeto que aguarda o
     cliente, a Câmara ou um terceiro não tem próxima ação nossa a escrever:
     o que falta fazer é a outra pessoa fazê-lo, e pedir ali uma frase é
     pedir trabalho que não existe. Dito pelo Diogo a 2026-09-10. */
  if(projeto.nextAction && projeto.operationalState
     && ACAO_DA_CASA[projeto.operationalState]
     && mesmaFrase(projeto.nextAction, projeto.operationalState))
    juntar("next-action-repeats-state", {sources:["core"], blocking:false});
  /* O mesmo cuidado com o que a casa decidiu a 2026-09-10: só se pede quando
     a bola está do nosso lado. «Em obra» num projeto a aguardar terceiros
     diz de que se está à espera, e fica. */
  else if(projeto.nextAction && ACAO_DA_CASA[projeto.operationalState]
          && typeof NUC.criticaDaProximaAcao === "function"
          && NUC.criticaDaProximaAcao(projeto.nextAction, null))
    juntar("next-action-is-state", {sources:["core"], blocking:false,
      message:"a próxima ação diz «" + projeto.nextAction + "», que é onde se está — "
            + "escrever o que se faz a seguir"});

  /* O que a fonte já concluiu vem em «health» e é honrado tal como veio:
     o Core não repete a leitura para confirmar. */
  (projeto.health || []).forEach(function(h){
    if(typeof h === "string") juntar(h, {sources:["fonte"]});
    else if(h && h.type) juntar(h.type, {message:h.message, candidates:h.candidates, sources:h.sources});
  });
  return fila;
};

/* Uma fila só para toda a carteira: se cada ecrã fizer a sua, voltam a
   existir problemas que só aparecem num sítio. Bloqueantes primeiro, e o
   resto por gravidade — sem cortar nada. */
var PESO = {alta:0, media:1, baixa:2};
/* Nem toda a exceção se resolve mudando um número. «Foi faturado mais do
   que os honorários» pode ser a verdade — as visitas à obra faturam-se e
   não estavam no acordo — e o que falta não é corrigir a conta, é dizer
   porquê. Sem sítio para o dizer, essas ficam na fila para sempre e quem a
   lê aprende a ignorá-la.

   A explicação não muda número nenhum e não apaga a exceção: fica escrita
   ao lado, com quem a escreveu e quando, e a exceção deixa de travar. Se a
   causa mudar, a exceção volta a ser calculada e a explicação continua lá
   para se poder discutir — que é diferente de ter desaparecido. */
NUC.qualidadeDaCarteira = function(projetos, decisoes){
  var fila = [], d = decisoes || {};
  (projetos || []).forEach(function(p){
    NUC.qualidadeDoProjeto(p).forEach(function(i){
      var dec = d[i.id];
      if(dec && (dec.porque || dec.why)){
        i.explained = {why:String(dec.porque || dec.why),
                       by:dec.por || dec.by || null,
                       at:dec.em || dec.at || null};
        i.blocking = false;
      }
      fila.push(i);
    });
  });
  return fila.sort(function(a, b){
    /* O que já tem explicação vai para o fim: continua a poder ler-se, mas
       não é trabalho por fazer. */
    if(!!a.explained !== !!b.explained) return a.explained ? 1 : -1;
    if(a.blocking !== b.blocking) return a.blocking ? -1 : 1;
    var pa = PESO[a.severity], pb = PESO[b.severity];
    if(pa !== pb) return pa - pb;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });
};

})();


/* ---- nucleo/hoje.js ---- */
/* =======================================================================
   HOJE — A FILA DE AÇÃO DO DIA

   Não é um resumo do atelier: é a lista do que exige uma decisão ou um
   gesto hoje. Por isso não entra aqui informação passiva. Um projeto
   suspenso é um facto; não é uma ação. Uma tarefa vencida é uma ação.

   A ordem não é uma heurística escondida: é uma pontuação explícita,
   exposta em «NUC.prioridadeHoje» para poder ser testada isoladamente e
   discutida sem ler o resto do ficheiro.

     vencido ou bloqueante  →  hoje  →  próximo prazo  →  sem prazo

   Cada linha tem de trazer uma ação concreta. Uma linha sem ação é ruído
   e não deve estar aqui.
   ======================================================================= */
(function(){
"use strict";

var NUC = window.NUC || (window.NUC = {});

/* Os degraus da fila, com folga entre eles para o desempate por prazo não
   conseguir empurrar um item para outro degrau. */
var GRAU = {bloqueante:4000, vencido:3000, hoje:2000, futuro:1000, semPrazo:0};

/* Um número em euros escrito à portuguesa. O Core não desenha, mas o texto
   de um alerta é conteúdo, não apresentação: «faturar 1.475 €» decide-se;
   «faturar» não. */
function euros(v){
  if(typeof v !== "number" || !isFinite(v)) return "";
  var inteiro = Math.round(v);
  var texto = String(Math.abs(inteiro));
  var partes = [];
  while(texto.length > 3){
    partes.unshift(texto.slice(-3));
    texto = texto.slice(0, -3);
  }
  partes.unshift(texto);
  return (inteiro < 0 ? "-" : "") + partes.join(".") + " €";
}

function dia(v){
  var m = String(v == null ? "" : v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (m[1] + "-" + m[2] + "-" + m[3]) : null;
}
function dias(a, b){
  a = dia(a); b = dia(b);
  if(!a || !b) return null;
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}

/* A pontuação de um item. Quanto mais alto, mais acima na fila. Dentro do
   mesmo degrau, o prazo mais próximo ganha. */
NUC.prioridadeHoje = function(item, agora){
  item = item || {};
  if(item.blocking) return GRAU.bloqueante;
  var prazo = dia(item.dueAt);
  if(!prazo) return GRAU.semPrazo;
  var d = dias(agora, prazo);
  if(d === null) return GRAU.semPrazo;
  if(d < 0) return GRAU.vencido + Math.min(900, -d);
  if(d === 0) return GRAU.hoje;
  return GRAU.futuro + Math.max(0, 900 - d);
};

/* De que lado está a bola. O Hoje lia-se como uma lista só, com uma fatura
   por emitir ao lado de uma espera de três semanas pelo mesmo peso: três
   perguntas diferentes — o que tenho eu de fazer, de quem estou à espera, e
   que dinheiro está parado — numa ordem que não respondia a nenhuma. */
var GRUPO = {task:"casa", meeting:"casa", quality:"casa",
             billing:"dinheiro", collection:"dinheiro",
             /* Uma fonte velha é trabalho da casa: quem exporta o SAF-T
                somos nós, e não há terceiro de quem esperar. */
             "source-stale":"casa"};
function grupoDe(dados){
  if(dados.group) return dados.group;
  /* Com verbo, é ele que diz de que lado está a bola: «Pedir — orçamentos»
     é trabalho da casa mesmo com o projeto «a aguardar terceiros», e
     «Aguardar — parecer» é espera mesmo em «Ação CO.RP». Sem isto a Lagoa
     de Albufeira dizia «Pedir» em «À espera de outros» (Diogo, 2026-12-23).
     O estado continua a ver-se na linha, ao lado. */
  if(dados.type === "next-action"){
    var s = (typeof NUC.separarProximaAcao === "function") ? NUC.separarProximaAcao(dados.title) : null;
    if(s && s.verbo) return s.verbo === "Aguardar" ? "espera" : "casa";
    return ACAO_DA_CASA[dados.reason] ? "casa" : "espera";
  }
  return GRUPO[dados.type] || "casa";
}

function item(dados){
  var feito = {
    id: dados.id,
    type: dados.type,
    projectId: dados.projectId || null,
    /* A pasta, para quando não há identidade canónica. Um item que diz
       «este projeto não tem identidade» não pode ser nomeado pela
       identidade: é um círculo, e o ecrã ficava com uma fila de linhas
       iguais, todas sem dizer de quem falavam. A exceção sabe a pasta —
       basta não a deitar fora a caminho daqui. */
    projectRef: dados.projectRef || null,
    clientId: dados.clientId || null,
    title: dados.title,
    reason: dados.reason || null,
    dueAt: dados.dueAt || null,
    priority: 0,
    action: dados.action || null,
    /* Acrescentados depois da forma original, no fim, para quem já lia os
       dez campos continuar a ler os mesmos. */
    group: grupoDe(dados),
    /* Há quantos dias está assim. «A aguardar terceiros» sem «há 23 dias»
       não deixa decidir se é altura de insistir. */
    waitingDays: (typeof dados.waitingDays === "number") ? dados.waitingDays : null,
    /* A marca do trabalho, para o Hoje das duas marcas as poder juntar sem
       voltar a procurar cada projeto. */
    brand: dados.brand || null,
    /* De onde vem o prazo, quando é calculado — o prazo de uma entrega sai
       das semanas da proposta, e quem o lê tem de poder saber isso. */
    dueSource: dados.dueSource || null
  };
  /* O valor deste item, só quando não é o total que falta no projeto: a
     forma dos outros fica como estava. */
  if(typeof dados.amount === "number") feito.amount = dados.amount;
  return feito;
}
/* «Visitar — Obra concluída, a 30-12»: a data escrita no fim da ação é o
   prazo dela. Sem ano, é o que a deixa mais perto de hoje; impossível, ou
   sem «hoje», a frase fica como está. */
NUC.dataNaAcao = function(texto, agora){
  var m = String(texto || "").match(/^(.*\S?),\s+a\s+(\d{1,2})[-\/](\d{1,2})(?:[-\/](\d{4}))?\s*$/);
  if(!m) return null;
  var hoje = agora ? new Date(agora).getTime() : NaN;
  if(!m[4] && isNaN(hoje)) return null;
  var melhor = null, dist = Infinity;
  var anos = m[4] ? [+m[4]] : [-1, 0, 1].map(function(d){ return new Date(hoje).getUTCFullYear() + d; });
  anos.forEach(function(ano){
    var t = Date.UTC(ano, +m[3] - 1, +m[2], 12), d = new Date(t);
    if(d.getUTCMonth() !== +m[3] - 1 || d.getUTCDate() !== +m[2]) return;
    var longe = m[4] ? 0 : Math.abs(t - hoje);
    if(longe < dist){ dist = longe; melhor = d.toISOString().slice(0, 10); }
  });
  return melhor ? {titulo:m[1].trim(), data:melhor} : null;
};
function projetoDe(projetos, id){
  var achado = null;
  (projetos || []).forEach(function(p){ if(!achado && p && p.id === id) achado = p; });
  return achado;
}

/* «A aguardar Câmara» por baixo de «Aguardar — parecer da RAN», no grupo «À
   espera de outros», dizia a mesma espera três vezes (Diogo, 2026-12-23).
   Quando o verbo já é aguardar, a razão cala-se; com outro verbo — «Cobrar
   resposta» — fica só de quem se espera, se o título não o disser. */
NUC.esperaSemRepetir = function(razao, titulo){
  var m = String(razao || "").match(/^A aguardar (.+)$/);
  if(!m) return String(razao || "");
  if(/^\s*aguardar\b/i.test(String(titulo || ""))) return "";
  if(String(titulo || "").toLowerCase().indexOf(m[1].toLowerCase()) >= 0) return "";
  return m[1].charAt(0).toUpperCase() + m[1].slice(1);
};

/* Sessenta dias à espera de outros é um projeto parado (Diogo, 2026-12-23):
   já não é espera, é altura de insistir. Um suspenso não conta — parou por
   decisão —, e o que é da casa tem o seu lugar em «Para fazer». */
NUC.DIAS_PARADO = 60;
NUC.DIAS_COBRAR = 30;
/* Uma obra a correr demora meses: esperar pelo fim dela não é estar parado
   (Diogo, 2026-12-24). */
var ESPERA_DE_OBRA = /\b(conclus[aã]o|fim|final) d[ae]s? obras?\b/i;
NUC.esperaDeObra = function(texto){ return ESPERA_DE_OBRA.test(String(texto || "")); };
NUC.itemParado = function(i){
  return !!(i && !ESPERA_DE_OBRA.test(String(i.title || "")) && i.group === "espera" && typeof i.waitingDays === "number" && i.waitingDays >= NUC.DIAS_PARADO);
};

/* Um estado operacional só entra quando há alguma coisa por fazer com ele.
   «Suspenso» é uma decisão já tomada; «A aguardar cliente» com uma próxima
   ação escrita é trabalho por dar. */
var ESPERA = {"A aguardar cliente":1, "A aguardar Câmara":1, "A aguardar terceiros":1,
              "Ação CO.RP":1, "Ação OPERE":1};

/* Os estados em que a bola está do nosso lado. Neles, uma próxima ação
   vazia não é um projeto parado por decisão: é uma decisão que falta
   tomar. */
var ACAO_DA_CASA = {"Ação CO.RP":1, "Ação OPERE":1};

NUC.itensDeHoje = function(dados){
  dados = dados || {};
  var agora = dados.now || null;
  var projetos = dados.projects || [];
  var fila = [];

  (dados.tasks || []).forEach(function(t){
    /* O vocabulário do núcleo é «aberta / feita / dispensada»; «concluida»
       é o que o telemóvel escrevia. Aceitam-se os dois — o que não se pode
       é pôr no Hoje uma tarefa que alguém já fechou. */
    if(!t || t.completedAt) return;
    if(t.status && t.status !== "aberta") return;
    var p = projetoDe(projetos, t.projectId);
    /* O porquê não repete o nome do projeto: o projeto já tem coluna, e a
       linha ficava a dizer «Edificio Norte no Campus Alameda IST» duas
       vezes seguidas. A coluna do porquê existe para dizer o que a
       primeira não diz; sem nada a acrescentar, fica vazia. */
    fila.push(item({id:t.id, type:"task", projectId:t.projectId || null,
      clientId:(p && p.clientId) || t.clientId || null, title:t.title,
      reason:null, dueAt:t.dueAt || null, brand:(p && p.brand) || null,
      /* Uma tarefa escrita «Aguardar» é uma espera: ficava em «Da casa»,
         entre as coisas que temos nós de fazer, a pedir uma ação que não
         há. Só o verbo no princípio decide; o resto do título não. */
      group:/^\s*(aguardar|esperar|à espera)\b/i.test(String(t.title || "")) ? "espera" : null,
      action:"abrir-tarefa"}));
  });

  (dados.meetings || []).forEach(function(m){
    if(!m) return;
    var quando = dia(m.startsAt || m.start || m.dueAt);
    if(!quando || dias(agora, quando) !== 0) return;
    var p = projetoDe(projetos, m.projectId);
    fila.push(item({id:m.id, type:"meeting", projectId:m.projectId || null,
      clientId:(p && p.clientId) || null, title:m.title,
      reason:(p && p.name) || "reunião de hoje", dueAt:quando, brand:(p && p.brand) || null,
      action:"abrir-reuniao"}));
  });

  (dados.quality || []).forEach(function(q){
    if(!q || !q.blocking) return;
    var pq = projetoDe(projetos, q.projectId);
    fila.push(item({id:q.id, type:"quality", projectId:q.projectId || null,
      projectRef:q.projectRef || null, brand:(pq && pq.brand) || null,
      title:q.message, reason:q.type, dueAt:null, action:"resolver-qualidade"}));
    fila[fila.length - 1].blocking = true;
  });

  /* ---------- alertas que a evidência sustenta sozinha -------------------
     Um alerta inventado é pior do que nenhum: ensina a ignorar a lista. Por
     isso só entram dois, e ambos com prova.

     O primeiro é da OPERE: um trabalho entregue com saldo por faturar é
     dinheiro em cima da mesa, e o ciclo da OPERE é curto o suficiente para
     isso ser sempre uma ação. Num projeto CO.RP a meio, um saldo por faturar
     é o estado normal — e alertar sobre ele encheria o Hoje todos os dias.

     O segundo vem do Moloni: uma fatura em aberto há muito tempo. Sem a
     fonte a dizer que está vencida, não se inventa cobrança nenhuma. */
  projetos.forEach(function(p){
    if(!p) return;
    var f = p.finance || {};
    var concluido = (p.progress === 100) || (p.operationalState === "Concluído");
    if(concluido && typeof f.toInvoice === "number" && f.toInvoice > 0){
      fila.push(item({id:"faturar:" + p.id, type:"billing", projectId:p.id,
        clientId:p.clientId || null,
        title:"Faturar o que falta: " + euros(f.toInvoice),
        reason:"trabalho concluído com saldo por faturar",
        brand:p.brand || null, dueAt:null, action:"faturar"}));
    }
    /* Uma fase que acabou deixa a sua parcela por faturar. O trabalho
       concluído já pede o total acima; os dois juntos seriam a mesma conta
       duas vezes. */
    var parcela = f.phaseDue || null;
    if(!concluido && parcela && parcela.valor > 0 && p.operationalState !== "Suspenso"){
      fila.push(item({id:"faturar-fase:" + p.id, type:"billing", projectId:p.id,
        clientId:p.clientId || null, projectRef:p.folderRef || null,
        title:"Faturar " + (/^[A-Z]{2}/.test(String(parcela.rotulo)) ? parcela.rotulo : String(parcela.rotulo).toLowerCase()) + ": " + euros(parcela.valor),
        reason:"fase terminada" + (parcela.padrao ? " · valor pelo padrão da casa" : ""),
        amount:parcela.valor, brand:p.brand || null, dueAt:null, action:"faturar"}));
    }
    /* O prazo da câmara passado sem decisão é uma ação: ou se reclama, ou
       se invoca o deferimento tácito. Estava escrito no Resumo do projeto e
       não aparecia no único ecrã onde se decide o dia. */
    var mun = p.municipal || null;
    if(mun && mun.expirado){
      fila.push(item({id:"camara:" + p.id, type:"deadline", projectId:p.id,
        projectRef:p.folderRef || null, clientId:p.clientId || null,
        title:"Prazo da câmara passado: " + mun.que
              + (mun.numero ? (" · proc. " + mun.numero) : ""),
        reason:"terminou a " + mun.limite + ", há " + Math.abs(mun.faltam) + " dia(s) — "
               + "pode haver deferimento tácito",
        brand:p.brand || null, dueAt:null, action:"abrir-projeto"}));
      fila[fila.length - 1].blocking = true;
    }else if(mun && typeof mun.faltam === "number" && mun.faltam >= 0 && mun.faltam <= 5){
      /* Os últimos dias do prazo. Fora do Hoje, o prazo só aparecia no dia
         seguinte ao fim, já passado: o Rogil chegou ao último dia da
         decisão do PIP sem uma linha a dizê-lo. A bola é da câmara, e por
         isso fica nas esperas; um prazo longe continua fora. A régua é a
         do «urgente» de CAM.prazo (cinco dias). */
      var lim = String(mun.limite || "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
      fila.push(item({id:"camara:" + p.id, type:"deadline", projectId:p.id,
        projectRef:p.folderRef || null, clientId:p.clientId || null,
        title:"Prazo da câmara: " + mun.que
              + (mun.numero ? (" · proc. " + mun.numero) : ""),
        reason:(mun.faltam === 0 ? "termina hoje" : ("termina a " + mun.limite
               + ", faltam " + mun.faltam + " dia(s)")),
        dueAt:lim ? (lim[3] + "-" + lim[2] + "-" + lim[1]) : null,
        group:"espera", brand:p.brand || null, action:"abrir-projeto"}));
    }
    /* As faturas em aberto há 30 dias ou mais (Diogo, 2026-12-29). O aviso
       esperava um campo que ninguém escrevia, e o Hoje dizia «nada por
       cobrar» com faturas por receber. Uma linha por projeto. */
    var velhas = (Array.isArray(f.openInvoices) ? f.openInvoices : []).filter(function(x){
      return x && x.valor > 0 && dias(x.data, agora) >= NUC.DIAS_COBRAR; });
    if(velhas.length){
      fila.push(item({id:"cobrar:" + p.id, type:"collection", projectId:p.id,
        clientId:p.clientId || null, projectRef:p.folderRef || null,
        title:"Cobrar " + (velhas.length === 1 ? (velhas[0].documento || "fatura") : velhas.length + " faturas")
              + ": " + euros(velhas.reduce(function(s, x){ return s + x.valor; }, 0)),
        reason:(velhas.length === 1 ? "em aberto há " : "a mais antiga há ") + dias(velhas[0].data, agora) + " dias",
        amount:velhas.reduce(function(s, x){ return s + x.valor; }, 0),
        brand:p.brand || null, dueAt:null, action:"cobrar"}));
      return;
    }
    var aberta = p.overdueInvoice || null;
    if(aberta && (aberta.dias === undefined || aberta.dias === null || aberta.dias > 0)){
      fila.push(item({id:"cobrar:" + p.id, type:"collection", projectId:p.id,
        clientId:p.clientId || null,
        title:"Cobrar " + (aberta.documento || "fatura em aberto")
              + (typeof aberta.dias === "number" ? " · " + aberta.dias + " dias" : "")
              + (typeof aberta.valor === "number" ? " · " + euros(aberta.valor) : ""),
        reason:"fatura em aberto no Moloni", brand:p.brand || null,
        dueAt:aberta.data || null, action:"cobrar"}));
    }
  });

  /* ---------- uma fonte que envelheceu sozinha ----------------------------
     O SAF-T do Moloni acaba no dia em que alguém o exportou, e quem o exporta
     é uma pessoa. Entre o ficheiro de agosto e o fim de setembro a app
     mostrou dinheiro de um mês antes sem nada a dizê-lo — e a leitura já
     automática não resolve isso: um ficheiro que ninguém exporta não tem
     como entrar.

     Uma linha só, quando a régua da casa diz que a fonte está velha, e com a
     data à vista. Não bloqueia nada: os números continuam a valer, só não são
     de hoje. */
  var fonteDoDinheiro = (dados.sources || {}).finance || null;
  /* O SAF-T é mensal: a faturação até ao fim do mês passado é a mais nova
     que pode haver. A 18-12-2026, com novembro lido, o Hoje pedia o SAF-T
     de dezembro, que ainda não existe. Decidido pelo atelier nesse dia: só
     se pede quando falta o mês que já acabou. */
  var fimDoMesPassado = (function(){
    var d = agora ? new Date(agora) : new Date();
    if(isNaN(d.getTime())) return null;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0)).toISOString().slice(0, 10);
  })();
  var mesFechadoLido = !!(fonteDoDinheiro && fimDoMesPassado && fonteDoDinheiro.sourceThrough
                          && String(fonteDoDinheiro.sourceThrough).slice(0, 10) >= fimDoMesPassado);
  if(fonteDoDinheiro && fonteDoDinheiro.status === "stale" && !mesFechadoLido){
    /* «dias» é uma função deste módulo: um «var dias» aqui apagava-a em
       toda a função, e as reuniões de hoje deixavam de ser reconhecidas. */
    var idade = (typeof fonteDoDinheiro.ageDays === "number")
      ? fonteDoDinheiro.ageDays : null;
    fila.push(item({id:"fonte:finance", type:"source-stale",
      title:"Exportar o SAF-T do Moloni",
      reason:(fonteDoDinheiro.sourceThrough
                ? ("a faturação vai até " + fonteDoDinheiro.sourceThrough)
                : "a faturação não diz até que dia vai")
             + (idade !== null ? (", há " + idade + " dia(s)") : ""),
      dueAt:null, action:"abrir-financeiro"}));
  }

  /* ---------- a próxima ação, e a que falta -------------------------------
     Um projeto em «Ação CO.RP» com a próxima ação vazia era saltado aqui: a
     condição pedia uma ação escrita, e sem ela a linha não existia. O
     projeto continuava com a bola do nosso lado e desaparecia do único ecrã
     onde isso se vê — trabalho real, escondido por um campo em branco.

     Passa a entrar, dizendo o que é: falta decidir o que fazer. A tarefa
     não se inventa. Escrever aqui um «Continuar o licenciamento» seria pôr
     na boca do atelier uma decisão que ninguém tomou, e a fila deixaria de
     se distinguir de uma lista de palpites. */
  projetos.forEach(function(p){
    if(!p || !ESPERA[p.operationalState]) return;
    var espera = (typeof p.waitingDays === "number") ? p.waitingDays : null;
    /* O estado tem data marcada para a frente: o Príncipe Real só começa em
       janeiro, e até lá não há nada a fazer com ele (Diogo, 2026-12-24). */
    var comeca = dia(p.waitingSince), falta = comeca ? dias(agora, comeca) : null;
    if(falta !== null && falta > 0) return;
    /* Uma próxima ação da casa que é o nome de uma fase ou de um estado —
       «Submissão» — não é uma ação: conta como por escrever, e diz-se o que
       lá está. Nos projetos à espera de terceiros fica como veio: diz de que
       se espera, e a casa decidiu a 2026-09-10 não pedir ali frase nenhuma. */
    var eEstado = !!(p.nextAction && ACAO_DA_CASA[p.operationalState]
      && typeof NUC.criticaDaProximaAcao === "function"
      && NUC.criticaDaProximaAcao(p.nextAction, null));
    if(p.nextAction && !eEstado){
      /* Uma entrega tem o prazo que a proposta lhe deu, contado desde o
         início da fase. Só «Entregar»: o prazo é da fase, e «Pedir
         orçamentos» não é a entrega dela. */
      var escrita = NUC.dataNaAcao(p.nextAction, agora);
      /* a data escrita por alguém vale mais do que a conta */
      var prazo = escrita ? escrita.data
        : (/^\s*entregar\b/i.test(p.nextAction) && p.delivery && p.delivery.limite)
          ? p.delivery.limite : null;
      fila.push(item({id:"acao:" + p.id, type:"next-action", projectId:p.id,
        projectRef:p.folderRef || null, brand:p.brand || null, waitingDays:espera,
        clientId:p.clientId || null, title:escrita ? escrita.titulo : p.nextAction, reason:p.operationalState,
        dueAt:prazo, dueSource:escrita ? "escrito na próxima ação" : (prazo ? (p.delivery.fonte || null) : null),
        action:"abrir-projeto"}));
      return;
    }
    if(!ACAO_DA_CASA[p.operationalState]) return;
    fila.push(item({id:"acao:" + p.id, type:"next-action", projectId:p.id,
      projectRef:p.folderRef || null, brand:p.brand || null, waitingDays:espera,
      group:"casa",
      clientId:p.clientId || null,
      title:eEstado ? "Escrever próxima ação" : (p.operationalState + " por definir"),
      /* O nome do projeto já está na coluna ao lado: repeti-lo aqui escrevia
         «Rua das Quintas · Rua das Quintas» e gastava a coluna que devia
         dizer o que resolve a linha. Diz-se isso, no mesmo vocabulário da
         fila de qualidade — «Escrever próxima ação». */
      reason:eEstado
        ? ("diz «" + p.nextAction + "», que é onde se está")
        : ((typeof NUC.acaoDaExcecao === "function")
            ? NUC.acaoDaExcecao("missing-next-action").rotulo
            : "Escrever próxima ação"),
      dueAt:null, action:"definir-proxima-acao"}));
  });

  fila.forEach(function(i){ i.priority = NUC.prioridadeHoje(i, agora); });
  fila.sort(function(a, b){
    if(a.priority !== b.priority) return b.priority - a.priority;
    /* No mesmo degrau, o que espera há mais tempo vem primeiro: sem prazo
       nenhum, é a única medida de quanto já custou esperar. */
    var wa = (typeof a.waitingDays === "number") ? a.waitingDays : -1;
    var wb = (typeof b.waitingDays === "number") ? b.waitingDays : -1;
    if(wa !== wb) return wb - wa;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });
  /* «blocking» serviu para pontuar; o contrato do item não o inclui. */
  fila.forEach(function(i){ delete i.blocking; });
  return fila;
};

/* Uma linha por projeto, não uma por tarefa. A revisão automática das peças
   do PIP abriu dez tarefas na Quinta do Pereiro II e nas Casas no Rogil, e o
   Hoje ficou com dez linhas de pormenor técnico onde o atelier queria ler
   «Quinta do Pereiro II: avançar com as especialidades» (17-12-2026).

   É uma maneira de mostrar, não outra fila: «itensDeHoje» continua a dar uma
   linha por tarefa, com o prazo de cada uma, e é isso que o retrato publica.
   Aqui as tarefas de um projeto contam-se: com uma próxima ação, juntam-se a
   ela; sem ela, ficam numa linha com a conta. Uma tarefa sozinha fica como
   estava, e uma tarefa com prazo também. Não se muda nenhum item recebido — devolve-se outra lista. */
NUC.hojePorProjeto = function(fila, projetos){
  fila = (fila || []).slice();
  var tarefasPorProjeto = {};
  fila.forEach(function(i){
    /* Uma tarefa com prazo é um compromisso com dia: fica à vista, sozinha. */
    if(i && i.type === "task" && i.projectId && i.group !== "espera" && !i.dueAt)
      (tarefasPorProjeto[i.projectId] = tarefasPorProjeto[i.projectId] || []).push(i);
  });
  Object.keys(tarefasPorProjeto).forEach(function(pid){
    var ts = tarefasPorProjeto[pid];
    var n = -1;
    fila.forEach(function(i, k){ if(n < 0 && i.type === "next-action" && i.projectId === pid) n = k; });
    if(n < 0 && ts.length < 2) return;
    var conta = ts.length + (ts.length === 1 ? " tarefa por fechar" : " tarefas por fechar");
    var primeira = fila.indexOf(ts[0]);
    fila = fila.filter(function(i){ return ts.indexOf(i) < 0; });
    if(n >= 0){
      var k = fila.findIndex(function(i){ return i.type === "next-action" && i.projectId === pid; });
      var acao = Object.assign({}, fila[k]);
      acao.reason = ACAO_DA_CASA[acao.reason] ? conta : ((acao.reason ? acao.reason + " · " : "") + conta);
      fila[k] = acao;
      return;
    }
    var p = projetoDe(projetos, pid);
    var junto = item({id:"tarefas:" + pid, type:"task", projectId:pid,
      projectRef:(p && p.folderRef) || ts[0].projectRef || null, clientId:ts[0].clientId,
      brand:ts[0].brand, title:conta.charAt(0).toUpperCase() + conta.slice(1),
      reason:(p && p.operationalState) || null, dueAt:null, action:"abrir-projeto"});
    junto.priority = Math.max.apply(null, ts.map(function(t){ return t.priority || 0; }));
    fila.splice(Math.min(primeira, fila.length), 0, junto);
  });
  return fila;
};

})();


/* ---- nucleo/fases.js ---- */
/* =======================================================================
   AS FASES DO TRABALHO — ONDE É QUE ISTO ESTÁ

   A app sabe dizer o que está errado num processo e quanto tempo levou.
   Não sabia dizer a coisa que se pergunta primeiro: em que ponto do
   trabalho é que ele está. Sem isso, os outros números não se lêem — 180
   horas num estudo prévio é um problema, 180 horas num projeto de
   execução é normal, e o mesmo número não distingue os dois casos.

   Duas coisas que se confundem e aqui não se misturam:

     FASE     um pedaço do trabalho do atelier — estudo prévio, projeto
              de execução. É nossa, e é por ela que se factura.
     ETAPA    um prazo do procedimento na câmara — saneamento, decisão,
              alvará. É de «gestao.js», corre no calendário e não depende
              de nós.

   As duas linhas da casa têm ciclos diferentes e não se comparam: a CORP
   faz projeto de arquitetura, a OPERE faz imagens para outros ateliers e
   o seu trabalho vai de orçamento a imagens finais. O projeto declara a
   linha e herda o ciclo.

   A fase deduz-se do que já existe — documentos gerados, versões
   submetidas, entrada na câmara — e quem a escrever à mão manda sobre a
   dedução, como em todo o resto do núcleo. Não havendo evidência
   nenhuma, a fase é «desconhecida»: não saber não é estar no princípio.

   Limite que se declara em vez de se disfarçar: a evidência que a app tem
   só chega até ao licenciamento. Projeto de execução e assistência à obra
   não deixam rasto nenhum nestes dados, e por isso **só existem escritos
   à mão**. Deduzi-los seria adivinhar.
   ======================================================================= */
(function(){
"use strict";

var NUC = window.NUC || (window.NUC = {});

/* ---------- os dois ciclos ----------------------------------------------
   As percentagens são a repartição de honorários por fase, e são um ponto
   de partida — cada projeto pode escrever as suas. Somam 100 em cada
   linha. As duas primeiras da OPERE valem zero por serem anteriores ao
   trabalho: aparecem na cronologia, não no dinheiro. */
NUC.LINHAS = {
  corp: {
    chave:"corp", rotulo:"CORP · arquitetura",
    fases:[
      {id:"estudo-previo",       rotulo:"Estudo prévio",       percentagem:null},
      {id:"pip",                 rotulo:"PIP",                 percentagem:null, opcional:true},
      {id:"licenciamento",       rotulo:"Licenciamento",       percentagem:null},
      {id:"execucao",            rotulo:"Execução",            percentagem:null},
      {id:"assistencia-tecnica", rotulo:"Assistência técnica", percentagem:null}
    ]
  },
  opere: {
    chave:"opere", rotulo:"OPERE · visualização",
    fases:[
      {id:"consulta",            rotulo:"Consulta",               percentagem:null},
      {id:"adjudicado",          rotulo:"Adjudicado",             percentagem:null},
      {id:"producao",            rotulo:"Produção",               percentagem:null},
      {id:"entregue-concluido",  rotulo:"Entregue / Concluído",  percentagem:null}
    ]
  }
};

/* ids antigos continuam legíveis sem reescrever ficheiros existentes.
   «obra» é apenas o antigo nome da assistência técnica. «projeto-base»
   não é convertido em PIP: são conceitos diferentes e adivinhar seria
   alterar o sentido de um registo histórico. */
var FASES_LEGADO_CORP = {
  "projeto-base": {id:"projeto-base", rotulo:"Projeto base (legado)", percentagem:null, legado:true},
  "obra": {id:"assistencia-tecnica", rotulo:"Assistência técnica", percentagem:null, legado:true}
};
/* O ciclo OPERE antigo descrevia entregáveis internos (Draft 1, Draft 2,
   Comentários...) e ainda repartia honorários. A gestão passou a precisar
   de quatro estados de trabalho, independentes dos termos de pagamento.
   Os ids antigos continuam legíveis, sem reescrever ficheiros existentes. */
var FASES_LEGADO_OPERE = {
  "orcamento":"consulta",
  "proposta":"consulta",
  "testes":"producao",
  "draft1":"producao",
  "draft2":"producao",
  "comentarios":"producao",
  "finais":"entregue-concluido"
};
function idFaseLegivel(linha, id){
  var l=flat(linha);
  if(l === "corp") return id === "obra" ? "assistencia-tecnica" : id;
  if(l === "opere" && FASES_LEGADO_OPERE[id]) return FASES_LEGADO_OPERE[id];
  return id;
}

/* ---------- datas -------------------------------------------------------
   Uma data aqui é sempre «2026-08-04»: é assim que o HoursTracker as
   escreve e é a única forma que se pode comparar com «<». Aceita-se
   também a que o atelier escreve à mão, 04-08-2026. O que não for data
   não vira data nenhuma. */
function dia(v){
  if(v instanceof Date) return isNaN(v.getTime()) ? null : iso(v);
  var s = String(v == null ? "" : v).trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m) return m[1] + "-" + m[2] + "-" + m[3];
  m = s.match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/);
  if(m) return m[3] + "-" + m[2] + "-" + m[1];
  return null;
}
function iso(d){
  return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2)
       + "-" + ("0" + d.getDate()).slice(-2);
}
function hoje(){ return iso(new Date()); }
function flat(s){
  return String(s == null ? "" : s).toLowerCase().normalize("NFD")
    .replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}
function cent(v){ return (v === null || v === undefined) ? null : Math.round(v * 100) / 100; }

/* ---------- a linha de negócio ------------------------------------------ */
NUC.linhaDoProjeto = function(proj){
  var escrita = proj ? NUC.valor(proj, "procedimento.linha") : null;
  var k = flat(escrita);
  if(NUC.LINHAS[k]) return {linha:k, origem:"manual", porque:"escrita no projeto"};
  /* um procedimento municipal é trabalho de arquitetura: a OPERE não os
     tem, porque quem submete é o atelier que lhe compra as imagens */
  if(proj && proj.externos && flat(proj.externos.empresa) === "opere")
    return {linha:"opere", origem:"deduzida", porque:"o ficheiro pertence à empresa OPERE"};
  if(proj && NUC.valor(proj, "procedimento.tipo"))
    return {linha:"corp", origem:"deduzida", porque:"tem procedimento municipal"};
  return {linha:"corp", origem:"padrao",
          porque:"sem indicação: assume-se a linha de arquitetura"};
};

NUC.fasesDaLinha = function(linha){
  var d = NUC.LINHAS[flat(linha)] || NUC.LINHAS.corp;
  return d.fases.map(function(f){
    return {id:f.id, rotulo:f.rotulo, percentagem:f.percentagem, opcional:!!f.opcional};
  });
};

/* A repartição padrão da CO.RP fecha os projetos antigos que não têm uma
   proposta repartida. Não substitui uma percentagem escrita: é fallback e
   leva a sua origem consigo para o ecrã poder dizer de onde veio. */
function projetoTemPip(proj){
  if(!proj) return false;
  var tipo = flat(NUC.valor(proj, "procedimento.tipo"));
  if(/\bpip\b|pedido de informacao previa/.test(tipo)) return true;
  if(NUC.valor(proj, "procedimento.fase") === "pip") return true;
  if((proj.fases || []).some(function(f){ return f && idFaseLegivel("corp", f.fase) === "pip"; })) return true;
  var prop = proj.externos && proj.externos.proposta;
  if(prop && Array.isArray(prop.fases) && prop.fases.length === 5) return true;
  return (proj.documentos || []).some(function(d){
    return /\bpip\b|pedido de informacao previa/.test(flat((d && d.chave || "") + " " + (d && d.titulo || "")));
  });
}
NUC.percentagensPadraoCorp = function(proj){
  return projetoTemPip(proj)
    ? {"estudo-previo":15,"pip":10,"licenciamento":25,"execucao":40,"assistencia-tecnica":10}
    : {"estudo-previo":20,"pip":0,"licenciamento":30,"execucao":40,"assistencia-tecnica":10};
};

/* as fases deste projeto, primeiro com a repartição explícita e, só quando
   ela falta na CO.RP, com o padrão da casa aprovado para esse ciclo */
NUC.fasesDoProjeto = function(proj){
  var l = NUC.linhaDoProjeto(proj);
  var fases = NUC.fasesDaLinha(l.linha);
  var suas = proj ? NUC.valor(proj, "custos.percentagensPorFase") : null;
  var origem = null;
  if(suas && typeof suas === "object"){
    var reg = (typeof NUC.ler === "function") ? NUC.ler(proj, "custos.percentagensPorFase") : null;
    origem = reg && reg.fonte ? reg.fonte : "projeto";
  }else if(l.linha === "corp"){
    suas = NUC.percentagensPadraoCorp(proj);
    origem = "padrão CO.RP";
  }
  if(suas && typeof suas === "object")
    fases.forEach(function(f){
      var v = suas[f.id];
      if(typeof v === "number" && isFinite(v)){
        f.percentagem = v;
        f.origemPercentagem = origem;
      }
    });
  return fases;
};

/* O id canónico de uma fase, com os nomes antigos traduzidos.

   «obra» é o nome antigo da assistência técnica, e o Atelier sabe-o. A PWA
   não — e mostrava «Obra» no mesmo projeto onde o Atelier mostrava
   «Assistência técnica». Duas apps, o mesmo projeto, duas fases. Guardar o
   id cru numa projeção que se chama canónica era o defeito: o alias resolve-
   se uma vez, aqui, e o que viaja já é o nome de agora.

   Uma fase que não se conhece não se inventa: sai como entrou, para ser
   vista e corrigida em vez de virar outra coisa em silêncio. */
NUC.idDaFaseCanonica = function(linha, id){
  if(!id) return null;
  return idFaseLegivel(linha, id);
};

NUC.faseDaLinha = function(linha, id){
  var legivel = idFaseLegivel(linha, id);
  var f = NUC.fasesDaLinha(linha).filter(function(x){ return x.id === legivel; })[0] || null;
  if(f) return f;
  if(flat(linha) === "corp" && FASES_LEGADO_CORP[id])
    return Object.assign({}, FASES_LEGADO_CORP[id]);
  return null;
};
/* Em que passo está o projeto (Diogo, 2026-12-23). CORP em cinco: estudo
   prévio 1/5, licenciamento 2/5 — o PIP conta como licenciamento —,
   execução 3/5, assistência técnica 4/5, e o trabalho concluído 5/5 (esse
   não é uma fase: vem do estado, em «passoDoProjeto»). A OPERE tem quatro
   fases, pela ordem. Sem fase conhecida não há passo: não se inventa. */
var PASSOS_CORP = {"estudo-previo":1, "pip":2, "licenciamento":2, "execucao":3, "assistencia-tecnica":4};
NUC.passoDaFase = function(linha, id){
  var f = NUC.faseDaLinha(linha, id);
  if(!f) return null;
  var n = flat(linha) === "corp" ? PASSOS_CORP[f.id]
    : (NUC.fasesDaLinha(linha).map(function(x){ return x.id; }).indexOf(f.id) + 1);
  return n ? (n + (flat(linha) === "corp" ? "/5" : "/4")) : null;
};
/* O que se mostra no lugar da fase: «Concluído 5/5» quando o trabalho da
   CORP acabou, qualquer que tenha sido a última fase escrita; senão a fase
   e o seu passo. Um suspenso não tem passo. */
NUC.passoDoProjeto = function(linha, idFase, estado){
  if(flat(linha) === "corp" && /^conclu[ií]do$/i.test(String(estado || "")))
    return {rotulo:"Concluído", passo:"5/5"};
  if(!idFase) return null;
  var p = NUC.passoDaFase(linha, idFase);
  return {rotulo:NUC.rotuloDaFase(linha, idFase), passo:p};
};
NUC.rotuloDaFase = function(linha, id){
  var f = NUC.faseDaLinha(linha, id);
  return f ? f.rotulo : (id === "desconhecida" ? "fase desconhecida" : String(id || ""));
};

/* ---------- deduzir a fase ----------------------------------------------
   Por ordem do que está mais adiantado. Cada resposta traz a evidência que
   a sustenta, para quem discordar saber do que discorda. */
NUC.faseDeduzida = function(proj){
  var nada = {fase:"desconhecida", origem:"deduzida", evidencia:null,
              porque:"não há peças escritas na pasta nem entrada na câmara"};
  if(!proj) return nada;
  var l = NUC.linhaDoProjeto(proj).linha;

  /* a OPERE não deixa rasto nenhum nestes dados: o ciclo dela vive no
     email e nas imagens, não no processo. Diz-se, em vez de se inventar. */
  if(l === "opere")
    return {fase:"desconhecida", origem:"deduzida", evidencia:null,
            porque:"o ciclo da OPERE não deixa registo na app: a fase escreve-se à mão"};

  var pm = (proj.externos || {}).processoMunicipal || null;
  var docs = proj.documentos || [];
  var versoes = [];
  docs.forEach(function(d){
    (d.versoes || []).forEach(function(v){ versoes.push({doc:d, v:v}); });
  });

  /* comunicar a utilização é coisa de obra acabada */
  var util = versoes.filter(function(x){
    return x.v.estado === "submetido" && /utiliza/i.test(x.doc.chave + " " + (x.doc.titulo || ""));
  })[0];
  if(util)
    return {fase:"assistencia-tecnica", origem:"deduzida",
            evidencia:"documento de utilização submetido (" + util.doc.chave + ")",
            porque:"a utilização comunica-se com a obra concluída"};

  if(pm && pm.entrada)
    return {fase:"licenciamento", origem:"deduzida",
            evidencia:"entrada na câmara a " + pm.entrada,
            porque:"o pedido deu entrada"};

  var submetida = versoes.filter(function(x){ return x.v.estado === "submetido"; })[0];
  if(submetida)
    return {fase:"licenciamento", origem:"deduzida",
            evidencia:"documento submetido (" + submetida.doc.chave + " " + submetida.v.revisao + ")",
            porque:"há peças entregues"};

  /* Um documento no registo não prova nada: a app gera os onze rascunhos
     assim que alguém escreve o título, e com isso todos os processos
     passavam a estar «em licenciamento» — uma dedução que responde sempre
     o mesmo não é uma dedução. O que conta é a peça que saiu do browser:
     escrita na pasta, assinada ou submetida. */
  var sairam = versoes.filter(function(x){
    return x.v.escritaEm || x.v.assinadoEm || x.v.submetidoEm;
  });
  if(sairam.length)
    return {fase:"licenciamento", origem:"deduzida",
            evidencia:sairam.length + " peça(s) escritas na pasta",
            porque:"as peças do pedido estão a ser preparadas"};

  return nada;
};

/* ---------- escrever a fase ---------------------------------------------
   Não apaga o que lá estava: acrescenta. A cronologia é o histórico, e é
   dele que saem as datas por que as horas se repartem. */
NUC.definirFase = function(proj, id, opts){
  if(!proj) return {ok:false, razao:"sem-projeto"};
  opts = opts || {};
  var l = NUC.linhaDoProjeto(proj).linha;
  if(!NUC.faseDaLinha(l, id)) return {ok:false, razao:"fase-desconhecida"};
  if(!(Array.isArray(proj.fases))) proj.fases = [];
  var desde = dia(opts.desde || opts.em) || hoje();
  var nova = {
    fase:id, desde:desde, origem:"manual",
    porque:opts.porque ? String(opts.porque) : "",
    por:opts.por ? String(opts.por) : null,
    em:new Date().toISOString()
  };
  /* Escrever a mesma fase outra vez não é entrar nela outra vez: o Pereiro
     II tinha quatro entradas de «licenciamento» (duas a 24-08, duas a
     10-09) e o Resumo dizia «desde 10-09» com a nota a falar de 24-08. A
     entrada na fase é a primeira data; a repetição atualiza o porquê. */
  var ultima = null;
  proj.fases.forEach(function(f){ if(f && f.fase) ultima = f; });
  var jaNesta = ultima && ultima.fase === id;
  if(jaNesta){
    if(String(desde) < String(ultima.desde)) ultima.desde = desde;
    if(nova.porque) ultima.porque = nova.porque;
    if(nova.por) ultima.por = nova.por;
    nova = ultima;
  }else proj.fases.push(nova);
  NUC.definir(proj, "procedimento.fase", id, {fonte:"manual", estado:"manual", data:nova.desde});
  if(!jaNesta) NUC.evento(proj, "fase", NUC.rotuloDaFase(l, id) + " desde " + nova.desde, nova.em);
  return {ok:true, fase:nova};
};

/* ---------- a cronologia -------------------------------------------------
   Cada fase escrita vale desde a sua data até à seguinte. A última está
   aberta. Um `.corp.json` gravado antes disto não tem «fases» nenhumas e
   não é um erro: é um projeto sobre o qual ninguém escreveu ainda. */
NUC.cronologiaDeFases = function(proj){
  var l = NUC.linhaDoProjeto(proj).linha;
  var lista = (Array.isArray(proj && proj.fases) ? proj.fases : [])
    .filter(function(f){ return f && f.fase && dia(f.desde); })
    .map(function(f){
      var fid = idFaseLegivel(l, f.fase);
      return {fase:fid, rotulo:NUC.rotuloDaFase(l, f.fase), desde:dia(f.desde),
              ate:null, origem:f.origem || "manual", porque:f.porque || ""};
    })
    .sort(function(a, b){ return a.desde < b.desde ? -1 : (a.desde > b.desde ? 1 : 0); });
  lista.forEach(function(x, i){ if(lista[i + 1]) x.ate = lista[i + 1].desde; });
  return lista;
};

/* a fase de hoje: o que estiver escrito manda; senão, o que se deduz */
NUC.faseAtual = function(proj){
  var c = NUC.cronologiaDeFases(proj);
  if(c.length){
    var u = c[c.length - 1];
    return {fase:u.fase, origem:"manual", desde:u.desde, evidencia:null,
            porque:u.porque || "escrita no projeto"};
  }
  return NUC.faseDeduzida(proj);
};

/* ---------- o prazo da fase em curso -------------------------------------
   Início, semanas e entrega, para se poderem editar (Diogo, 2026-12-23). As
   semanas guardam-se no registo da própria fase: mudando a fase, ficam com
   a que lhes pertence. Num registo, «semanas» ausente quer dizer «as da
   proposta»; zero quer dizer «sem prazo»; um número manda sobre a proposta. */
NUC.serieDaFaseAtual = function(proj){
  var l = NUC.linhaDoProjeto(proj).linha;
  var regs = (Array.isArray(proj && proj.fases) ? proj.fases : [])
    .filter(function(f){ return f && f.fase && dia(f.desde); })
    .sort(function(a, b){ var x = dia(a.desde), y = dia(b.desde); return x < y ? -1 : (x > y ? 1 : 0); });
  if(!regs.length) return {fase:null, registos:[], anterior:null};
  var fase = idFaseLegivel(l, regs[regs.length - 1].fase), k = regs.length;
  while(k > 0 && idFaseLegivel(l, regs[k - 1].fase) === fase) k--;
  return {fase:fase, registos:regs.slice(k), anterior:k ? regs[k - 1] : null};
};
NUC.limiteDaEntrega = function(inicio, semanas){
  var d = dia(inicio), n = Number(semanas);
  if(!d || !(n > 0)) return null;
  var t = Date.parse(d + "T12:00:00Z");
  return isNaN(t) ? null : new Date(t + Math.round(n * 7) * 86400000).toISOString().slice(0, 10);
};
NUC.prazoDaFase = function(proj, daProposta, ficheiro){
  var s = NUC.serieDaFaseAtual(proj);
  if(!s.fase) return null;
  var escritas = null;
  s.registos.forEach(function(r){ if(typeof r.semanas === "number") escritas = r.semanas; });
  var proposta = (typeof daProposta === "number" && daProposta > 0) ? daProposta : null;
  var semanas = escritas !== null ? escritas : proposta;
  var desde = dia(s.registos[0].desde), limite = NUC.limiteDaEntrega(desde, semanas);
  var quantas = semanas + (semanas === 1 ? " semana" : " semanas");
  return {fase:s.fase, semanas:semanas, semanasEscritas:escritas, semanasProposta:proposta,
          desde:desde, limite:limite,
          fonte:!limite ? null : "calculado: " + quantas
            + (escritas !== null ? " escritas pelo atelier"
                                 : " na proposta" + (ficheiro ? " «" + ficheiro + "»" : ""))
            + ", desde " + desde};
};
/* Corrigir o início não é entrar outra vez na fase. Não pode ficar antes da
   fase anterior: a cronologia ordena-se pelas datas, e a troca faria da
   anterior a fase em curso. */
NUC.definirPrazoDaFase = function(proj, dados, opts){
  dados = dados || {}; opts = opts || {};
  var s = NUC.serieDaFaseAtual(proj), mexeu = false;
  if(!s.fase) return {ok:false, razao:"sem-fase", porque:"Escolha primeiro a fase e a data de início."};
  var temSemanas = dados.semanas !== undefined, n = null;
  if(temSemanas && dados.semanas !== null && dados.semanas !== ""){
    n = Number(dados.semanas);
    if(!isFinite(n) || n < 0 || n > 260 || Math.floor(n) !== n)
      return {ok:false, razao:"semanas-invalidas", porque:"As semanas são um número inteiro, de 0 a 260."};
  }
  if(dados.inicio){
    var novo = dia(dados.inicio);
    if(!novo) return {ok:false, razao:"data-invalida", porque:"A data de início não é uma data."};
    if(s.anterior && novo < dia(s.anterior.desde))
      return {ok:false, razao:"antes-da-fase-anterior",
              porque:"A fase anterior começou a " + dia(s.anterior.desde) + ": esta não pode começar antes."};
    var antes = dia(s.registos[0].desde);
    if(novo !== antes){
      s.registos.forEach(function(r, i){ if(i === 0 || dia(r.desde) < novo) r.desde = novo; });
      NUC.evento(proj, "fase", NUC.rotuloDaFase(NUC.linhaDoProjeto(proj).linha, s.fase)
        + ": início corrigido de " + antes + " para " + novo, opts.em || null, opts.por || null);
      mexeu = true;
    }
  }
  if(temSemanas){
    var atuais = null;
    s.registos.forEach(function(r){ if(typeof r.semanas === "number") atuais = r.semanas; });
    if(atuais !== n){
      s.registos.forEach(function(r){ delete r.semanas; });
      if(n !== null) s.registos[s.registos.length - 1].semanas = n;
      NUC.evento(proj, "fase", NUC.rotuloDaFase(NUC.linhaDoProjeto(proj).linha, s.fase)
        + (n === null ? ": prazo pelas semanas da proposta" : n === 0 ? ": sem prazo de entrega"
           : ": prazo de " + n + (n === 1 ? " semana" : " semanas")), opts.em || null, opts.por || null);
      mexeu = true;
    }
  }
  return {ok:true, mexeu:mexeu};
};

/* ---------- as horas de cada fase ---------------------------------------
   A imputação do HoursTracker é ao projeto, não à fase — e não vale a pena
   pedir a ninguém que a mude. A data resolve: cada dia de trabalho cai na
   fase que estava a correr nesse dia. O que ficar fora de qualquer
   intervalo vai para «sem fase», contado e à vista: horas que se escondem
   numa fase errada valem menos do que horas que se sabe não saber onde
   pôr. */
NUC.horasPorFase = function(proj, consolidadas, nome){
  var c = NUC.cronologiaDeFases(proj);
  var linhas = (consolidadas || []).filter(function(x){ return x && dia(x.data); });
  if(nome){
    var k = flat(nome);
    linhas = linhas.filter(function(x){ return flat(x.projeto) === k; });
  }
  var porFase = {}, semFase = 0, total = 0, recuadas = 0, recuouDe = null;
  c.forEach(function(x){ porFase[x.fase] = 0; });
  linhas.forEach(function(x){
    var d = dia(x.data), h = (typeof x.horas === "number") ? x.horas : 0;
    total += h;
    var caiu = null;
    c.forEach(function(f){
      if(d >= f.desde && (!f.ate || d < f.ate)) caiu = f.fase;
    });
    /* Antes da primeira fase datada não quer dizer «antes de haver
       trabalho»: quer dizer que ninguém escreveu quando as fases
       anteriores começaram. Nos dados da casa as primeiras datas são de
       24-08, 31-08 e 01-09-2026 — as datas em que os registos foram
       criados — e as horas começam a 16-06: 518 h, 81% do que foi
       imputado a projetos, caíam num balde chamado «sem fase».

       Contam-se na fase mais antiga que se conhece, e diz-se que foi por
       falta de histórico. É uma assunção, e por isso viaja com o nome: o
       painel devolve quantas horas recuaram e desde quando, para o ecrã
       poder dizê-lo em vez de as apresentar como medidas.

       Decidido com o Diogo a 07-09-2026. */
    if(caiu === null && c.length && d < c[0].desde){
      caiu = c[0].fase;
      recuadas += h;
      if(!recuouDe || d < recuouDe) recuouDe = d;
    }
    if(caiu === null) semFase += h;
    else porFase[caiu] += h;
  });
  Object.keys(porFase).forEach(function(k2){ porFase[k2] = cent(porFase[k2]); });
  return {porFase:porFase, semFase:cent(semFase), total:cent(total),
          entradas:linhas.length, comCronologia:c.length > 0,
          recuadas:cent(recuadas), recuouDe:recuouDe,
          faseRecuada:(recuadas && c.length) ? c[0].fase : null};
};

/* ---------- o dinheiro de cada fase --------------------------------------
   O total acordado reparte-se pelas percentagens, ou usa-se o valor
   escrito para aquela fase se o houver. O que o Moloni faturou **não se
   reparte**: é do projeto, e dividi-lo por fases seria inventar
   contabilidade — a mesma regra que «financeiro.js» já segue. */
NUC.honorariosPorFase = function(proj){
  var fases = NUC.fasesDoProjeto(proj);
  var total = (typeof NUC.honorarios === "function") ? NUC.honorarios(proj) : null;
  var escritos = proj ? NUC.valor(proj, "custos.honorariosPorFase") : null;
  /* Uma fase pode não ter honorários próprios por estar dentro de outra: no
     Rogil o pedido de informação prévia faz parte do licenciamento da
     proposta, e mostrar «PIP · 0 % · 0 € · 71,6 h · 0 €/h» dizia que aquele
     trabalho não valeu nada. Quem o diz é o projeto, em
     «custos.faseIncluidaEm»; a app não o adivinha. */
  var incluidas = proj ? NUC.valor(proj, "custos.faseIncluidaEm") : null;
  var somaPct = 0, quantasPct = 0, somaValores = 0, quantosValores = 0, origensPct=[];
  var linhas = fases.map(function(f){
    var v = null, origem = null;
    if(escritos && typeof escritos === "object" && typeof escritos[f.id] === "number") {
      v = cent(escritos[f.id]); origem = "escrito";
    } else if(total !== null && typeof f.percentagem === "number" && isFinite(f.percentagem)) {
      v = cent(total * f.percentagem / 100); origem = "percentagem";
    }
    if(typeof f.percentagem === "number" && isFinite(f.percentagem)){
      somaPct += f.percentagem; quantasPct++;
      if(f.origemPercentagem && origensPct.indexOf(f.origemPercentagem)<0) origensPct.push(f.origemPercentagem);
    }
    if(typeof v === "number"){ somaValores += v; quantosValores++; }
    var dentroDe = (incluidas && typeof incluidas === "object" && incluidas[f.id]) || null;
    return {fase:f.id, rotulo:f.rotulo, percentagem:f.percentagem, valor:v, origem:origem,
            incluidaEm:dentroDe};
  });
  var completo = total !== null && quantosValores === fases.length && Math.abs(cent(somaValores) - cent(total)) < 0.01;
  return {linhas:linhas, total:total, somaPercentagens:quantasPct ? cent(somaPct) : null, completo:completo,
          /* Havendo mais do que uma origem, dizia-se «null» e o ecrã ficava
             calado — dois projetos repartidos pelo mesmo padrão, um a dizê-lo
             e o outro não. Com várias, diz-se a primeira e que há mistura. */
          origemPercentagens:origensPct.length===1 ? origensPct[0]
            : (origensPct.length>1 ? (origensPct[0]+" (e outras origens)") : null),
          avisoPercentagens: quantasPct && Math.abs(somaPct - 100) > 0.001
            ? ("as percentagens por fase somam " + cent(somaPct) + " %, não 100 %") : null,
          avisoValores: total !== null && quantosValores && Math.abs(cent(somaValores) - cent(total)) >= 0.01
            ? ("os honorários por fase somam " + cent(somaValores) + " €, não " + cent(total) + " €") : null};
};
/* ---------- as fases da proposta, para se verem e mudarem ----------------
   «Era importante ter nos projetos algo interativo de acordo com as fases
   das propostas: o que já foi faturado ou não, concluído ou não» (Diogo,
   2026-12-29). Duas perguntas por fase, e as duas respondem-se sozinhas:

     concluída   pela fase em que o projeto está;
     faturada    pelo que o Moloni faturou, abatido às fases pela ordem.

   Quem sabe melhor carrega, e o que carregou manda: fica escrito no processo
   em «procedimento.feita-<fase>» e «custos.faturada-<fase>», um registo por
   fase, com autor e data. Aditivo: um processo sem eles lê-se como antes. */
function marcaDaFase(proj, caminho, id){
  var r = (proj && typeof NUC.ler === "function") ? NUC.ler(proj, caminho + id) : null;
  return (r && typeof r.valor === "boolean") ? r : null;
}
function feitaAMao(proj, id){ return marcaDaFase(proj, "procedimento.feita-", id); }
function faturadaAMao(proj, id){ return marcaDaFase(proj, "custos.faturada-", id); }
/* «feitas» e «faturadas»: {fase: sim ou não}. Nulo devolve a fase à conta. */
NUC.marcarFases = function(proj, c, opts){
  opts = opts || {};
  var l = NUC.linhaDoProjeto(proj).linha, mexeu = false, mau = null;
  [["feitas", "procedimento.feita-"], ["faturadas", "custos.faturada-"]].forEach(function(par){
    var quais = (c && c[par[0]]) || {};
    Object.keys(quais).forEach(function(id){
      var v = quais[id];
      if(!NUC.fasesDaLinha(l).some(function(f){ return f.id === id; })){ mau = {ok:false, razao:"fase-desconhecida"}; return; }
      if(v !== null && typeof v !== "boolean"){ mau = {ok:false, razao:"marca-invalida"}; return; }
      var r = marcaDaFase(proj, par[1], id);
      if((r ? r.valor : null) === v) return;
      NUC.definir(proj, par[1] + id, v, {fonte:opts.porque || "marcado à mão", estado:"manual",
        autor:opts.por, data:opts.dia || hoje(), em:new Date().toISOString()});
      mexeu = true;
    });
  });
  return mau || {ok:true, mexeu:mexeu};
};
/* a parte de cada fase no que se fatura, ou nulo quando não fecham em 1 */
function partesDasFases(proj){
  var d = NUC.honorariosPorFase(proj);
  var partes = d.linhas.map(function(x){
    if(x.incluidaEm) return 0;
    if(x.origem === "escrito" && d.total) return x.valor / d.total;
    return (typeof x.percentagem === "number") ? x.percentagem / 100 : null;
  });
  if(partes.some(function(x){ return x === null; })) return null;
  return Math.abs(partes.reduce(function(a, b){ return a + b; }, 0) - 1) > 0.001 ? null : partes;
}
function ePadrao(proj, linha, i){
  return linha.origem !== "escrito"
    && /padrão/.test(String((NUC.fasesDoProjeto(proj)[i] || {}).origemPercentagem || ""));
}
/* «fin» é o dinheiro canónico; «opts.fase» a fase em que o projeto está.
   O trabalho e o dinheiro saem separados: há quem veja um e não o outro. */
NUC.fasesDoTrabalho = function(proj, fin, opts){
  opts = opts || {}; fin = fin || {};
  var l = proj ? NUC.linhaDoProjeto(proj).linha : null;
  if(l !== "corp") return null;
  var linhas = NUC.honorariosPorFase(proj).linhas, partes = partesDasFases(proj);
  var ids = linhas.map(function(x){ return x.fase; });
  var iAtual = ids.indexOf(idFaseLegivel(l, opts.fase));
  if(iAtual < 0) return null;
  var visitadas = NUC.cronologiaDeFases(proj).map(function(x){ return x.fase; });
  var base = (typeof NUC.baseFaturavel === "function") ? NUC.baseFaturavel({fees:fin.fees, contract:fin.contract}) : fin.fees;
  var comDinheiro = !!partes && base > 0;
  var resto = typeof fin.invoicedFees === "number" ? fin.invoicedFees : 0;
  var trabalho = [], dinheiro = [];
  linhas.forEach(function(x, i){
    var temParte = partes ? partes[i] > 0 : !(NUC.fasesDaLinha(l)[i] || {}).opcional;
    /* Só as fases da proposta: uma obra sem licenciamento não o mostra. */
    if(!temParte && !x.incluidaEm && i !== iAtual && visitadas.indexOf(x.fase) < 0) return;
    var m = feitaAMao(proj, x.fase);
    var feita = m ? m.valor : (i < iAtual || (i === iAtual && opts.concluido === true));
    trabalho.push({id:x.fase, label:x.rotulo, includedIn:x.incluidaEm ? NUC.rotuloDaFase(l, x.incluidaEm) : null,
                   work:feita ? "feita" : (i === iAtual ? "em-curso" : "por-fazer"), manual:!!m});
    if(!comDinheiro || !(partes[i] > 0)) return;
    var valor = cent(partes[i] * base), pago = cent(Math.max(0, Math.min(valor, resto)));
    resto = cent(resto - pago);
    var f = faturadaAMao(proj, x.fase);
    dinheiro.push({id:x.fase, value:valor, invoiced:pago,
                   billed:f ? (f.valor ? "sim" : "nao") : (pago >= valor - 1 ? "sim" : (pago >= 1 ? "parte" : "nao")),
                   manual:!!f, house:ePadrao(proj, x, i)});
  });
  return {trabalho:trabalho, dinheiro:comDinheiro ? dinheiro : null};
};

/* ---------- a parcela da fase que acabou ---------------------------------
   Ao passar à fase seguinte, a que terminou fica por faturar (Diogo,
   2026-12-23). «fin» é o dinheiro canónico: a parte da fase aplica-se ao que
   se fatura — o contrato, quando é maior do que a quota da casa — e nunca se
   pede mais do que falta. O que já se faturou abate às fases pela ordem.

   Uma fase acaba de duas maneiras: a mudança para a seguinte está escrita,
   ou alguém a marcou concluída. Sem nenhuma das duas não se sabe que acabou.
   A que se marcou faturada deixa de se pedir.

   A repartição pelo padrão da casa é um valor de partida e diz-se; com ela,
   uma fatura saída depois de a fase acabar é a dessa fase — o contrato do
   Edifício Norte paga 25 % pelo licenciamento, não os 30 % do padrão, e
   pedia-se uma diferença que não existe. */
NUC.parcelaDaFaseTerminada = function(proj, fin, ultimaFatura){
  fin = fin || {};
  var base = (typeof NUC.baseFaturavel === "function") ? NUC.baseFaturavel({fees:fin.fees, contract:fin.contract}) : fin.fees;
  if(!proj || !(base > 0) || !(fin.toInvoice > 0)) return null;
  var s = NUC.serieDaFaseAtual(proj), l = NUC.linhaDoProjeto(proj).linha;
  if(!s.fase || l !== "corp") return null;
  var linhas = NUC.honorariosPorFase(proj).linhas;
  var ids = linhas.map(function(x){ return x.fase; });
  var agora = ids.indexOf(s.fase), marca = feitaAMao(proj, s.fase), acabou, terminou;
  if(marca && marca.valor){ acabou = agora; terminou = dia(marca.data) || dia(marca.em); }
  else if(s.anterior){ acabou = ids.indexOf(idFaseLegivel(l, s.anterior.fase)); terminou = dia(s.registos[0].desde); }
  else return null;
  if(acabou < 0 || agora < acabou || (agora === acabou && !(marca && marca.valor))) return null;
  /* Sem fatura nenhuma lida, só se pede o que alguém disse que acabou. */
  if(typeof fin.invoicedFees !== "number" && agora !== acabou) return null;
  var feita = feitaAMao(proj, ids[acabou]), faturada = faturadaAMao(proj, ids[acabou]);
  if((feita && !feita.valor) || (faturada && faturada.valor)) return null;
  var partes = partesDasFases(proj);
  if(!partes) return null;
  var ate = partes.slice(0, acabou + 1).reduce(function(a, b){ return a + b; }, 0);
  var valor = cent(Math.min(partes[acabou] * base, ate * base - (fin.invoicedFees || 0), fin.toInvoice));
  if(!(valor >= 1)) return null;
  var padrao = ePadrao(proj, linhas[acabou], acabou);
  if(padrao && dia(ultimaFatura) && dia(ultimaFatura) >= terminou) return null;
  return {fase:ids[acabou], rotulo:linhas[acabou].rotulo, valor:valor, terminou:terminou, padrao:padrao};
};

/* ---------- o painel -----------------------------------------------------
   Uma só estrutura com tudo o que o ecrã mostra, para que o ecrã não tenha
   de fazer contas nenhumas — e para que estas se possam testar sem
   browser. */
NUC.painelDoProjeto = function(proj, consolidadas, nome, sabido){
  if(!proj) return null;
  var l = NUC.linhaDoProjeto(proj);
  var fases = NUC.fasesDoProjeto(proj);
  var atual = NUC.faseAtual(proj);
  /* Quem chama pode já saber a fase — a situação do Atelier deduz-na da
     evidência, com um contexto que o ficheiro do projeto não tem. Sem isto,
     o ecrã dizia «Em assistência técnica» no cabeçalho e «a fase deste
     projeto não está escrita nem se deduz do que há» uma linha abaixo:
     afirmava e negava o mesmo facto, porque eram duas contas diferentes.
     Só se aceita quando o ficheiro não a diz: o que lá está escrito manda. */
  if(sabido && sabido.fase && (!atual || atual.fase === "desconhecida"))
    atual = {fase:sabido.fase, porque:sabido.porque || "deduzida da evidência",
             deduzida:true};
  var crono = NUC.cronologiaDeFases(proj);
  var horas = NUC.horasPorFase(proj, consolidadas, nome);
  var dinheiro = NUC.honorariosPorFase(proj);
  var iAtual = -1;
  fases.forEach(function(f, i){ if(f.id === atual.fase) iAtual = i; });

  var porFase = {};
  crono.forEach(function(x){ porFase[x.fase] = x; });

  var linhas = fases.map(function(f, i){
    var c = porFase[f.id] || null;
    var h = horas.porFase[f.id];
    var d = dinheiro.linhas[i] || {};
    var eur = d.valor;
    /* Quando os euros de uma fase estão escritos, a percentagem do padrão
       deixa de valer: 1.850 de 9.250 são 20 %, e mostrar «15 %» ao lado de
       «1.850 €» é uma linha a contradizer-se a si própria. */
    var pc = f.percentagem;
    if(d.origem === "escrito" && dinheiro.total)
      pc = cent(eur / dinheiro.total * 100);
    var estado = (iAtual < 0) ? "desconhecida"
               : (f.opcional && !c && i < iAtual ? "nao-aplicavel"
                  : (i < iAtual ? "feita" : (i === iAtual ? "em-curso" : "por-fazer")));
    return {
      fase:f.id, rotulo:f.rotulo, percentagem:pc, estado:estado,
      desde:c ? c.desde : null, ate:c ? c.ate : null,
      honorarios: (eur === undefined ? null : eur),
      /* a fase que está dentro de outra não tem honorários nem valor da
         hora próprios: diz onde está, e o dinheiro conta-se na outra */
      incluidaEm: d.incluidaEm || null,
      rotuloIncluidaEm: d.incluidaEm ? NUC.rotuloDaFase(l, d.incluidaEm) : null,
      horas: (typeof h === "number" ? h : null),
      valorHora: (d.incluidaEm || typeof eur !== "number" || !h) ? null : cent(eur / h),
      documentos: documentosDaFase(proj, c),
      tarefas: tarefasDaFase(proj, c)
    };
  });

  /* o que já se ganhou: as fases dadas por feitas, mais a que corre não —
     uma fase a meio não está paga a meio, e fingir que está seria a
     primeira mentira útil de que ninguém dá conta */
  var ganho = null;
  if(dinheiro.completo){
    ganho = 0;
    linhas.forEach(function(x){ if(x.estado === "feita" && typeof x.honorarios === "number") ganho += x.honorarios; });
    ganho = cent(ganho);
  }

  var faltam = [];
  if(atual.fase === "desconhecida") faltam.push("a fase deste projeto não está escrita nem se deduz do que há");
  if(dinheiro.total === null) faltam.push("os honorários acordados não estão escritos no projeto");
  if(!horas.comCronologia && horas.total) faltam.push("sem datas de fase, as horas não se repartem");
  if(dinheiro.avisoPercentagens) faltam.push(dinheiro.avisoPercentagens);
  if(dinheiro.avisoValores) faltam.push(dinheiro.avisoValores);

  return {
    linha:l, fases:linhas, atual:atual, cronologia:crono,
    /* A data em que a cronologia começa. Sem ela, «34,6 h fora de qualquer
       fase» é um facto sem causa, e quem o lê fica a pensar que o
       HoursTracker imputou mal. Não imputou: as horas são anteriores à
       primeira fase que alguém datou, e o que falta é a data das fases que
       vieram antes. */
    horas:{total:horas.total, semFase:horas.semFase, comCronologia:horas.comCronologia,
           primeiraFaseDesde:crono.length ? crono[0].desde : null,
           recuadas:horas.recuadas, recuouDe:horas.recuouDe,
           faseRecuada:horas.faseRecuada,
           rotuloFaseRecuada:horas.faseRecuada ? NUC.rotuloDaFase(l, horas.faseRecuada) : null},
    honorarios:{total:dinheiro.total, ganho:ganho, origemPercentagens:dinheiro.origemPercentagens,
                porGanhar:(dinheiro.total !== null && ganho !== null) ? cent(dinheiro.total - ganho) : null},
    faltam:faltam
  };
};

/* os documentos cuja versão saiu dentro do intervalo desta fase: a mesma
   regra das horas, aplicada às datas que o registo já guarda */
function documentosDaFase(proj, c){
  if(!c) return [];
  var out = [];
  (proj.documentos || []).forEach(function(d){
    (d.versoes || []).forEach(function(v){
      var q = dia(v.submetidoEm || v.assinadoEm || v.escritaEm || v.em);
      if(!q) return;
      if(q >= c.desde && (!c.ate || q < c.ate))
        out.push({chave:d.chave, titulo:d.titulo || "", revisao:v.revisao,
                  estado:v.estado, em:q});
    });
  });
  return out;
}
function tarefasDaFase(proj, c){
  if(!c) return [];
  return (proj.tarefas || []).filter(function(t){
    if(t.estado !== "aberta") return false;
    var q = dia(t.criadaEm);
    return q && q >= c.desde && (!c.ate || q < c.ate);
  }).map(function(t){ return {titulo:t.titulo, area:t.area, prazo:t.prazo}; });
}

/* ---------- o atelier todo ------------------------------------------------
   Quantos projetos estão em cada fase. É a leitura que diz se o atelier
   tem trabalho a entrar ou só trabalho a acabar. */
NUC.fasesDeProjetos = function(entradas){
  var por = {}, semFase = 0, total = 0;
  (entradas || []).forEach(function(e){
    if(!e || !e.projeto) return;
    total++;
    var l = NUC.linhaDoProjeto(e.projeto).linha;
    var f = NUC.faseAtual(e.projeto);
    if(f.fase === "desconhecida"){ semFase++; return; }
    var k = l + "|" + f.fase;
    if(!por[k]) por[k] = {linha:l, fase:f.fase, rotulo:NUC.rotuloDaFase(l, f.fase), projetos:[]};
    por[k].projetos.push(NUC.nomeDePasta ? NUC.nomeDePasta(e.pasta).nome : e.pasta);
  });
  var linhas = Object.keys(por).map(function(k){ return por[k]; });
  /* pela ordem do ciclo, não pela contagem: uma lista de fases lê-se do
     princípio para o fim */
  linhas.sort(function(a, b){
    if(a.linha !== b.linha) return a.linha < b.linha ? -1 : 1;
    var fs = NUC.fasesDaLinha(a.linha).map(function(x){ return x.id; });
    return fs.indexOf(a.fase) - fs.indexOf(b.fase);
  });
  return {linhas:linhas, semFase:semFase, projetos:total};
};

/* ---------- até onde vai o processo --------------------------------------
   Uma percentagem só vale se se puder dizer de quê. Esta conta passos que
   se confirmam no ficheiro do projeto, e nada mais: um campo escrito, os
   documentos gerados, as assinaturas, a entrega. Não mede trabalho nem
   tempo — 73 % não quer dizer que falta um quarto do projeto.

   Os obrigatórios são os que impedem de gerar documentos no Licenciamento
   (ver «obrigatorios» em ux.js), com duas diferenças: o título não conta,
   porque vem do nome da pasta e estaria sempre feito; e o código de
   verificação da Ordem fica de fora, porque só é pedido sem plataforma
   digital, e uma caixa por marcar não diz se há plataforma ou não. */
var PASSOS_DO_PROCESSO = [
  {id:"procedimento", grupo:"Triagem",       rotulo:"Procedimento",         caminho:"procedimento.tipo",       obrigatorio:true},
  {id:"operacao",     grupo:"Triagem",       rotulo:"Tipo de operação",     caminho:"procedimento.operacao",   obrigatorio:true},
  {id:"uso",          grupo:"Triagem",       rotulo:"Uso pretendido",       caminho:"procedimento.uso",        obrigatorio:true},
  {id:"requerente",   grupo:"Identificação", rotulo:"Requerente",           caminho:"requerente.nome",         obrigatorio:true},
  {id:"nif",          grupo:"Identificação", rotulo:"NIF do requerente",    caminho:"requerente.nif",          obrigatorio:false},
  {id:"tecnico",      grupo:"Identificação", rotulo:"Técnico responsável",  caminho:"tecnicos.autor",          obrigatorio:true},
  {id:"morada",       grupo:"Local",         rotulo:"Morada",               caminho:"local.morada",            obrigatorio:true},
  {id:"freguesia",    grupo:"Local",         rotulo:"Freguesia",            caminho:"local.freguesia",         obrigatorio:true},
  {id:"concelho",     grupo:"Local",         rotulo:"Concelho",             caminho:"local.concelho",          obrigatorio:true},
  {id:"artigo",       grupo:"Local",         rotulo:"Artigo matricial",     caminho:"predio.artigoMatricial",  obrigatorio:false},
  {id:"area",         grupo:"Local",         rotulo:"Área da parcela",      caminho:"predio.areaParcela",      obrigatorio:true}
];
NUC.andamentoDoProcesso = function(proj, opcoes){
  if(!proj) return null;
  opcoes = opcoes || {};
  var tem = function(caminho){
    var v = null;
    try{ v = NUC.valor(proj, caminho); }catch(x){ v = null; }
    return !(v === null || v === undefined || String(v).trim() === "");
  };
  var tipo = tem("procedimento.tipo") ? String(NUC.valor(proj, "procedimento.tipo")) : "";
  var passos = PASSOS_DO_PROCESSO.map(function(p){
    return {id:p.id, grupo:p.grupo, rotulo:p.rotulo, feito:tem(p.caminho),
            /* o PIP do n.º 1 não precisa da área: é a mesma exceção do formulário */
            obrigatorio:p.obrigatorio && !(p.id === "area" && /^PIP1$/i.test(tipo))};
  });
  var entregue = (typeof NUC.processoEntregue === "function") ? NUC.processoEntregue(proj) : null;
  /* Há processo quando há procedimento escrito, ou entrega registada. Um
     requerente e um concelho não chegam: a Rua das Quintas saía com «33 % ·
     próximo passo: Procedimento», e o licenciamento dela nunca passou pela
     app. Sem processo não há percentagem — nem «0 %», que se leria como
     atraso. */
  if(!tipo && !entregue) return null;
  var docs = proj.documentos || [];
  var marcadores = (proj.verificacoes || []).some(function(v){
    return v.regra === "marcadores por preencher" && v.estado !== "cumpre";
  });
  var ass = opcoes.assinaturas || null;
  /* Com o processo na câmara, o que foi entregue vive fora do registo da
     app: o Rogil tem sete documentos «em trabalho» e entregou as peças
     dele. Contam como feitos, e diz-se porquê. */
  var porEntrega = !!entregue;
  passos.push({id:"documentos", grupo:"Entrega", rotulo:"Documentos gerados", obrigatorio:true,
               feito:porEntrega || docs.length > 0, porEntrega:porEntrega && !docs.length});
  passos.push({id:"marcadores", grupo:"Entrega", rotulo:"Documentos sem marcadores por preencher", obrigatorio:true,
               feito:porEntrega || (docs.length > 0 && !marcadores), porEntrega:porEntrega && (marcadores || !docs.length)});
  passos.push({id:"assinaturas", grupo:"Entrega", rotulo:"Documentos assinados", obrigatorio:true,
               feito:porEntrega || !!(ass && ass.total && ass.assinadas >= ass.total), porEntrega:porEntrega});
  passos.push({id:"entrega", grupo:"Entrega", rotulo:"Entregue na câmara", obrigatorio:true, feito:!!entregue});
  /* Entregue não é acabado. A decisão não se regista aqui: quando chega, a
     fase muda — e esta lista deixa de ser a da fase em curso. */
  passos.push({id:"decisao", grupo:"Entrega", rotulo:"Decisão da câmara", obrigatorio:true, feito:false});

  var feitos = passos.filter(function(p){ return p.feito; }).length;
  var porFazer = passos.filter(function(p){ return !p.feito; });
  return {
    feitos:feitos, total:passos.length, pct:Math.round(feitos / passos.length * 100),
    /* o próximo é o primeiro obrigatório; só sem nenhum, o primeiro que falte */
    proximo:porFazer.filter(function(p){ return p.obrigatorio; })[0] || porFazer[0] || null,
    entregue:!!entregue, passos:passos
  };
};

/* ---------- o processo todo ----------------------------------------------
   Do estudo prévio à assistência técnica. Cada fase pesa o que pesa nos
   honorários — é a medida que a casa já usa, e está na faixa das fases logo
   abaixo. As fases feitas contam inteiras; a que corre conta pelos passos
   confirmados, quando é uma fase de processo na câmara. Nas outras não há
   passos que se confirmem, e conta zero: dizer «meia execução» seria
   inventar. Uma fase saltada (opcional, sem registo) sai da conta. */
var FASES_COM_PASSOS = {pip:1, licenciamento:1};
NUC.andamentoDoProjeto = function(proj, opcoes){
  if(!proj) return null;
  opcoes = opcoes || {};
  var pn = opcoes.painel || NUC.painelDoProjeto(proj, [], null, opcoes.sabido || null);
  if(!pn || !pn.fases || !pn.atual || pn.atual.fase === "desconhecida") return null;
  var fases = pn.fases.filter(function(f){ return f.estado !== "nao-aplicavel"; });
  if(!fases.length || !fases.some(function(f){ return f.estado === "em-curso"; })) return null;
  var comPeso = fases.every(function(f){ return typeof f.percentagem === "number"; })
             && fases.some(function(f){ return f.percentagem > 0; });
  var peso = function(f){ return comPeso ? f.percentagem : 1; };
  var total = fases.reduce(function(a, f){ return a + peso(f); }, 0);
  var atual = fases.filter(function(f){ return f.estado === "em-curso"; })[0];
  var processo = FASES_COM_PASSOS[atual.fase] ? NUC.andamentoDoProcesso(proj, opcoes) : null;
  var feito = fases.reduce(function(a, f){ return a + (f.estado === "feita" ? peso(f) : 0); }, 0);
  if(processo) feito += peso(atual) * processo.feitos / processo.total;
  var i = fases.indexOf(atual);
  var acabado = !!opcoes.concluido;
  return {
    pct: acabado ? 100 : Math.round(feito / total * 100),
    concluido: acabado, deduzida: !!pn.atual.deduzida || pn.atual.origem !== "manual",
    fases: fases, atual: atual, ordem: i + 1, quantas: fases.length,
    seguinte: fases[i + 1] || null, processo: processo
  };
};

})();


/* ---- nucleo/estado.js ---- */
/* =======================================================================
   EM CURSO, CONCLUÍDO, SUSPENSO — E A DIFERENÇA ENTRE PARAR E ACABAR

   Uma pasta em «02. Projetos» é um projeto adjudicado: estar lá é a prova
   de que começou. Mas alguns já acabaram, e na plataforma apareciam
   exactamente como os que estão a começar — mesma linha, mesma cor, mesma
   lista de coisas por fazer. Um processo fechado com quatro erros por
   resolver não é trabalho pendente: é história.

   Três estados, e a distinção que interessa:

     em-curso    adjudicado e a andar. É o que se assume, porque a pasta
                 existir já quer dizer isso.
     suspenso    parado. Não é o mesmo que acabado, e é o erro fácil:
                 seis meses sem horas nem mensagens diz que ninguém lhe
                 tocou, não diz que ficou pronto.
     concluido   acabou. Só se dá por acabado o que tem prova disso — a
                 autorização de utilização pedida — ou o que alguém
                 escrever.

   A regra da casa aplica-se aqui como em tudo: **deduzir propõe, escrever
   decide**. A proposta traz sempre a evidência de onde saiu, para quem
   discordar saber do quê.
   ======================================================================= */
(function(){
"use strict";

var NUC = window.NUC || (window.NUC = {});

NUC.ESTADOS_PROJETO = [
  /* «em-curso» continua aceite porque já existe em ficheiros e nas
     deduções antigas. A leitura operacional normaliza-o para «ativo» sem
     reescrever nada. */
  {id:"ativo",              rotulo:"Ativo"},
  {id:"aguarda-terceiro",   rotulo:"Aguarda terceiro"},
  {id:"parado-corp",        rotulo:"Ação CO.RP pendente"},
  {id:"suspenso",           rotulo:"Suspenso"},
  {id:"concluido",          rotulo:"Concluído"},
  {id:"sem-proxima-acao",   rotulo:"Sem próxima ação"},
  {id:"em-curso",           rotulo:"Em curso", legado:true}
];

NUC.QUEM_OPERACIONAL = [
  {id:"corp",             rotulo:"CO.RP"},
  {id:"cliente",          rotulo:"Cliente"},
  {id:"camara-entidade",  rotulo:"Câmara / entidade"},
  {id:"especialidades",   rotulo:"Especialidades"},
  {id:"empreiteiro",      rotulo:"Empreiteiro"},
  {id:"outro",            rotulo:"Outro"},
  {id:"nao-definido",     rotulo:"Não definido"}
];
NUC.rotuloDoEstadoProjeto = function(id){
  var e = NUC.ESTADOS_PROJETO.filter(function(x){ return x.id === id; })[0];
  return e ? e.rotulo : String(id || "");
};
function valido(id){
  return NUC.ESTADOS_PROJETO.filter(function(x){ return x.id === id; }).length > 0;
}
function quemValido(id){
  return NUC.QUEM_OPERACIONAL.filter(function(x){ return x.id === id; }).length > 0;
}
NUC.rotuloDeQuemOperacional = function(id){
  var e = NUC.QUEM_OPERACIONAL.filter(function(x){ return x.id === id; })[0];
  return e ? e.rotulo : String(id || "");
};

/* Meio ano sem uma hora imputada e sem uma mensagem trocada. Não é uma
   verdade sobre o mundo: é o ponto a partir do qual vale a pena perguntar
   se aquilo ainda anda. Por isso propõe, e não decide. */
var DIAS_SEM_SINAIS = 180;

function dia(v){
  if(v instanceof Date) return isNaN(v.getTime()) ? null : iso(v);
  var s = String(v == null ? "" : v).trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m) return m[1] + "-" + m[2] + "-" + m[3];
  m = s.match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/);
  if(m) return m[3] + "-" + m[2] + "-" + m[1];
  return null;
}
function iso(d){
  return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2)
       + "-" + ("0" + d.getDate()).slice(-2);
}
function diasEntre(a, b){
  if(!a || !b) return null;
  return Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
}

/* ---------- escrever ----------------------------------------------------- */
NUC.definirEstadoProjeto = function(proj, estado, opcoes){
  if(!proj) return {ok:false, razao:"sem-projeto"};
  if(!valido(estado)) return {ok:false, razao:"estado-invalido"};
  opcoes = opcoes || {};
  var desde = dia(opcoes.desde || opcoes.em) || iso(new Date());
  var registo = {
    estado: estado, desde: desde,
    porque: opcoes.porque ? String(opcoes.porque) : "",
    por: opcoes.por ? String(opcoes.por) : null,
    em: new Date().toISOString()
  };
  var anterior = NUC.ler(proj, "procedimento.estadoProjeto");
  var escrito = NUC.definir(proj, "procedimento.estadoProjeto", estado,
              {fonte:"decisão do atelier", estado:"manual", data:desde, autor:opcoes.por || null});
  /* NUC.definir trata o mesmo valor como idempotente, como deve. Aqui há
     uma exceção deliberada: a pessoa pode estar a corrigir apenas a data
     em que o estado começou. É uma correção de proveniência, não um novo
     estado; preserva-se o valor e regista-se a alteração no histórico. */
  if(escrito && !escrito.aceite && escrito.razao === "igual" && anterior
     && NUC.eHumano(anterior) && anterior.data !== desde){
    proj.procedimento.estadoProjeto = NUC.registoValor(estado,
      {fonte:anterior.fonte || "decisão do atelier", estado:anterior.estado || "manual",
       data:desde, autor:opcoes.por || anterior.autor || null, em:new Date().toISOString()});
  }
  NUC.evento(proj, "estado-projeto",
             NUC.rotuloDoEstadoProjeto(estado) + " desde " + desde
             + (registo.porque ? (" — " + registo.porque) : ""), registo.em);
  return {ok:true, registo:registo};
};

/* ---------- propor ------------------------------------------------------
   Recebe o que a plataforma já sabe de fora — a última hora imputada, a
   última mensagem — porque o núcleo não vai buscar nada a lado nenhum. */
NUC.estadoProposto = function(proj, ctx){
  ctx = ctx || {};
  var hoje = dia(ctx.hoje) || iso(new Date());

  /* O que o atelier publica sobre o próprio projeto é a melhor evidência
     que existe: uma obra dada por construída no sítio da casa está
     construída. Continua a ser proposta — quem escrever manda. */
  if(ctx.sitio && ctx.sitio.estado)
    return {estado:ctx.sitio.estado, origem:"proposta",
            evidencia:ctx.sitio.nome || null, porque:ctx.sitio.porque || "publicado no sítio"};

  /* a autorização de utilização pede-se com a obra concluída: é a única
     prova de fim que estes dados têm */
  var util = null;
  (proj && proj.documentos || []).forEach(function(d){
    (d.versoes || []).forEach(function(v){
      if(util) return;
      if(v.estado !== "submetido" && v.estado !== "assinado") return;
      if(/utiliza/i.test(String(d.chave) + " " + String(d.titulo || ""))) util = {d:d, v:v};
    });
  });
  if(util)
    return {estado:"concluido", origem:"proposta",
            evidencia:"autorização de utilização submetida (" + util.d.chave + ")",
            porque:"a autorização de utilização pede-se com a obra concluída"};

  var ultimaHora = dia(ctx.ultimaHora);
  var ultimaMensagem = dia(ctx.ultimaMensagem);
  var sinais = [ultimaHora, ultimaMensagem].filter(Boolean).sort();
  if(sinais.length){
    var ultimo = sinais[sinais.length - 1];
    var dias = diasEntre(ultimo, hoje);
    if(dias !== null && dias > DIAS_SEM_SINAIS){
      var quais = [];
      if(ultimaHora) quais.push("sem horas desde " + ultimaHora);
      if(ultimaMensagem) quais.push("sem mensagens desde " + ultimaMensagem);
      return {estado:"suspenso", origem:"proposta",
              evidencia:quais.join(" · "),
              porque:quais.join(" · ") + " — parar não é acabar: confirme se ainda anda"};
    }
  }

  return {estado:"em-curso", origem:"padrao", evidencia:null,
          porque:"a pasta está em «02. Projetos», e isso quer dizer adjudicado"};
};

/* ---------- o estado que vale --------------------------------------------
   Escrito manda; senão, o que se propõe. */
NUC.estadoDoProjeto = function(proj, ctx){
  var escrito = proj ? NUC.valor(proj, "procedimento.estadoProjeto") : null;
  if(escrito && valido(escrito)){
    var reg = NUC.ler(proj, "procedimento.estadoProjeto");
    return {estado:escrito, origem:"manual", evidencia:null,
            desde:(reg && reg.data) || null, porque:"escrito no projeto"};
  }
  return NUC.estadoProposto(proj, ctx);
};

/* ---------- o estado operacional -----------------------------------------
   O ciclo de vida antigo continua a existir; a gestão diária acrescenta
   quem tem a bola e qual é a próxima ação. Estes campos vivem em
   «procedimento», a secção persistente que já atravessa o .corp.json, e
   usam a mesma proveniência de tudo o resto. */
/* ---------- o que não é uma próxima ação ---------------------------------
   O campo é livre, e por isso escreveu-se lá dentro o que já se sabia: cinco
   projetos com «A aguardar câmara» como próxima ação de um projeto que está
   a aguardar câmara. Isso não diz o que fazer a seguir — diz duas vezes onde
   se está —, e no Hoje ocupa o lugar de trabalho verdadeiro.

   Um campo que aceita tudo acaba a conter tudo. Este recusa o que não é uma
   ação, e diz porquê: o estado do projeto, o rótulo de uma fase, ou o nome
   de quem se espera. Recusa aqui, no núcleo, e não em cada ecrã — senão o
   ecrã seguinte volta a deixar passar. */
function achatarFrase(v){
  return String(v == null ? "" : v).toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
NUC.criticaDaProximaAcao = function(texto, proj){
  var t = achatarFrase(texto);
  if(!t) return null;
  var proibidas = [];
  (NUC.ESTADOS_OPERACIONAIS || []).forEach(function(e){ proibidas.push({v:e, o:"o estado do projeto"}); });
  (NUC.ESTADOS_PROJETO || []).forEach(function(e){ proibidas.push({v:e.rotulo, o:"o estado do projeto"}); });
  (NUC.QUEM_OPERACIONAL || []).forEach(function(q){ proibidas.push({v:q.rotulo, o:"quem se espera"}); });
  /* As fases da linha do projeto: «Estudo Prévio» é onde se está, não o que
     falta fazer. Sem projeto à mão — a fila da qualidade e o Hoje trabalham
     sobre o projeto canónico, que não é o ficheiro — valem as fases das
     duas linhas. */
  if(typeof NUC.fasesDaLinha === "function"){
    var linhas = [];
    if(proj && typeof NUC.linhaDoProjeto === "function")
      linhas.push((NUC.linhaDoProjeto(proj) || {}).linha);
    else linhas = ["corp", "opere"];
    linhas.forEach(function(linha){
      try{
        (NUC.fasesDaLinha(linha) || []).forEach(function(f){
          proibidas.push({v:f.rotulo, o:"o nome de uma fase"});
        });
      }catch(x){}
    });
  }
  /* E os nomes de onde se está que as pessoas escrevem por extenso, e que
     nenhuma lista tinha: «Em obra», «Submissão», «Aguardar». Estavam no Hoje
     na coluna do que é preciso fazer, e nenhum deles diz o que fazer. */
  ["Em obra", "Obra", "Submissão", "Submetido", "Aguardar", "A aguardar",
   "Em curso", "Pendente", "Concluído", "Suspenso", "Parado"].forEach(function(v){
    proibidas.push({v:v, o:"um estado"});
  });
  var achado = null;
  proibidas.forEach(function(x){
    if(!achado && x.v && achatarFrase(x.v) === t) achado = x;
  });
  if(!achado) return null;
  return "«" + String(texto).trim() + "» é " + achado.o
       + ", não a próxima ação. Escreva o que é preciso fazer a seguir.";
};

/* A próxima ação começa por um verbo escolhido de uma lista curta e diz a
   seguir o quê: «Aguardar — parecer da RAN», «Entregar — estudo prévio à
   Câmara». Escrita à mão, repetia o estado («Em obra» com próxima ação
   «Obra») e não se percebia se a bola estava do nosso lado (Diogo,
   2026-12-23). Fica guardada como uma frase, como sempre foi: os ficheiros
   dos projetos não mudam de forma, e as frases antigas continuam a ler-se. */
NUC.VERBOS_DA_ACAO = ["Entregar", "Enviar", "Pedir", "Aguardar", "Reunir", "Visitar", "Rever", "Faturar"];
NUC.separarProximaAcao = function(texto){
  var t = String(texto == null ? "" : texto).trim();
  if(!t) return {verbo:"", oque:""};
  var baixo = achatarFrase(t);
  for(var i = 0; i < NUC.VERBOS_DA_ACAO.length; i++){
    var v = NUC.VERBOS_DA_ACAO[i], vb = achatarFrase(v);
    if(baixo === vb) return {verbo:v, oque:""};
    if(baixo.indexOf(vb + " ") === 0){
      var resto = t.slice(v.length).replace(/^\s*[—–:-]?\s*/, "");
      return {verbo:v, oque:resto};
    }
  }
  return {verbo:"", oque:t};
};
NUC.juntarProximaAcao = function(verbo, oque, original){
  var v = String(verbo || "").trim(), o = String(oque || "").trim();
  /* sem mexer, a frase antiga fica como estava, e não se regrava o ficheiro */
  if(original !== undefined && original !== null){
    var antes = NUC.separarProximaAcao(original);
    if(antes.verbo === v && antes.oque === o) return String(original).trim();
  }
  if(!o) return "";
  return v ? (v + " — " + o) : o;
};
NUC.acaoComData = function(texto, iso){
  var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/), t = String(texto || "").trim();
  return (t && m) ? (t + ", a " + m[3] + "-" + m[2] + "-" + m[1]) : t;
};
/* O que falta para a frase ser uma ação: o verbo e o quê. Uma frase antiga
   sem verbo da lista lê-se, mas não se grava outra assim. */
NUC.faltaNaProximaAcao = function(verbo, oque){
  if(!String(verbo || "").trim()) return "Escolha o que é preciso fazer: entregar, aguardar, pedir…";
  if(!String(oque || "").trim()) return "Diga o quê: «" + verbo + " — …».";
  return null;
};

NUC.definirEstadoOperacional = function(proj, dados, opcoes){
  if(!proj) return {ok:false, razao:"sem-projeto"};
  dados = dados || {}; opcoes = opcoes || {};
  if(dados.estado && !valido(dados.estado)) return {ok:false, razao:"estado-invalido"};
  if(dados.aguarda !== undefined && dados.aguarda !== null && dados.aguarda !== ""
     && !quemValido(dados.aguarda)) return {ok:false, razao:"aguarda-invalido"};
  if(dados.responsavel !== undefined && dados.responsavel !== null && dados.responsavel !== ""
     && !quemValido(dados.responsavel)) return {ok:false, razao:"responsavel-invalido"};
  if(dados.proximaAcao){
    var critica = NUC.criticaDaProximaAcao(dados.proximaAcao, proj);
    if(critica) return {ok:false, razao:"proxima-acao-nao-e-acao", porque:critica};
  }

  var desde = dia(dados.desde || opcoes.desde || opcoes.em) || iso(new Date());
  var mexeu = false, mudouDetalhe = false;
  var estadoAntes = NUC.valor(proj, "procedimento.estadoProjeto");
  var regEstadoAntes = NUC.ler(proj, "procedimento.estadoProjeto");
  var corrigeDesde = !!(dados.estado && dados.desde && regEstadoAntes
                        && regEstadoAntes.data !== desde);
  if(dados.estado && (estadoAntes !== dados.estado || corrigeDesde)){
    var re = NUC.definirEstadoProjeto(proj, dados.estado, {desde:desde,
      porque:dados.porque || opcoes.porque || "", por:opcoes.por || null});
    if(!re.ok) return re;
    mexeu = true;
  }

  function escreve(caminho, valor){
    if(valor === undefined || valor === null) return;
    valor = String(valor);
    if(String(NUC.valor(proj, caminho) == null ? "" : NUC.valor(proj, caminho)) === valor) return;
    var r = NUC.definir(proj, caminho, valor,
      {fonte:"decisão do atelier", estado:"manual", data:desde, autor:opcoes.por || null});
    if(r && r.aceite){ mexeu = true; mudouDetalhe = true; }
  }
  escreve("procedimento.aguarda", dados.aguarda);
  escreve("procedimento.proximaAcao", dados.proximaAcao);
  escreve("procedimento.responsavelProximaAcao", dados.responsavel);

  if(mudouDetalhe){
    var partes = [];
    if(dados.aguarda) partes.push("aguarda " + NUC.rotuloDeQuemOperacional(dados.aguarda));
    if(dados.proximaAcao) partes.push("próxima ação: " + dados.proximaAcao);
    if(dados.responsavel) partes.push("responsável: " + NUC.rotuloDeQuemOperacional(dados.responsavel));
    NUC.evento(proj, "estado-operacional", partes.join(" · ") || "estado operacional atualizado");
  }
  return {ok:true, mexeu:mexeu};
};

NUC.estadoOperacionalDoProjeto = function(proj, ctx){
  ctx = ctx || {};
  var base = NUC.estadoDoProjeto(proj, ctx);
  var estado = base.estado === "em-curso" ? "ativo" : base.estado;
  var aguarda = NUC.valor(proj, "procedimento.aguarda");
  var proxima = NUC.valor(proj, "procedimento.proximaAcao");
  var responsavel = NUC.valor(proj, "procedimento.responsavelProximaAcao");
  var hoje = dia(ctx.hoje) || iso(new Date());
  var desde = base.desde || null;
  var ndias = desde ? diasEntre(desde, hoje) : null;
  return {
    estado: estado, estadoBase: base.estado, origem: base.origem, porque: base.porque,
    aguarda: aguarda || null, desde: desde, dias: ndias,
    proximaAcao: proxima || null, responsavel: responsavel || null,
    semProximaAcao: estado === "sem-proxima-acao" || (estado === "ativo" && !proxima)
  };
};

/* ---------- o atelier todo -----------------------------------------------
   O que está vivo separa-se do que está fechado. Sem isto, quarenta e seis
   projetos parecem quarenta e seis frentes de trabalho. */
NUC.estadosDeProjetos = function(entradas, hoje){
  var porEstado = {};
  NUC.ESTADOS_PROJETO.forEach(function(e){ porEstado[e.id] = []; });
  var contados = 0;
  (entradas || []).forEach(function(e){
    if(!e || !e.projeto) return;
    contados++;
    var r = NUC.estadoDoProjeto(e.projeto, {
      hoje: hoje,
      ultimaHora: (e.horas && e.horas.ultima) || null,
      ultimaMensagem: (e.projeto.externos && e.projeto.externos.email
                       && e.projeto.externos.email.ultima) || null
    });
    porEstado[r.estado].push({
      pasta: e.pasta,
      projeto: NUC.nomeDePasta ? NUC.nomeDePasta(e.pasta).nome : e.pasta,
      origem: r.origem, porque: r.porque, evidencia: r.evidencia || null
    });
  });
  return {porEstado:porEstado, projetos:contados, em:hoje || null};
};

})();


/* ---- nucleo/editaveis.js ---- */
/* =======================================================================
   EDITAR NO SÍTIO — O VALOR É A CAIXA DE OPÇÕES

   «Não quero folha de editar: quero que as opções sejam editáveis» (Diogo,
   2026-12-23). A data, as semanas, a fase, o estado e a ação que se leem no
   ecrã são eles próprios uma caixa: abre-se, escolhe-se, está gravado.

   Está aqui, e não em cada ecrã, para o Atelier e o telemóvel oferecerem as
   mesmas opções e gravarem o mesmo. Três partes:

     controlosDoProjeto   o que se pode escolher, já em HTML
     mudancaEditavel      da escolha aos campos que mudam
     editarProjeto        os campos no processo — o Atelier chama-o na
                          gravação, o Mac ao aplicar o comando do telemóvel

   Só «ligarEditaveis» toca no ecrã, e só no pedaço que lhe derem.
   ======================================================================= */
(function(){
"use strict";
var NUC = window.NUC || (window.NUC = {});

var MESES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
var SEMANAS = [1,2,3,4,5,6,7,8,9,10,11,12,16,20,24];
var OUTRA = "*";
var ESTADOS = ["A aguardar cliente", "A aguardar Câmara", "A aguardar terceiros",
               "Ação CO.RP", "Ação OPERE", "Suspenso", "Concluído"];
/* o que cada verbo costuma pedir; o que faltar escreve-se em «outra coisa» */
var SUGESTOES = {
  Entregar:["Estudo prévio","PIP","Licenciamento","Especialidades","Execução","Telas finais"],
  Enviar:["Proposta de honorários","Elementos à Câmara","Desenhos ao cliente"],
  Pedir:["Orçamentos a empreiteiros","Levantamento","Especialidades","Elementos ao cliente"],
  Aguardar:["Aprovação do cliente","Decisão da Câmara","Especialidades","Levantamento","Início dos trabalhos","Conclusão da obra"],
  Reunir:["Cliente","Câmara","Especialidades","Empreiteiro"],
  Visitar:["Obra","Obra concluída","Terreno"],
  Rever:["Estudo prévio","Licenciamento","Execução","Especialidades"],
  Faturar:["Adjudicação","Entrega da fase","O que falta"]
};
var SUGESTOES_OPERE = {
  Entregar:["Testes","Draft 1","Draft 2","Imagens finais"],
  Enviar:["Orçamento","Proposta de honorários","Draft"],
  Pedir:["Modelo 3D","Desenhos","Comentários"],
  Aguardar:["Adjudicação","Modelo 3D","Comentários","Aprovação do cliente"],
  Rever:["Draft 1","Draft 2","Imagens finais"]
};

function esc(s){
  return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function dia(v){ var m = String(v == null ? "" : v).match(/^(\d{4}-\d{2}-\d{2})/); return m ? m[1] : null; }
function hojeDe(agora){
  var d = agora ? new Date(agora) : new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function somar(iso, dias){ return new Date(Date.parse(iso + "T12:00:00Z") + dias * 86400000).toISOString().slice(0, 10); }
function curto(iso, hoje){
  var m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  /* o ano só se escreve quando faz falta: em dezembro, «10 fev» é o próximo */
  var longe = Date.parse(iso) - Date.parse(hoje) > 183 * 86400000;
  return (+m[3]) + " " + MESES[+m[2] - 1] + (m[1] !== hoje.slice(0, 4) && (iso < hoje || longe) ? " " + m[1] : "");
}
function semanas(n){ return n + (n === 1 ? " semana" : " semanas"); }
function maiuscula(t){ t = String(t || ""); return t.charAt(0).toUpperCase() + t.slice(1); }
function igual(a, b){ return String(a || "").toLowerCase() === String(b || "").toLowerCase(); }

function opcao(v, r, atual){
  return '<option value="' + esc(v) + '"' + (v === atual ? " selected" : "") + '>' + esc(r) + '</option>';
}
/* «livre» diz o que aparece quando se escolhe «outra»: uma data ou um texto */
function caixa(alvo, campo, rotulo, corpo, livre, valorLivre, classe){
  return '<select class="ed' + (classe ? " " + classe : "") + '" data-ed="' + campo + '" data-ed-alvo="' + esc(alvo) + '"'
    + (livre ? ' data-ed-livre="' + livre + '" data-ed-valor="' + esc(valorLivre || "") + '"' : '')
    + ' aria-label="' + esc(rotulo) + '">' + corpo + '</select>';
}
function grupo(rotulo, corpo){ return corpo ? '<optgroup label="' + esc(rotulo) + '">' + corpo + '</optgroup>' : ""; }

/* Uma pergunta de sim ou não é um visto: um clique e está gravado (Diogo,
   2026-12-29). A palavra ao lado diz o que o visto quer dizer agora. */
function visto(alvo, campo, rotulo, sim, palavra, classe){
  return '<label class="ed-visto' + (classe ? " " + classe : "") + '"><input type="checkbox" data-ed="' + esc(campo)
    + '" data-ed-alvo="' + esc(alvo) + '" aria-label="' + esc(rotulo) + '"' + (sim ? " checked" : "") + '><span>'
    + esc(palavra || "") + '</span></label>';
}
var TRABALHO = {"feita":"concluída", "em-curso":"em curso", "por-fazer":"por fazer"};
/* As fases da proposta, uma por linha. O dinheiro só vem de quem confirmou
   que a pessoa o pode ver, como nos honorários. */
function fasesEditaveis(p, comDinheiro){
  var eur_ = {};
  if(comDinheiro) (((p.finance || {}).phases) || []).forEach(function(x){ eur_[x.id] = x; });
  return (Array.isArray(p.phases) ? p.phases : []).map(function(f){
    var d = eur_[f.id] || null, meio = d && d.billed === "parte";
    return {id:f.id, rotulo:f.label, work:f.work, incluidaEm:f.includedIn || null,
      feita:visto(p.id, "feita:" + f.id, f.label + ": concluída", f.work === "feita", TRABALHO[f.work], "ed-t-" + f.work),
      faturada:d ? visto(p.id, "faturada:" + f.id, f.label + ": faturada", d.billed === "sim",
        d.billed === "sim" ? "faturada" : (meio ? (Math.abs(d.invoiced / d.value - 0.5) < 0.01 ? "metade" : "em parte") : "por faturar"),
        "ed-f-" + d.billed) : "",
      valor:d ? eur(d.value) : "", faturado:d && d.invoiced ? eur(d.invoiced) : "",
      /* dito à mão, e o Moloni ainda não o mostra */
      semFatura:!!(d && d.billed === "sim" && d.invoiced < d.value - 1), padrao:!!(d && d.house)};
  });
}
NUC.vistoDaFaturada = function(p){
  var x = p && p.id && p.folderRef && (p.finance || {}).phaseDue;
  return x && x.fase ? visto(p.id, "faturada:" + x.fase, x.rotulo + ": faturada", false, "já faturei") : "";
};
NUC.vistoDaTarefa = function(t){
  return t && t.id ? visto(t.id, "tarefaFeita", "Feita: " + (t.title || t.titulo || "tarefa"), false, "") : "";
};

/* uma data que já passou — início de fase, desde quando se espera */
function caixaDeInicio(alvo, campo, rotulo, atual, hoje, prefixo){
  var h = atual ? opcao(atual, prefixo + curto(atual, hoje), atual) : opcao("", "por saber", "");
  [[0,"Hoje"],[7,"Há 1 semana"],[14,"Há 2 semanas"],[28,"Há 4 semanas"]].forEach(function(x){
    var d = somar(hoje, -x[0]);
    if(d !== atual) h += opcao(d, x[1] + " · " + curto(d, hoje), null);
  });
  return caixa(alvo, campo, rotulo, h + opcao(OUTRA, "Outra data…", null), "date", atual || hoje);
}
function datasProximas(hoje, atual, prefixo){
  return [[0,"Hoje"],[7,"Daqui a 1 semana"],[14,"Daqui a 2 semanas"],[28,"Daqui a 4 semanas"]].map(function(x){
    var d = somar(hoje, x[0]);
    return d === atual ? "" : opcao(prefixo + d, x[1] + " · " + curto(d, hoje), null);
  }).join("");
}

/* ---------- dinheiro -----------------------------------------------------
   Ao cêntimo quando há cêntimos: isto é o que se grava, não um resumo. */
function eur(v){
  var p = Math.abs(v).toFixed(2).split(".");
  return (v < 0 ? "-" : "") + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (p[1] === "00" ? "" : "," + p[1]) + " €";
}
/* «9.250» são nove mil: em português o ponto separa milhares. */
NUC.lerEuros = function(t){
  var s = String(t == null ? "" : t).replace(/[\s\u00a0€]/g, "");
  if(s.indexOf(",") >= 0){ if(!/^(\d+|\d{1,3}(\.\d{3})+),\d{1,2}$/.test(s)) return null; s = s.replace(/\./g, "").replace(",", "."); }
  else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : null;
};
function caixaDosHonorarios(p){
  var f = p.finance || {}, v = (typeof f.fees === "number") ? f.fees : null, fat = f.invoiced;
  var atual = v === null ? "" : String(v), h = v === null ? opcao("", "por confirmar", "") : "";
  if(v !== null) h += opcao(atual, v === 0 ? "sem honorários" : eur(v), atual);
  if(typeof fat === "number" && fat > 0 && fat !== v) h += opcao(String(fat), "O já faturado · " + eur(fat), null);
  if(v !== 0) h += opcao("0", "sem honorários", null);
  return caixa(p.id, "honorarios", "Honorários, em euros, sem IVA", h + opcao(OUTRA, "Outro valor…", null), "euros",
    v ? eur(v).replace(" €", "") : "");
}

/* ---------- uma tarefa nova ----------------------------------------------
   As sugestões são as da próxima ação, com os verbos que dão uma tarefa
   nossa. «Aguardar» não é uma tarefa; «Reunir» pede com quem. */
NUC.controloDaNovaTarefa = function(p){
  if(!p || !p.id || !p.folderRef) return "";
  var s = p.brand === "opere" ? SUGESTOES_OPERE : SUGESTOES;
  return caixa(p.id, "novaTarefa", "Nova tarefa", opcao("", "nova tarefa…", "") + opcao(OUTRA, "Escrever…", null)
    + ["Entregar","Enviar","Pedir","Rever","Visitar"].map(function(v){
        return grupo(v, (s[v] || []).map(function(x){
          /* «PIP» fica em maiúsculas */
          var t = v + " " + (/^[A-Z\u00c0-\u00dd]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1));
          return opcao(t, t, null);
        }).join("")); }).join(""), "text", "", "ed-nova");
};
/* Fora de um projeto: escolhe-se em qual, e escreve-se no mesmo sítio. */
NUC.controloDaTarefaEm = function(projetos, semProjeto){
  var lista = (projetos || []).filter(function(p){ return p && p.id && p.folderRef; });
  if(!lista.length && !semProjeto) return "";
  return caixa("", "tarefaEm", "Nova tarefa: em que projeto", opcao("", "nova tarefa em…", "")
    + (semProjeto ? opcao("-", "Sem projeto", null) : "")
    + lista.map(function(p){ return opcao(p.id, p.name || p.folderRef, null); }).join(""), null, null, "ed-nova");
};

function lerAcao(p, agora){
  var texto = String(p.nextAction || "").trim();
  var d = NUC.dataNaAcao(texto, agora || new Date().toISOString());
  var base = d ? d.titulo : texto, s = NUC.separarProximaAcao(base);
  return {base:base, data:d ? d.data : null, verbo:s.verbo, oque:s.oque};
}
function opcoesDoQue(p, verbo, atual){
  var lista = ((p.brand === "opere" ? SUGESTOES_OPERE[verbo] : null) || SUGESTOES[verbo] || []).slice();
  if(atual && !lista.some(function(x){ return igual(x, atual); })) lista.unshift(maiuscula(atual));
  var escolhido = lista.filter(function(x){ return igual(x, atual); })[0] || "";
  return (escolhido ? "" : opcao("", "o quê?", "")) + lista.map(function(x){ return opcao(x, x, escolhido); }).join("")
    + opcao(OUTRA, "Outra coisa…", null);
}
NUC.opcoesDoQue = opcoesDoQue;

function caixaDoPrazo(p, a, hoje){
  var d = p.delivery || {}, entrega = a.verbo === "Entregar", atual = "sem", h = "";
  var limiteDe = function(n){ return NUC.limiteDaEntrega(d.desde, n); };
  if(a.data) atual = "d:" + a.data;
  else if(entrega && d.limite)
    atual = (typeof d.semanasEscritas === "number") ? "s" + d.semanasEscritas : "proposta";
  h += opcao("sem", "sem prazo", atual);
  if(a.data) h += opcao(atual, curto(a.data, hoje), atual);
  if(entrega && d.desde){
    var lista = SEMANAS.slice(), escritas = d.semanasEscritas, g = "";
    if(escritas > 0 && lista.indexOf(escritas) < 0) lista = lista.concat([escritas]).sort(function(x, y){ return x - y; });
    if(d.semanasProposta)
      g += opcao("proposta", curto(limiteDe(d.semanasProposta), hoje) + " · " + semanas(d.semanasProposta)
        /* escolhida, o número de semanas basta; na lista diz de onde vem */
        + (atual === "proposta" ? "" : " (proposta)"), atual);
    lista.forEach(function(n){ g += opcao("s" + n, curto(limiteDe(n), hoje) + " · " + semanas(n), atual); });
    h += grupo("Semanas desde " + curto(d.desde, hoje), g);
  }
  h += grupo("Data certa", datasProximas(hoje, a.data, "d:") + opcao(OUTRA, "Outra data…", null));
  return caixa(p.id, "prazo", "Prazo", h, "date", a.data || d.limite || hoje);
}

/* ---------- o que se mostra ---------------------------------------------
   Cada chave é o HTML de um valor editável, para o ecrã pôr onde o valor
   já estava. «p» é o projeto canónico. */
/* «dinheiro» só vem de quem confirmou que a pessoa o pode ver: sem ele, a
   caixa dos honorários não existe — nem vazia. */
NUC.controlosDoProjeto = function(p, agora, opts){
  if(!p || !p.id || !p.folderRef) return null;
  var hoje = hojeDe(agora), a = lerAcao(p, agora), opere = p.brand === "opere", d = p.delivery || {};
  var fases = NUC.fasesDaLinha(opere ? "opere" : "corp");
  var temFase = fases.some(function(f){ return f.id === p.phase; });
  var estados = ESTADOS.filter(function(e){ return e !== (opere ? "Ação CO.RP" : "Ação OPERE"); });
  var temEstado = estados.indexOf(p.operationalState) >= 0;
  return {
    honorarios:(opts && opts.dinheiro) ? caixaDosHonorarios(p) : "",
    fases:fasesEditaveis(p, !!(opts && opts.dinheiro)),
    novaTarefa:NUC.controloDaNovaTarefa(p),
    verbo:caixa(p.id, "verbo", "O que é preciso fazer",
      (a.verbo ? "" : opcao("", "ação?", "")) + NUC.VERBOS_DA_ACAO.map(function(v){ return opcao(v, v, a.verbo); }).join(""),
      null, null, "ed-verbo" + (a.verbo === "Aguardar" ? " ed-leve" : "")),
    oque:caixa(p.id, "oque", "O quê", opcoesDoQue(p, a.verbo, a.oque), "text", a.oque),
    prazo:p.nextAction ? caixaDoPrazo(p, a, hoje) : "",
    fase:caixa(p.id, "fase", "Fase", (temFase ? "" : opcao("", "fase por saber", ""))
      + fases.map(function(f){ return opcao(f.id, f.rotulo, p.phase); }).join("")),
    inicio:temFase ? caixaDeInicio(p.id, "inicio", "Início da fase", dia(d.desde), hoje, "") : "",
    estado:caixa(p.id, "estado", "Estado", (temEstado ? "" : opcao("", p.operationalState || "estado por saber", ""))
      + estados.map(function(e){ return opcao(e, e, p.operationalState); }).join("")),
    desde:temEstado ? caixaDeInicio(p.id, "estadoDesde", "Neste estado desde", dia(p.waitingSince), hoje, "") : ""
  };
};
/* a mesma caixa do prazo, para uma tarefa */
NUC.controloDaTarefa = function(t, agora){
  if(!t || !t.id) return "";
  var hoje = hojeDe(agora), atual = dia(t.dueAt || t.prazo);
  return caixa(t.id, "tarefa", "Prazo da tarefa", opcao("sem", "sem prazo", atual ? "" : "sem")
    + (atual ? opcao("d:" + atual, curto(atual, hoje), "d:" + atual) : "")
    + datasProximas(hoje, atual, "d:") + opcao(OUTRA, "Outra data…", null), "date", atual || hoje);
};

/* ---------- da escolha ao que muda ---------------------------------------
   Devolve {campos} para gravar, {erro} para mostrar, ou {espera:true}: um
   verbo sem «o quê» ainda não é uma ação. */
NUC.mudancaEditavel = function(p, campo, valor, agora, verboNoEcra){
  var a = lerAcao(p, agora), v = String(valor == null ? "" : valor).trim();
  if(campo === "verbo" || campo === "oque"){
    var verbo = campo === "verbo" ? v : (verboNoEcra || a.verbo), oque = campo === "oque" ? v : a.oque;
    if(campo === "verbo" && !oque) return {espera:true};
    var falta = NUC.faltaNaProximaAcao(verbo, oque);
    if(falta) return {erro:falta};
    var nova = NUC.juntarProximaAcao(verbo, oque), critica = NUC.criticaDaProximaAcao(nova);
    if(critica) return {erro:critica};
    return {campos:{proximaAcao:a.data ? NUC.acaoComData(nova, a.data) : nova}};
  }
  if(campo === "prazo"){
    if(!a.base) return {erro:"Escolha primeiro a próxima ação."};
    var c = {}, d = p.delivery || {}, data = v.replace(/^d:/, "");
    if(dia(data)) return {campos:{proximaAcao:NUC.acaoComData(a.base, dia(data))}};
    if(a.data) c.proximaAcao = a.base;
    if(v === "proposta") c.semanas = null;
    else if(/^s\d+$/.test(v)) c.semanas = +v.slice(1);
    else if(v === "sem"){ if(a.verbo === "Entregar" && (d.semanasProposta || d.semanasEscritas)) c.semanas = 0; }
    else return {erro:"Isso não é uma data."};
    return {campos:c};
  }
  if(campo === "honorarios"){
    if(!v) return {espera:true};
    var euros = NUC.lerEuros(v);
    return euros === null ? {erro:"Não percebi o valor. Escreva-o assim: 9.250 ou 9.250,50."} : {campos:{honorarios:euros}};
  }
  /* os vistos das fases: «feita:pip», «faturada:pip» */
  var m = String(campo).match(/^(feita|faturada):([a-z-]+)$/);
  if(m){
    var marca = {}; marca[m[2]] = (v === "sim");
    return {campos:m[1] === "feita" ? {feitas:marca} : {faturadas:marca}};
  }
  if(campo === "fase") return v ? {campos:{fase:v}} : {espera:true};
  if(campo === "estado") return v ? {campos:{estado:v}} : {espera:true};
  if(campo === "inicio" || campo === "estadoDesde"){
    if(!v) return {espera:true};
    if(!dia(v)) return {erro:"Isso não é uma data."};
    /* Um trabalho pode ter o início marcado para a frente: só entra no Hoje
       nesse dia. Esperar por outros é que não pode começar amanhã. */
    var hoje = hojeDe(agora), nosso = campo === "inicio" || /^Ação /.test(String(p.operationalState || ""));
    if(dia(v) > hoje && !nosso) return {erro:"Ainda não aconteceu: a data não pode ser depois de hoje."};
    if(dia(v) > somar(hoje, 366)) return {erro:"É daqui a mais de um ano: confirme a data."};
    return {campos:campo === "inicio" ? {inicio:dia(v), fase:p.phase}
                                      : {estado:p.operationalState, estadoDesde:dia(v)}};
  }
  return {erro:"Não sei mudar «" + campo + "»."};
};

/* ---------- os campos no processo ----------------------------------------
   Ou entram todos ou nenhum: quem chama só grava com «ok». */
/* Já se espera por quem o rótulo diz: escolher outra vez «A aguardar
   terceiros» só para acertar a data não pode trocar «empreiteiro» por
   «outro» (Olivais, 2026-12-30). */
NUC.jaEsperaPor = function(proj, rotulo){
  var quem = NUC.valor(proj, "procedimento.aguarda");
  if(!quem) return false;
  return NUC.estadoOperacionalCanonico({estado:"aguarda-terceiro", aguarda:quem},
    /OPERE/.test(rotulo) ? "opere" : "corp") === String(rotulo);
};
NUC.editarProjeto = function(proj, c, opts){
  c = c || {}; opts = opts || {};
  var hoje = opts.dia || hojeDe(), mexeu = false, mau = null;
  function passar(r){
    if(!r || !r.ok) mau = mau || {ok:false, razao:(r && r.razao) || "sem-razao", porque:(r && r.porque) || null};
    else if(r.mexeu !== false) mexeu = true;
  }
  var fase = c.fase ? String(c.fase) : null, agora = NUC.faseAtual(proj).fase;
  if(fase && fase !== agora){
    passar(NUC.definirFase(proj, fase, {desde:c.inicio || hoje, por:opts.por, porque:opts.porque}));
    /* Entrar numa fase é dizer que ela não está concluída: o visto antigo
       dela deixa de valer, e volta a mandar a fase em que o projeto está. */
    var reabrir = {}; reabrir[fase] = null;
    if(!mau) passar(NUC.marcarFases(proj, {feitas:reabrir}, {por:opts.por, porque:opts.porque, dia:hoje}));
  }
  else if(c.inicio && !NUC.serieDaFaseAtual(proj).fase)
    passar(NUC.definirFase(proj, fase || agora, {desde:c.inicio, por:opts.por, porque:opts.porque}));
  if(!mau && (c.inicio || c.semanas !== undefined))
    passar(NUC.definirPrazoDaFase(proj, {inicio:c.inicio, semanas:c.semanas}, {por:opts.por}));
  if(!mau && c.estado){
    var par = NUC.doEstadoOperacionalCanonico(c.estado) || {estado:String(c.estado)};
    var dados = {estado:par.estado, porque:opts.porque};
    if(par.aguarda !== undefined && !NUC.jaEsperaPor(proj, c.estado)) dados.aguarda = par.aguarda;
    if(c.estadoDesde) dados.desde = c.estadoDesde;
    passar(NUC.definirEstadoOperacional(proj, dados, {por:opts.por, desde:c.estadoDesde || hoje}));
  }
  if(!mau && c.proximaAcao)
    passar(NUC.definirEstadoOperacional(proj, {proximaAcao:String(c.proximaAcao), porque:opts.porque}, {por:opts.por, desde:hoje}));
  if(!mau && (c.feitas || c.faturadas))
    passar(NUC.marcarFases(proj, c, {por:opts.por, porque:opts.porque, dia:hoje}));
  if(!mau && c.honorarios !== undefined) passar(escreverHonorarios(proj, c.honorarios));
  return mau || {ok:true, mexeu:mexeu};
};
/* O acordado, escrito por uma pessoa: manda sobre a proposta e o catálogo. */
function escreverHonorarios(proj, valor){
  if(typeof valor !== "number" || !isFinite(valor) || valor < 0) return {ok:false, razao:"honorarios-invalidos", porque:"os honorários têm de ser um valor em euros"};
  var antes = NUC.ler(proj, "custos.honorarios");
  if(antes && antes.valor === valor && NUC.eHumano(antes)) return {ok:true, mexeu:false};
  NUC.definirHonorarios(proj, valor, {fonte:"acordado com o cliente", estado:"manual"});
  var ficou = NUC.ler(proj, "custos.honorarios");
  return (ficou && ficou.valor === valor && NUC.eHumano(ficou)) ? {ok:true, mexeu:true} : {ok:false, razao:"honorarios-nao-gravados"};
}

/* O mesmo no projeto canónico: o telemóvel mostra já o que se escolheu,
   antes de o Mac o escrever no processo. */
function marcarNoCanonico(r, p, c, hoje){
  var fin = Object.assign({}, p.finance || {}), feitas = c.feitas || {}, faturadas = c.faturadas || {};
  if(Array.isArray(p.phases)) r.phases = p.phases.map(function(x){
    return typeof feitas[x.id] !== "boolean" ? x : Object.assign({}, x, {manual:true,
      work:feitas[x.id] ? "feita" : (x.id === p.phase ? "em-curso" : "por-fazer")});
  });
  if(Array.isArray(fin.phases)) fin.phases = fin.phases.map(function(x){
    return typeof faturadas[x.id] !== "boolean" ? x
      : Object.assign({}, x, {billed:faturadas[x.id] ? "sim" : "nao", manual:true});
  });
  var due = fin.phaseDue;
  if(due && (faturadas[due.fase] === true || feitas[due.fase] === false)) delete fin.phaseDue;
  /* a fase em curso que se deu por concluída fica logo por faturar */
  var x = (fin.phases || []).filter(function(y){ return y.id === p.phase; })[0];
  if(feitas[p.phase] === true && x && x.billed !== "sim" && x.value - x.invoiced >= 1)
    fin.phaseDue = {fase:x.id, rotulo:NUC.rotuloDaFase("corp", x.id), valor:Math.round((x.value - x.invoiced) * 100) / 100,
                    terminou:hoje, padrao:!!x.house};
  r.finance = fin;
}
NUC.editarCanonico = function(p, c, agora){
  var hoje = hojeDe(agora), r = Object.assign({}, p), d = Object.assign({}, p.delivery || {});
  if(c.proximaAcao) r.nextAction = c.proximaAcao;
  if(c.estado){
    if(c.estado !== p.operationalState || c.estadoDesde){
      r.waitingSince = c.estadoDesde || hoje;
      r.waitingDays = Math.round((Date.parse(hoje) - Date.parse(r.waitingSince)) / 86400000);
      if(r.waitingDays < 0) r.waitingDays = null;
    }
    r.operationalState = c.estado;
  }
  if(c.fase && c.fase !== p.phase){
    r.phase = c.fase; r.phaseLabel = null; r.phaseStep = null;
    d = {fase:c.fase, desde:c.inicio || hoje};
    var passou = false;
    if(Array.isArray(p.phases)) r.phases = p.phases.map(function(x){
      if(x.id === c.fase){ passou = true; return Object.assign({}, x, {work:"em-curso", manual:false}); }
      return x.manual ? x : Object.assign({}, x, {work:passou ? "por-fazer" : "feita"});
    });
  }
  if(c.feitas || c.faturadas) marcarNoCanonico(r, p, c, hoje);
  if(c.inicio){ d.desde = c.inicio; d.fase = r.phase; }
  if(c.honorarios !== undefined){
    /* a quota escrita à mão faz cair o contrato do catálogo, e é honorário inteiro */
    var f = Object.assign({}, p.finance || {}), pago = (typeof f.invoicedFees === "number") ? f.invoicedFees : f.invoiced;
    f.fees = c.honorarios; f.contract = null; f.feesPartial = false;
    f.toInvoice = f.billingClosed ? 0 : (typeof pago === "number" && pago <= f.fees ? Math.round((f.fees - pago) * 100) / 100 : null);
    r.finance = f;
    r.health = (p.health || []).filter(function(x){ return x !== "fees-review"; });
    r.provenance = Object.assign({}, p.provenance || {}, {fees:"acordado com o cliente"});
  }
  if(c.semanas !== undefined) d.semanasEscritas = c.semanas;
  if(d.fase){
    d.semanas = (typeof d.semanasEscritas === "number") ? d.semanasEscritas : (d.semanasProposta || null);
    d.limite = NUC.limiteDaEntrega(d.desde, d.semanas);
    d.fonte = d.limite ? "calculado: " + semanas(d.semanas) + ", desde " + d.desde : null;
    r.delivery = d;
  }
  return r;
};

/* ---------- ligar ao ecrã ------------------------------------------------
   «Outra data…» e «Outra coisa…» trocam a caixa por um campo no mesmo
   sítio; Enter ou sair grava, Escape desiste. «aoEscolher(alvo, campo,
   valor, elemento)» recebe a escolha. */
function escreverNoSitio(sel, tipo, inicial, voltarA, rotulo, aoGravar){
  var campo = sel.ownerDocument.createElement("input"), acabou = false;
  campo.type = tipo === "date" ? "date" : "text"; campo.value = inicial; campo.className = "ed ed-livre";
  if(tipo === "euros") campo.inputMode = "decimal";
  campo.setAttribute("aria-label", rotulo);
  if(tipo !== "date" && !inicial) campo.placeholder = tipo === "euros" ? "9.250" : "o que falta fazer";
  function fechar(gravar){
    if(acabou) return;
    acabou = true;
    var v = campo.value.trim();
    sel.value = voltarA; sel.hidden = false; campo.remove();
    if(gravar && v && v !== inicial) aoGravar(v);
  }
  campo.addEventListener("click", function(e){ e.stopPropagation(); });
  campo.addEventListener("keydown", function(e){
    e.stopPropagation();
    if(e.key === "Enter"){ e.preventDefault(); fechar(true); }
    if(e.key === "Escape") fechar(false);
  });
  campo.addEventListener("blur", function(){ fechar(true); });
  sel.hidden = true;
  sel.parentNode.insertBefore(campo, sel.nextSibling);
  campo.focus();
  if(tipo !== "date") campo.select();
  else if(typeof campo.showPicker === "function"){ try{ campo.showPicker(); }catch(e){} }
}
NUC.ligarEditaveis = function(raiz, aoEscolher){
  if(!raiz || typeof raiz.querySelectorAll !== "function") return;
  [].forEach.call(raiz.querySelectorAll("select[data-ed],input[data-ed]"), function(sel){
    /* Uma página pode juntar pedaços de vários módulos, e cada um liga o
       que é seu: a mesma caixa ligada duas vezes gravava duas vezes. */
    if(sel.__edLigado) return;
    sel.__edLigado = true;
    var antes = sel.value, alvo = sel.getAttribute("data-ed-alvo"), campo = sel.getAttribute("data-ed");
    var rotulo = sel.getAttribute("aria-label");
    /* a linha à volta também se clica, e abria o projeto */
    ["click", "keydown"].forEach(function(ev){ sel.addEventListener(ev, function(e){ e.stopPropagation(); }); });
    if(sel.type === "checkbox" && sel.parentNode) sel.parentNode.addEventListener("click", function(e){ e.stopPropagation(); });
    sel.addEventListener("change", function(){
      if(sel.type === "checkbox"){ aoEscolher(alvo, campo, sel.checked ? "sim" : "nao", sel); return; }
      if(campo === "tarefaEm"){
        var em = sel.value;
        if(em) escreverNoSitio(sel, "text", "", "", "Nova tarefa em " + sel.options[sel.selectedIndex].text,
          function(v){ aoEscolher(em === "-" ? "" : em, "novaTarefa", v, sel); });
        return;
      }
      if(sel.value !== OUTRA){ aoEscolher(alvo, campo, sel.value, sel); return; }
      escreverNoSitio(sel, sel.getAttribute("data-ed-livre"), sel.getAttribute("data-ed-valor") || "", antes, rotulo,
        function(v){ aoEscolher(alvo, campo, v, sel); });
    });
  });
};
/* Verbo novo sem «o quê»: as opções ao lado passam a ser as desse verbo. */
NUC.trocarOpcoesDoQue = function(sel, p, verbo){
  var irmao = sel.parentNode && sel.parentNode.querySelector('select[data-ed="oque"]');
  if(!irmao) return;
  irmao.innerHTML = opcoesDoQue(p, verbo, "");
  irmao.focus();
};
NUC.verboAoLado = function(sel){
  var irmao = sel.parentNode && sel.parentNode.querySelector('select[data-ed="verbo"]');
  return irmao ? irmao.value : "";
};
})();


/* ---- adaptadores/publicacoes.js ---- */
/* =======================================================================
   PUBLICAÇÕES — o Excel «Organização» é a agenda editorial

   Não há uma segunda base na app. O ficheiro que o atelier já usa no
   OneDrive continua a ser a fonte; aqui lê-se a grelha «Instagram» e
   separa-se apenas o que o próprio Excel já separa em CORP e OPERE.

   O ficheiro real usa fórmulas encadeadas nas datas. Por isso esta camada
   é deliberadamente de leitura: criar/mudar a agenda faz-se no Excel e a
   app volta a lê-lo. É mais seguro do que transformar fórmulas em valores
   ou manter uma cópia paralela que possa divergir.
   ======================================================================= */
(function(){
"use strict";

var PUB=window.PUB || (window.PUB={});
var BD="corp_publicacoes_v1", db=null;
var UM_DIA=86400000, EPOCA=Date.UTC(1899,11,30);

PUB.CAMINHO="00. Atelier / 02. Organização / 09. Coordenação / Organização.xlsx";
PUB.ONE_DRIVE_URL="https://cgfywsnshyvihel0yxi5pnax62j-my.sharepoint.com/personal/geral_corparquitetos_com/Documents/Documentos/co.rp/00.%20Atelier/02.%20Organiza%C3%A7%C3%A3o/09.%20Coordena%C3%A7%C3%A3o/Organiza%C3%A7%C3%A3o.xlsx?web=1";

function flat(s){
  return String(s==null?"":s).toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim();
}
function vazio(v){ return v===null || v===undefined || String(v).trim()===""; }
function colLetras(n){
  var s=""; n=Number(n)+1;
  while(n>0){ n--; s=String.fromCharCode(65+(n%26))+s; n=Math.floor(n/26); }
  return s;
}
function ref(c,r){ return colLetras(c)+String(r+1); }
function xmlDes(s){
  return String(s==null?"":s).replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&");
}
function dataExcel(v){
  if(v===null || v===undefined || v==="") return null;
  if(typeof v==="number" && isFinite(v)){
    var d=new Date(EPOCA+Math.round(v*UM_DIA));
    return d.toISOString().slice(0,10);
  }
  var s=String(v).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0,10);
  var m=s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if(m) return m[3]+"-"+String(m[2]).padStart(2,"0")+"-"+String(m[1]).padStart(2,"0");
  return s || null;
}
PUB.dataExcel=dataExcel;

PUB.marcaDeTexto=function(v){
  var x=flat(v).replace(/\./g,"");
  if(x==="corp" || x==="co rp" || x==="corparquitetos") return "corp";
  if(x==="opere") return "opere";
  return "por-classificar";
};
PUB.canais=function(marca){
  return marca==="opere" ? ["instagram"] :
         marca==="corp" ? ["instagram","facebook","linkedin","google"] : [];
};
PUB.rotuloCanal=function(id){
  return {instagram:"Instagram",facebook:"Facebook",linkedin:"LinkedIn",google:"Google"}[id] || id;
};

/* ---------- perfis editoriais -------------------------------------------
   O perfil é uma regra de escrita, não uma biblioteca de frases copiadas.
   Foi calibrado a partir do uso público das duas marcas: a CO.RP publica em
   inglês, abre pelo projeto/ano, explica arquitetura em prosa sóbria, fecha
   com créditos e poucos hashtags; a OPERE é mais curta e centrada na
   visualização, projeto e créditos. Nenhum perfil pode preencher um facto
   que a plataforma não saiba. */
PUB.PERFIS_EDITORIAIS={
  corp:{
    id:"corp",nome:"CO.RP",idioma:"en",
    hashtags:["#architecture","#portuguesearchitecture","#corparquitetos","#architecturedesign","#design"],
    canais:["instagram","facebook","linkedin","google"]
  },
  opere:{
    id:"opere",nome:"OPERE",idioma:"en",
    hashtags:["#archviz","#architecturevisualization","#3dvisualization","#cgi","#architecture"],
    canais:["instagram"]
  }
};
PUB.perfilEditorial=function(marca){return PUB.PERFIS_EDITORIAIS[marca]||null;};

function limpo(v){return String(v==null?"":v).replace(/\s+/g," ").trim();}
function frase(v){
  v=limpo(v);if(!v)return "";
  return /[.!?]$/.test(v)?v:(v+".");
}
function cap(v){v=limpo(v);return v?v.charAt(0).toUpperCase()+v.slice(1):"";}
function traduzOperacao(v){
  var x=flat(v);
  if(!x)return "";
  if(/reabilit|remodel|alterac/.test(x))return "refurbishment";
  if(/ampliac|extens/.test(x))return "extension";
  if(/construc|nova/.test(x))return "new construction";
  if(/concurso|competition/.test(x))return "competition";
  return limpo(v);
}
function traduzUso(v){
  var x=flat(v);
  if(!x)return "";
  if(/habitac|housing/.test(x))return "housing";
  if(/moradia|house/.test(x))return "house";
  if(/apart/.test(x))return "apartment";
  if(/turismo rural|rural tourism/.test(x))return "rural tourism";
  if(/turismo|tourism/.test(x))return "tourism";
  if(/comerc|retail/.test(x))return "retail";
  if(/equipamento|public/.test(x))return "public building";
  return limpo(v);
}
function titulo(meta){
  var t=limpo(meta.projeto)||"Project";
  return t+(meta.ano?(", "+limpo(meta.ano)):"");
}
function resumir(v,max){
  v=limpo(v); max=Number(max)||0;
  if(!max||v.length<=max)return v;
  var frases=v.match(/[^.!?]+[.!?]+(?:\s|$)/g)||[],out="";
  frases.forEach(function(f){
    f=limpo(f);
    if(!f||out.length) {
      if(out.length && out.length+1+f.length<=max) out+=" "+f;
      return;
    }
    if(f.length<=max) out=f;
  });
  if(out)return out;
  var corte=v.slice(0,max+1),i=corte.lastIndexOf(" ");
  if(i>max*0.65)corte=corte.slice(0,i);
  return corte.replace(/[\s,;:.-]+$/g,"")+"…";
}
function corpoCorp(base,meta,max){
  if(limpo(base))return frase(base);
  if(limpo(meta.descricao))return frase(resumir(meta.descricao,max));
  var tipo=flat(meta.tipo), op=traduzOperacao(meta.operacao), uso=traduzUso(meta.uso), local=limpo(meta.local);
  if(/foto obra|construction/.test(tipo))return "Construction progress"+(local?(" in "+local):"")+".";
  if(op&&uso)return cap(op)+" project for "+uso+(local?(" in "+local):"")+".";
  if(uso)return cap(uso)+" project"+(local?(" in "+local):"")+".";
  if(op)return cap(op)+" project"+(local?(" in "+local):"")+".";
  if(local)return "Architecture project in "+local+".";
  if(/desenho|drawing/.test(tipo))return "Architectural drawing study.";
  return "Architecture project.";
}
function corpoOpere(base,meta,max){
  if(limpo(base))return frase(base);
  if(limpo(meta.descricao))return frase(resumir(meta.descricao,max));
  var tipo=flat(meta.tipo);
  if(/interior/.test(tipo))return "Interior architectural visualization.";
  if(/exterior/.test(tipo))return "Exterior architectural visualization.";
  return "Architectural visualization study.";
}
function creditoCorp(meta){
  var c=limpo(meta.creditoVisual);
  return c?("image by "+c):"";
}
function creditoOpere(meta){
  var a=limpo(meta.arquitetura), c=limpo(meta.cliente);
  if(a)return "architecture by "+a;
  if(c)return "for "+c;
  return "";
}
function hashtagsCorp(meta){
  var hs=PUB.PERFIS_EDITORIAIS.corp.hashtags.slice(), x=flat([meta.operacao,meta.uso,meta.tipo].join(" "));
  if(/concurso|competition/.test(x))hs.push("#competition");
  else if(/reabilit|remodel|alterac|refurb/.test(x))hs.push("#refurbishment");
  else if(/habitac|housing|moradia|house/.test(x))hs.push("#housing");
  if(/foto obra|construction/.test(x))hs.push("#construction");
  return hs.filter(function(v,i,a){return a.indexOf(v)===i;}).slice(0,5).join(" ");
}
function hashtagsOpere(meta){
  var hs=PUB.PERFIS_EDITORIAIS.opere.hashtags.slice(),x=flat(meta.tipo);
  if(/competition|concurso/.test(x))hs.push("#competition");
  return hs.filter(function(v,i,a){return a.indexOf(v)===i;}).slice(0,5).join(" ");
}
function juntar(blocos){return blocos.filter(function(x){return limpo(x);}).join("\n\n");}

/* Um clique em «Preparar» já produz uma proposta. O texto manual é apenas
   uma nota factual opcional: quando existe, entra no corpo sem ser
   reescrito. Ano, local, autoria e créditos só entram se vierem em meta. */
PUB.gerarVersoes=function(base,marca,meta){
  base=String(base||"").trim();meta=meta||{};
  var out={},t=titulo(meta);
  if(marca==="opere"){
    var corpoO=corpoOpere(base,meta,360),credO=creditoOpere(meta),tagO=hashtagsOpere(meta);
    out.instagram=juntar(["Architectural visualization · "+t,corpoO,credO,tagO]);
    return out;
  }
  if(marca!=="corp")return out;
  var credC=creditoCorp(meta),tags=hashtagsCorp(meta),url=limpo(meta.url);
  var ig=corpoCorp(base,meta,360), fb=corpoCorp(base,meta,560), li=corpoCorp(base,meta,900), go=corpoCorp(base,meta,220);
  out.instagram=juntar([t,ig,credC,tags]);
  out.facebook=juntar([t,fb,credC,url,"CO.RP ARQUITETOS",tags]);
  out.linkedin=juntar([t,li,credC,url,"Architecture by CO.RP ARQUITETOS",tags]);
  out.google=juntar([t,go,(meta.local?("CO.RP ARQUITETOS · "+limpo(meta.local)):"CO.RP ARQUITETOS")]);
  return out;
};

/* ---------- a grelha real ------------------------------------------------
   A linha «Instagram» é seguida de faixas de três colunas. Hoje são:

       CORP  | tipo | data      OPERE | tipo | data

   A marca vem do cabeçalho da faixa, nunca do nome do projeto. Uma futura
   faixa sem marca reconhecida fica por classificar em vez de cair em CO.RP. */
PUB.modeloDaGrelha=function(grelha,meta){
  grelha=Array.isArray(grelha)?grelha:[]; meta=meta||{};
  var calculadas=meta.calculadas||{}, usadas=meta.usadas||{};
  var cab=-1, i, c;
  for(i=0;i<grelha.length;i++){
    if((grelha[i]||[]).some(function(v){return flat(v)==="instagram";})){cab=i;break;}
  }
  if(cab<0) return {folha:meta.folha||null,linhaCabecalho:null,publicacoes:[],
                    porMarca:{corp:[],opere:[]},porClassificar:[],faixas:[]};
  var linha=grelha[cab]||[], faixas=[];
  for(c=0;c<linha.length;c++){
    if(vazio(linha[c]) || flat(linha[c])==="instagram") continue;
    faixas.push({coluna:c,rotulo:String(linha[c]),marca:PUB.marcaDeTexto(linha[c])});
  }
  var pubs=[];
  faixas.forEach(function(f){
    for(var r=cab+1;r<grelha.length;r++){
      var row=grelha[r]||[];
      var projeto=row[f.coluna], tipo=row[f.coluna+1], data=row[f.coluna+2];
      if(vazio(projeto)&&vazio(tipo)&&vazio(data)) continue;
      var cel={projeto:ref(f.coluna,r),tipo:ref(f.coluna+1,r),data:ref(f.coluna+2,r)};
      pubs.push({
        id:f.marca+":"+(r+1)+":"+(f.coluna+1), marca:f.marca,
        projeto:vazio(projeto)?null:String(projeto).trim(),
        tipo:vazio(tipo)?null:String(tipo).trim(), data:dataExcel(data),
        dataBruta:vazio(data)?null:data,
        linha:r+1, coluna:f.coluna+1, folha:meta.folha||null,
        celulas:cel,
        edicao:PUB.editabilidade(cel,calculadas,usadas,meta.cadeia),
        fonte:"Organização.xlsx"
      });
    }
  });
  pubs.sort(function(a,b){
    var A=a.data||"9999-99-99", B=b.data||"9999-99-99";
    return A<B?-1:(A>B?1:(a.linha-b.linha));
  });
  var corp=pubs.filter(function(p){return p.marca==="corp";});
  var opere=pubs.filter(function(p){return p.marca==="opere";});
  var pc=pubs.filter(function(p){return p.marca==="por-classificar";});
  return {folha:meta.folha||null,linhaCabecalho:cab+1,publicacoes:pubs,
          porMarca:{corp:corp,opere:opere},porClassificar:pc,faixas:faixas};
};

/* ---------- o que se pode mesmo alterar ---------------------------------
   O livro real tem as datas em corrente: «D19» é «D18+7» e arrasta oito
   linhas por baixo. Duas coisas não se fazem daqui, e é por isto que a
   editabilidade é calculada célula a célula em vez de decidida por campo:

     · uma célula com fórmula não se escreve — substituí-la por um número
       apaga a corrente e ninguém dá por isso até as datas seguintes
       deixarem de andar;
     · uma célula que outra fórmula lê («D18», que a corrente usa) também
       não — escrevê-la moveria as datas de baixo sem as recalcular, e o
       ficheiro ficaria a dizer duas coisas diferentes ao mesmo tempo.

   Sobra o que é mesmo de entrada: projeto, tipo, e as datas soltas. */
PUB.editabilidade=function(celulas,calculadas,usadas,cadeia){
  calculadas=calculadas||{}; usadas=usadas||{};
  var out={};
  ["projeto","tipo","data"].forEach(function(campo){
    var r=celulas[campo];
    if(calculadas[r]){
      out[campo]={pode:false,
        porque:"a célula "+r+" é calculada por fórmula ("+String(calculadas[r]).replace(/^=?/,"")
              +"); anda sozinha quando a data de que depende mudar"};
      return;
    }
    if(!usadas[r]){ out[campo]={pode:true,porque:null}; return; }
    /* Lida por outra fórmula. Se tudo o que a lê for corrente de datas que
       esta app sabe refazer, escreve-se — e diz-se quantas datas andam
       atrás. Se houver uma fórmula que não se saiba recalcular, não. */
    var arrastadas=PUB.arrasto(cadeia,r,0);
    var todasContadas=PUB.arrastoCobreTudo(cadeia,r);
    if(arrastadas.length && todasContadas)
      out[campo]={pode:true,arrasta:arrastadas.length,
        porque:"mover esta data move as "+arrastadas.length+" seguintes, que a app recalcula"};
    else
      out[campo]={pode:false,
        porque:"a célula "+r+" é lida por uma fórmula que esta app não sabe recalcular"};
  });
  return out;
};
/* Toda a gente que lê esta célula, direta ou indiretamente, é corrente de
   datas conhecida? Sem esta pergunta, uma soma qualquer que passasse pela
   célula ficava com o valor velho depois de a mexermos. */
PUB.arrastoCobreTudo=function(cadeia,ref){
  cadeia=cadeia||{};
  var usadas=cadeia.usadas||null;
  var por=cadeia.arrastadosPor||{}, dep=cadeia.depende||{};
  var fila=[ref], vistos={}, ok=true;
  vistos[ref]=true;
  while(fila.length && ok){
    var r=fila.shift();
    var leitores=cadeia.leitores ? (cadeia.leitores[r]||[]) : (por[r]||[]);
    leitores.forEach(function(x){
      if(!dep[x]){ ok=false; return; }
      if(vistos[x]) return;
      vistos[x]=true; fila.push(x);
    });
  }
  return ok;
};

/* A identidade de uma publicação não é a linha: inserir uma linha no Excel
   empurra as de baixo e a app passaria a escrever na publicação errada. O
   que identifica é o conteúdo lido — marca, projeto, tipo e data — e a
   linha é só o sítio onde estava da última vez. Ao gravar confirma-se o
   conteúdo antes de escrever, e se ele andou procura-se onde foi parar. */
PUB.chaveDaPublicacao=function(p){
  if(!p) return null;
  return [p.marca||"", flat(p.projeto), flat(p.tipo), p.data||""].join("|");
};
PUB.localizar=function(modelo,alvo){
  if(!modelo||!alvo) return {estado:"sem-modelo",publicacao:null};
  var lista=modelo.publicacoes||[], chave=PUB.chaveDaPublicacao(alvo);
  var mesmaLinha=lista.filter(function(p){
    return p.marca===alvo.marca && p.linha===alvo.linha && p.coluna===alvo.coluna;
  })[0]||null;
  if(mesmaLinha && PUB.chaveDaPublicacao(mesmaLinha)===chave)
    return {estado:"encontrada",publicacao:mesmaLinha,mudouDeSitio:false};
  var iguais=lista.filter(function(p){return PUB.chaveDaPublicacao(p)===chave;});
  if(iguais.length===1)
    return {estado:"encontrada",publicacao:iguais[0],mudouDeSitio:true};
  if(iguais.length>1)
    return {estado:"ambigua",publicacao:null,
            porque:"há "+iguais.length+" linhas iguais no Excel; não dá para saber qual é esta"};
  return {estado:"desapareceu",publicacao:null,
          porque:"a linha que estava em "+(alvo.celulas?alvo.celulas.projeto:"?")+" já não tem este conteúdo — o ficheiro foi alterado no Excel"};
};

/* ---------- XLSX: ler e voltar a escrever -------------------------------
   Escrever um XLSX à mão só é defensável porque se escreve o mínimo: as
   entradas que não se tocam voltam ao ficheiro com os bytes comprimidos
   originais e o CRC que o próprio ficheiro trazia. Estilos, fórmulas,
   painéis, larguras de coluna e a extensão web do livro não passam por
   aqui — não há nada nesta camada que os possa perder. */
function u16(a,i){return a[i]|(a[i+1]<<8);}
function u32(a,i){return (a[i]|(a[i+1]<<8)|(a[i+2]<<16)|(a[i+3]<<24))>>>0;}
function p16(a,i,v){a[i]=v&255;a[i+1]=(v>>8)&255;}
function p32(a,i,v){a[i]=v&255;a[i+1]=(v>>>8)&255;a[i+2]=(v>>>16)&255;a[i+3]=(v>>>24)&255;}

var TABELA_CRC=null;
function crc32(bytes){
  if(!TABELA_CRC){
    TABELA_CRC=new Uint32Array(256);
    for(var n=0;n<256;n++){
      var c=n;
      for(var k=0;k<8;k++) c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);
      TABELA_CRC[n]=c>>>0;
    }
  }
  var crc=0xFFFFFFFF;
  for(var i=0;i<bytes.length;i++) crc=TABELA_CRC[(crc^bytes[i])&255]^(crc>>>8);
  return (crc^0xFFFFFFFF)>>>0;
}
function inflar(bytes){
  if(typeof DecompressionStream!=="function") return Promise.reject(new Error("Este browser não consegue abrir XLSX localmente."));
  var f=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(f).arrayBuffer().then(function(b){return new Uint8Array(b);});
}
function desinflar(bytes){
  if(typeof CompressionStream!=="function") return Promise.reject(new Error("Este browser não consegue gravar XLSX localmente."));
  var f=new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Response(f).arrayBuffer().then(function(b){return new Uint8Array(b);});
}
function abrirZip(bytes){
  var fim=-1;
  for(var i=bytes.length-22;i>=0&&i>bytes.length-70000;i--){ if(u32(bytes,i)===0x06054b50){fim=i;break;} }
  if(fim<0) return Promise.reject(new Error("Organização.xlsx não é um XLSX válido."));
  var n=u16(bytes,fim+10), off=u32(bytes,fim+16), entradas=[], p=off;
  for(var k=0;k<n;k++){
    if(u32(bytes,p)!==0x02014b50) break;
    var met=u16(bytes,p+10), crc=u32(bytes,p+16), comp=u32(bytes,p+20), desc=u32(bytes,p+24),
        ln=u16(bytes,p+28), le=u16(bytes,p+30), lc=u16(bytes,p+32), lof=u32(bytes,p+42),
        mtempo=u16(bytes,p+12), mdata=u16(bytes,p+14), atrib=u32(bytes,p+38);
    var nome=new TextDecoder().decode(bytes.slice(p+46,p+46+ln));
    entradas.push({nome:nome,met:met,crc:crc,comp:comp,desc:desc,lof:lof,
                   mtempo:mtempo,mdata:mdata,atrib:atrib}); p+=46+ln+le+lc;
  }
  var out={}, seq=Promise.resolve();
  entradas.forEach(function(e){
    seq=seq.then(function(){
      var q=e.lof; if(u32(bytes,q)!==0x04034b50) throw new Error("Entrada XLSX inválida: "+e.nome);
      var ln=u16(bytes,q+26), le=u16(bytes,q+28), ini=q+30+ln+le;
      e.bruto=bytes.slice(ini,ini+e.comp);
      if(e.met===0){out[e.nome]=e.bruto;return;}
      return inflar(e.bruto).then(function(d){out[e.nome]=d;});
    });
  });
  return seq.then(function(){return {ficheiros:out,entradas:entradas};});
}
/* Reescreve o ZIP com as entradas alteradas e devolve os bytes. O que não
   foi tocado é copiado comprimido, tal e qual, com o CRC original. */
function escreverZip(zip,novos){
  var codificador=new TextEncoder();
  var partes=[], seq=Promise.resolve();
  zip.entradas.forEach(function(e){
    seq=seq.then(function(){
      if(!Object.prototype.hasOwnProperty.call(novos,e.nome)){
        partes.push({nome:e.nome,met:e.met,crc:e.crc,comp:e.comp,desc:e.desc,
                     dados:e.bruto,mtempo:e.mtempo,mdata:e.mdata,atrib:e.atrib});
        return null;
      }
      var cru=novos[e.nome];
      if(typeof cru==="string") cru=codificador.encode(cru);
      return desinflar(cru).then(function(z){
        partes.push({nome:e.nome,met:8,crc:crc32(cru),comp:z.length,desc:cru.length,
                     dados:z,mtempo:e.mtempo,mdata:e.mdata,atrib:e.atrib});
      });
    });
  });
  return seq.then(function(){
    var nomes=partes.map(function(p){return codificador.encode(p.nome);});
    var total=0,i;
    for(i=0;i<partes.length;i++) total+=30+nomes[i].length+partes[i].dados.length+46+nomes[i].length;
    total+=22;
    var out=new Uint8Array(total), pos=0, centro=[];
    for(i=0;i<partes.length;i++){
      var pt=partes[i], nm=nomes[i];
      centro.push(pos);
      p32(out,pos,0x04034b50); p16(out,pos+4,20); p16(out,pos+6,0); p16(out,pos+8,pt.met);
      p16(out,pos+10,pt.mtempo); p16(out,pos+12,pt.mdata);
      p32(out,pos+14,pt.crc); p32(out,pos+18,pt.comp); p32(out,pos+22,pt.desc);
      p16(out,pos+26,nm.length); p16(out,pos+28,0);
      out.set(nm,pos+30); pos+=30+nm.length;
      out.set(pt.dados,pos); pos+=pt.dados.length;
    }
    var inicioCentro=pos;
    for(i=0;i<partes.length;i++){
      var q=partes[i], n2=nomes[i];
      p32(out,pos,0x02014b50); p16(out,pos+4,20); p16(out,pos+6,20); p16(out,pos+8,0);
      p16(out,pos+10,q.met); p16(out,pos+12,q.mtempo); p16(out,pos+14,q.mdata);
      p32(out,pos+16,q.crc); p32(out,pos+20,q.comp); p32(out,pos+24,q.desc);
      p16(out,pos+28,n2.length); p16(out,pos+30,0); p16(out,pos+32,0);
      p16(out,pos+34,0); p16(out,pos+36,0); p32(out,pos+38,q.atrib||0);
      p32(out,pos+42,centro[i]);
      out.set(n2,pos+46); pos+=46+n2.length;
    }
    p32(out,pos,0x06054b50); p16(out,pos+4,0); p16(out,pos+6,0);
    p16(out,pos+8,partes.length); p16(out,pos+10,partes.length);
    p32(out,pos+12,pos-inicioCentro); p32(out,pos+16,inicioCentro); p16(out,pos+20,0);
    return out.slice(0,pos+22);
  });
}
function texto(f,n){ return f[n] ? new TextDecoder("utf-8").decode(f[n]) : ""; }
function partilhadas(xml){
  var out=[], re=/<si>([\s\S]*?)<\/si>/g, m;
  while((m=re.exec(xml))!==null){
    var ts=m[1].match(/<t[^>]*>[\s\S]*?<\/t>/g)||[];
    out.push(xmlDes(ts.map(function(x){return x.replace(/^<t[^>]*>|<\/t>$/g,"");}).join("")));
  }
  return out;
}
function colunaNum(refa){
  var m=String(refa||"").match(/^([A-Z]+)/), n=0;
  if(!m) return 0;
  for(var i=0;i<m[1].length;i++) n=n*26+(m[1].charCodeAt(i)-64);
  return n-1;
}
function grelhaDaFolha(xml,ss){
  var linhas={}, maxR=-1,maxC=-1, calculadas={}, re=/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,m;
  while((m=re.exec(xml))!==null){
    var at=m[1]||"", rm=at.match(/\br="([A-Z]+\d+)"/);
    if(!rm) continue;
    var rr=parseInt(rm[1].replace(/\D/g,""),10)-1, cc=colunaNum(rm[1]);
    var dentro=m[2]||"", tm=at.match(/\bt="([^"]+)"/), vm=dentro.match(/<v>([\s\S]*?)<\/v>/), val=null;
    var fm=dentro.match(/<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/);
    if(fm) calculadas[rm[1]]=fm[2]?xmlDes(fm[2]):"partilhada";
    if(tm&&tm[1]==="s"&&vm) val=ss[+vm[1]]==null?null:ss[+vm[1]];
    else if(tm&&(tm[1]==="inlineStr"||tm[1]==="str")){
      var ts=dentro.match(/<t[^>]*>([\s\S]*?)<\/t>/); val=ts?xmlDes(ts[1]):(vm?xmlDes(vm[1]):null);
    }else if(vm){ val=Number(vm[1]); if(!isFinite(val)) val=xmlDes(vm[1]); }
    (linhas[rr]||(linhas[rr]={}))[cc]=val; if(rr>maxR)maxR=rr;if(cc>maxC)maxC=cc;
  }
  var grid=[];
  for(var r=0;r<=maxR;r++){
    var row=[]; for(var c=0;c<=maxC;c++) row.push(linhas[r]&&linhas[r][c]!==undefined?linhas[r][c]:null);
    grid.push(row);
  }
  var leitores=PUB.quemLeCadaCelula(xml), usadas={};
  Object.keys(leitores).forEach(function(r){ usadas[r]=true; });
  var cadeia=PUB.cadeiaDeDatas(xml);
  cadeia.leitores=leitores;
  return {grelha:grid,calculadas:calculadas,usadas:usadas,cadeia:cadeia};
}

/* ---------- a corrente das datas, lida como ela é ------------------------
   No livro do atelier as datas encadeiam-se: «D19 = D18+7», e a fórmula é
   partilhada até «D26». Uma fórmula partilhada não se repete no ficheiro —
   o filho traz só o «si» do pai, e o texto tem de ser trasladado para a
   linha dele. É isso que se faz aqui, e faz-se porque sem isto a app não
   sabe que mexer em D18 mexe em oito datas.

   Só se reconhece o que se sabe recalcular sem margem para erro: uma
   célula cuja fórmula é «outra célula + N dias». Qualquer outra fórmula
   fica de fora — não se adivinha um motor de cálculo. */
function refParaXY(r){
  var m=String(r||"").match(/^([A-Z]+)(\d+)$/);
  if(!m) return null;
  return {coluna:colunaNum(m[1]), linha:parseInt(m[2],10)};
}
function xyParaRef(c,l){ return colLetras(c)+String(l); }
/* Trasladar uma fórmula partilhada: as referências relativas andam com a
   distância entre o pai e o filho. As absolutas («$D$18») não andam. */
function trasladar(formula,de,para){
  var a=refParaXY(de), b=refParaXY(para);
  if(!a||!b) return formula;
  var dc=b.coluna-a.coluna, dl=b.linha-a.linha;
  return String(formula).replace(/(\$?)([A-Z]{1,3})(\$?)(\d{1,7})/g,
    function(todo,fixaC,col,fixaL,lin){
      var c=fixaC?colunaNum(col):(colunaNum(col)+dc);
      var l=fixaL?parseInt(lin,10):(parseInt(lin,10)+dl);
      if(c<0||l<1) return todo;
      return fixaC+colLetras(c)+fixaL+String(l);
    });
}
PUB.trasladarFormula=trasladar;
PUB.cadeiaDeDatas=function(xml){
  var pais={}, celulas=[], re=/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, m;
  while((m=re.exec(String(xml||"")))!==null){
    var at=m[1]||"", rm=at.match(/\br="([A-Z]+\d+)"/);
    if(!rm) continue;
    var dentro=m[2]||"";
    var fm=dentro.match(/<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/);
    if(!fm) continue;
    var atrF=fm[1]||"", texto=fm[2]?xmlDes(fm[2]):null;
    var si=atrF.match(/\bsi="(\d+)"/);
    if(texto && si) pais[si[1]]={ref:rm[1],texto:texto};
    celulas.push({ref:rm[1],texto:texto,si:si?si[1]:null});
  }
  var depende={}, arrastadosPor={};
  celulas.forEach(function(c){
    var texto=c.texto;
    if(!texto && c.si && pais[c.si]) texto=trasladar(pais[c.si].texto,pais[c.si].ref,c.ref);
    if(!texto) return;
    var t=texto.replace(/\s+/g,"");
    var mm=t.match(/^\$?([A-Z]{1,3})\$?(\d{1,7})\+(\d{1,4})$/);
    if(!mm) return;
    var base=mm[1]+mm[2], mais=parseInt(mm[3],10);
    depende[c.ref]={base:base,mais:mais};
    (arrastadosPor[base]||(arrastadosPor[base]=[])).push(c.ref);
  });
  return {depende:depende,arrastadosPor:arrastadosPor};
};
/* Dada uma célula que mudou de valor, que mais muda por arrasto — e para
   quanto. Percorre a corrente para a frente, sem voltar atrás: uma
   fórmula que dependesse de si própria pararia aqui em vez de andar sem
   fim. */
PUB.arrasto=function(cadeia,ref,valor){
  cadeia=cadeia||{}; var por=cadeia.arrastadosPor||{}, dep=cadeia.depende||{};
  var saida=[], vistos={}, fila=[{ref:ref,valor:valor}];
  vistos[ref]=true;
  while(fila.length){
    var atual=fila.shift();
    (por[atual.ref]||[]).forEach(function(filho){
      if(vistos[filho]) return;
      vistos[filho]=true;
      var v=atual.valor+(dep[filho]?dep[filho].mais:0);
      saida.push({ref:filho,valor:v});
      fila.push({ref:filho,valor:v});
    });
  }
  return saida;
};
/* Que células é que as fórmulas da folha leem. Sem isto, escrever «D18»
   parecia inofensivo — é a âncora de que dependem oito datas. */
/* Quem lê cada célula, com as fórmulas partilhadas já trasladadas para a
   linha de cada uma. «celulasLidasPorFormulas» responde «alguém lê?»; isto
   responde «quem», que é o que faz falta para saber se o arrasto de uma
   data cobre tudo o que dela depende. */
PUB.quemLeCadaCelula=function(xml){
  var pais={}, celulas=[], re=/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, m;
  while((m=re.exec(String(xml||"")))!==null){
    var at=m[1]||"", rm=at.match(/\br="([A-Z]+\d+)"/);
    if(!rm) continue;
    var fm=(m[2]||"").match(/<f\b([^>]*?)(?:\/>|>([\s\S]*?)<\/f>)/);
    if(!fm) continue;
    var texto=fm[2]?xmlDes(fm[2]):null, si=(fm[1]||"").match(/\bsi="(\d+)"/);
    if(texto && si) pais[si[1]]={ref:rm[1],texto:texto};
    celulas.push({ref:rm[1],texto:texto,si:si?si[1]:null});
  }
  var leitores={};
  celulas.forEach(function(c){
    var texto=c.texto;
    if(!texto && c.si && pais[c.si]) texto=PUB.trasladarFormula(pais[c.si].texto,pais[c.si].ref,c.ref);
    if(!texto) return;
    PUB.refsDaFormula(texto).forEach(function(r){
      if(r===c.ref) return;
      (leitores[r]||(leitores[r]=[])).push(c.ref);
    });
  });
  return leitores;
};
/* As células que uma fórmula nomeia, com os intervalos abertos. */
PUB.refsDaFormula=function(f){
  var fora=[], re=/\$?([A-Z]{1,3})\$?(\d{1,7})(?:\s*:\s*\$?([A-Z]{1,3})\$?(\d{1,7}))?/g, x;
  while((x=re.exec(String(f||"")))!==null){
    if(!x[3]){ fora.push(x[1]+x[2]); continue; }
    var c1=colunaNum(x[1]), c2=colunaNum(x[3]);
    var l1=parseInt(x[2],10), l2=parseInt(x[4],10);
    if((Math.abs(c2-c1)+1)*(Math.abs(l2-l1)+1)>4000) continue;
    for(var c=Math.min(c1,c2);c<=Math.max(c1,c2);c++)
      for(var l=Math.min(l1,l2);l<=Math.max(l1,l2);l++) fora.push(colLetras(c)+l);
  }
  return fora;
};
PUB.celulasLidasPorFormulas=function(xml){
  var usadas={}, re=/<f\b[^>]*>([\s\S]*?)<\/f>/g, m;
  function marcar(r){ usadas[r]=true; }
  function intervalo(a,b){
    var c1=colunaNum(a), c2=colunaNum(b);
    var r1=parseInt(a.replace(/\D/g,""),10), r2=parseInt(b.replace(/\D/g,""),10);
    if(!isFinite(r1)||!isFinite(r2)) return;
    if((c2-c1)*(r2-r1)>4000) return;
    for(var c=Math.min(c1,c2);c<=Math.max(c1,c2);c++)
      for(var r=Math.min(r1,r2);r<=Math.max(r1,r2);r++) marcar(colLetras(c)+r);
  }
  while((m=re.exec(String(xml||"")))!==null){
    var f=xmlDes(m[1]), re2=/\$?([A-Z]{1,3})\$?(\d{1,7})(?:\s*:\s*\$?([A-Z]{1,3})\$?(\d{1,7}))?/g, x;
    while((x=re2.exec(f))!==null){
      if(x[3]) intervalo(x[1]+x[2], x[3]+x[4]);
      else marcar(x[1]+x[2]);
    }
  }
  return usadas;
};
function folhaDoLivro(f){
  var wb=texto(f,"xl/workbook.xml"), rel=texto(f,"xl/_rels/workbook.xml.rels"), m, rid=null, nome=null;
  var re=/<sheet\b([^>]+)\/>/g;
  while((m=re.exec(wb))!==null){
    var nm=m[1].match(/\bname="([^"]+)"/), id=m[1].match(/\br:id="([^"]+)"/);
    if(!nm||!id) continue;
    if(nome===null){nome=xmlDes(nm[1]);rid=id[1];}
    if(/organiza[cç][aã]o/i.test(xmlDes(nm[1]))){nome=xmlDes(nm[1]);rid=id[1];break;}
  }
  if(!rid) throw new Error("Organização.xlsx não tem folha legível.");
  var rr=new RegExp('<Relationship\\b[^>]*\\bId="'+rid.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+'"[^>]*\\bTarget="([^"]+)"[^>]*/>');
  var rm=rel.match(rr); if(!rm) throw new Error("Não encontrei a folha editorial no Excel.");
  var alvo=rm[1].replace(/^\//,""); if(alvo.indexOf("xl/")!==0) alvo="xl/"+alvo;
  return {nome:nome,caminho:alvo};
}
PUB.lerArrayBuffer=function(ab,nome){
  var bytes=new Uint8Array(ab);
  return abrirZip(bytes).then(function(zip){
    var f=zip.ficheiros;
    var sh=folhaDoLivro(f), ss=partilhadas(texto(f,"xl/sharedStrings.xml"));
    var lida=grelhaDaFolha(texto(f,sh.caminho),ss);
    var cadeia=lida.cadeia||{};
    var m=PUB.modeloDaGrelha(lida.grelha,{folha:sh.nome,calculadas:lida.calculadas,
                                          usadas:lida.usadas,cadeia:cadeia});
    m.ficheiro=nome||"Organização.xlsx";
    m.livro={zip:zip,folha:sh.caminho,xml:texto(f,sh.caminho),
             calculadas:lida.calculadas,usadas:lida.usadas,cadeia:cadeia};
    return m;
  });
};
PUB.lerFicheiro=function(file){
  if(!file || typeof file.arrayBuffer!=="function") return Promise.reject(new Error("Escolha o ficheiro Organização.xlsx."));
  return file.arrayBuffer().then(function(ab){
    var m=PUB.lerArrayBuffer(ab,file.name);
    return m.then(function(mm){
      mm.assinatura={nome:file.name||null,tamanho:file.size||null,
                     alteradoEm:file.lastModified||null};
      return mm;
    });
  });
};

/* ---------- escrever uma célula sem tocar no resto ----------------------
   Substitui-se o miolo do «<c>» e mantêm-se os atributos — o «s=» é o
   estilo, e é dele que vem o formato de data. Texto entra como cadeia
   embutida em vez de ir à tabela partilhada: poupa mexer num segundo
   ficheiro do livro, e o Excel converte-a na gravação seguinte. */
function xmlEsc(s){
  return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
PUB.miolo=function(valor,tipo){
  if(valor===null||valor===undefined||String(valor)==="") return {atr:"",dentro:""};
  if(tipo==="numero") return {atr:"",dentro:"<v>"+xmlEsc(valor)+"</v>"};
  return {atr:' t="inlineStr"',dentro:"<is><t xml:space=\"preserve\">"+xmlEsc(valor)+"</t></is>"};
};
PUB.escreverCelula=function(xml,refa,valor,tipo){
  var esc=String(refa).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  var re=new RegExp('<c\\b([^>]*\\br="'+esc+'"[^>]*?)(\\/>|>[\\s\\S]*?<\\/c>)');
  var m=String(xml).match(re);
  if(!m) return {ok:false,xml:xml,porque:"a célula "+refa+" não existe na folha"};
  var atrib=m[1].replace(/\s*\bt="[^"]*"/g,"").replace(/\s+$/,"");
  var novo=PUB.miolo(valor,tipo);
  var subs=novo.dentro
    ? "<c"+atrib+novo.atr+">"+novo.dentro+"</c>"
    : "<c"+atrib+"/>";
  return {ok:true,xml:xml.slice(0,m.index)+subs+xml.slice(m.index+m[0].length)};
};

/* ---------- o plano de uma gravação -------------------------------------
   Separado da gravação para poder ser lido, testado e mostrado antes de
   alguém carregar em «Guardar». */
PUB.EPOCA_EXCEL=EPOCA;
PUB.deSerieExcel=function(n){
  if(typeof n!=="number"||!isFinite(n)) return "";
  return new Date(EPOCA+Math.round(n*UM_DIA)).toISOString().slice(0,10);
};
PUB.paraSerieExcel=function(iso){
  var m=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m) return null;
  var d=Date.UTC(+m[1],+m[2]-1,+m[3]);
  return Math.round((d-EPOCA)/UM_DIA);
};
/* Escrever o valor de uma célula com fórmula sem lhe tocar na fórmula: o
   «<f>» fica, o «<v>» — que é a cópia que o Excel guarda do resultado —
   passa a ser o novo. Não se converte nenhuma fórmula em número; escreve-se
   ao lado dela o que ela dá. */
PUB.escreverValorCalculado=function(xml,refa,valor){
  var esc=String(refa).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  var re=new RegExp('(<c\\b[^>]*\\br="'+esc+'"[^>]*>)([\\s\\S]*?)(<\\/c>)');
  var m=String(xml).match(re);
  if(!m) return {ok:false,xml:xml,porque:"a célula calculada "+refa+" não existe na folha"};
  if(m[2].indexOf("<f")<0) return {ok:false,xml:xml,porque:"a célula "+refa+" já não tem fórmula"};
  var dentro=m[2].replace(/<v>[\s\S]*?<\/v>/,"");
  var novo=m[1]+dentro+"<v>"+xmlEsc(valor)+"</v>"+m[3];
  return {ok:true,xml:xml.slice(0,m.index)+novo+xml.slice(m.index+m[0].length)};
};

PUB.planoDeEdicao=function(pub,mudancas,cadeia,vizinhas){
  var alteracoes=[], recusas=[], avisos=[];
  if(!pub) return {alteracoes:alteracoes,recusas:[{campo:null,porque:"publicação desconhecida"}]};
  Object.keys(mudancas||{}).forEach(function(campo){
    if(["projeto","tipo","data"].indexOf(campo)<0){
      recusas.push({campo:campo,porque:"campo sem sítio conhecido no Organização.xlsx"});
      return;
    }
    var novo=mudancas[campo]; if(typeof novo==="string") novo=novo.trim();
    var atual=pub[campo]==null?"":String(pub[campo]);
    if(String(novo==null?"":novo)===atual) return;
    var pode=(pub.edicao&&pub.edicao[campo])||{pode:true};
    if(!pode.pode){ recusas.push({campo:campo,porque:pode.porque}); return; }
    if(campo==="data"){
      var serie=novo?PUB.paraSerieExcel(novo):null;
      if(novo && serie===null){ recusas.push({campo:campo,porque:"data inválida: use AAAA-MM-DD"}); return; }
      alteracoes.push({campo:campo,ref:pub.celulas.data,valor:serie,tipo:"numero",mostra:novo||""});
      /* A corrente anda atrás. Escreve-se o valor que cada fórmula passa a
         dar, sem lhe tocar na fórmula — senão o ficheiro ficava a dizer
         uma data no ecrã e outra na fórmula até alguém abrir o Excel. */
      if(serie!==null) PUB.arrasto(cadeia,pub.celulas.data,serie).forEach(function(a){
        alteracoes.push({campo:"data-em-cadeia",ref:a.ref,valor:a.valor,
                         tipo:"calculado",arrasto:true,
                         mostra:PUB.deSerieExcel(a.valor)});
      });
    }else{
      alteracoes.push({campo:campo,ref:pub.celulas[campo],valor:novo||null,tipo:"texto",mostra:novo||""});
    }
  });
  /* Mover uma corrente pode fazer duas publicações cair no mesmo dia. Não
     é erro nenhum — é uma consequência que se vê depois de gravar, e mais
     vale vê-la antes. */
  var porData={};
  (vizinhas||[]).forEach(function(p){
    if(p && p.data) (porData[p.data]||(porData[p.data]=[])).push(p);
  });
  var mexidas={};
  alteracoes.forEach(function(a){ if(a.mostra) mexidas[a.ref]=a.mostra; });
  Object.keys(mexidas).forEach(function(ref){
    var d=mexidas[ref];
    var outras=(porData[d]||[]).filter(function(p){
      return p.celulas && p.celulas.data!==ref && !mexidas[p.celulas.data];
    });
    if(outras.length)
      avisos.push("a " + d.split("-").reverse().join("-") + " fica com duas publicações: "
        + outras.map(function(p){return p.projeto||"—";}).join(", ") + " e esta");
  });
  return {alteracoes:alteracoes,recusas:recusas,avisos:avisos};
};

/* ---------- uma publicação nova ----------------------------------------
   Editar uma linha é escrever numa célula que já existe. Acrescentar uma
   é outra coisa, e por isso tem código próprio: pode haver uma linha na
   folha com as células da faixa vazias — é o caso da faixa OPERE, que
   acaba antes da CO.RP — e nesse caso escreve-se lá, sem mexer na
   estrutura. Só quando a folha acaba mesmo é que nasce uma linha nova.

   A data vai como valor e não como fórmula. É o que o próprio livro já
   faz na última linha, e estender uma fórmula partilhada obrigava a mexer
   no alcance dela — mais risco do que aquilo vale. */
PUB.faixaDaMarca=function(modelo,marca){
  return ((modelo&&modelo.faixas)||[]).filter(function(f){return f.marca===marca;})[0]||null;
};
PUB.linhaParaNova=function(modelo,marca){
  var faixa=PUB.faixaDaMarca(modelo,marca);
  if(!faixa) return null;
  var daFaixa=(modelo.publicacoes||[]).filter(function(p){return p.coluna===faixa.coluna+1;});
  var ultima=daFaixa.reduce(function(a,p){return Math.max(a,p.linha);},modelo.linhaCabecalho||0);
  var maxFolha=(modelo.publicacoes||[]).reduce(function(a,p){return Math.max(a,p.linha);},modelo.linhaCabecalho||0);
  return {linha:ultima+1, coluna:faixa.coluna, existe:(ultima+1)<=maxFolha,
          celulas:{projeto:ref(faixa.coluna,ultima), tipo:ref(faixa.coluna+1,ultima),
                   data:ref(faixa.coluna+2,ultima)}};
};
/* Uma linha que existe pode não ter a célula: o Excel omite as vazias que
   nunca foram tocadas. Antes de escrever numa delas, cria-se — vazia, na
   ordem certa das colunas, com o estilo da célula de cima para a linha não
   sair com outro aspeto. */
PUB.garantirCelula=function(xml,refa){
  var alvo=String(xml);
  var esc=String(refa).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  if(new RegExp('<c\\b[^>]*\\br="'+esc+'"').test(alvo)) return {ok:true,xml:alvo,criou:false};
  var xy=refParaXY(refa);
  if(!xy) return {ok:false,xml:alvo,porque:"referência inválida: "+refa};
  var mLinha=alvo.match(new RegExp('(<row\\b[^>]*\\br="'+xy.linha+'"[^>]*>)([\\s\\S]*?)(<\\/row>)'));
  if(!mLinha) return {ok:false,xml:alvo,porque:"a linha "+xy.linha+" não existe na folha"};
  var estilo=null;
  var acima=alvo.match(new RegExp('<c\\b([^>]*\\br="'+colLetras(xy.coluna)+(xy.linha-1)+'"[^>]*?)(?:\\/>|>)'));
  if(acima){ var sm=acima[1].match(/\bs="(\d+)"/); if(sm) estilo=sm[1]; }
  var nova='<c r="'+refa+'"'+(estilo?(' s="'+estilo+'"'):"")+'/>';
  var dentro=mLinha[2], posto=false, saida="";
  var re=/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g, m, fim=0;
  while((m=re.exec(dentro))!==null){
    var rm=m[1].match(/\br="([A-Z]+)\d+"/);
    if(!posto && rm && colunaNum(rm[1])>xy.coluna){
      saida+=dentro.slice(fim,m.index)+nova; fim=m.index; posto=true;
    }
  }
  saida+=dentro.slice(fim);
  if(!posto) saida+=nova;
  var novaLinha=mLinha[1]+saida+mLinha[3];
  return {ok:true,criou:true,
          xml:alvo.slice(0,mLinha.index)+novaLinha+alvo.slice(mLinha.index+mLinha[0].length)};
};

/* Acrescentar uma linha à folha: entra antes do fecho do «sheetData», com
   os estilos copiados da linha de cima — uma linha nova com outro aspeto
   dava-se logo a ver — e o «dimension» passa a contá-la. */
PUB.acrescentarLinha=function(xml,linha,valores,modeloDaLinha){
  var alvo=String(xml);
  if(new RegExp('<row\\b[^>]*\\br="'+linha+'"').test(alvo))
    return {ok:false,xml:xml,porque:"a linha "+linha+" já existe na folha"};
  var acima=alvo.match(new RegExp('<row\\b[^>]*\\br="'+(linha-1)+'"[^>]*>([\\s\\S]*?)<\\/row>'));
  var estilos={};
  if(acima){
    var re=/<c\b([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g, m;
    while((m=re.exec(acima[1]))!==null){
      var rm=m[1].match(/\br="([A-Z]+)\d+"/), sm=m[1].match(/\bs="(\d+)"/);
      if(rm) estilos[rm[1]]=sm?sm[1]:null;
    }
  }
  var colunas=Object.keys(valores).sort(function(a,b){return colunaNum(a)-colunaNum(b);});
  var todas=Object.keys(estilos).length?Object.keys(estilos):colunas;
  todas=todas.slice().sort(function(a,b){return colunaNum(a)-colunaNum(b);});
  var celulas=todas.map(function(col){
    var r=col+linha, est=estilos[col]?(' s="'+estilos[col]+'"'):"";
    var v=valores[col];
    if(v===undefined||v===null||v==="") return '<c r="'+r+'"'+est+'/>';
    var miolo=PUB.miolo(v.valor,v.tipo);
    return '<c r="'+r+'"'+est+miolo.atr+'>'+miolo.dentro+'</c>';
  }).join("");
  var spans=(modeloDaLinha&&modeloDaLinha.spans)||("1:"+String(todas.length||1));
  var nova='<row r="'+linha+'" spans="'+spans+'">'+celulas+'</row>';
  var fecho=alvo.lastIndexOf("</sheetData>");
  if(fecho<0) return {ok:false,xml:xml,porque:"a folha não tem «sheetData»"};
  alvo=alvo.slice(0,fecho)+nova+alvo.slice(fecho);
  alvo=alvo.replace(/<dimension ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\/>/,function(t,c1,l1,c2,l2){
    return (parseInt(l2,10)>=linha) ? t : '<dimension ref="'+c1+l1+':'+c2+linha+'"/>';
  });
  return {ok:true,xml:alvo};
};

/* ---------- o que publicar a seguir, proposto -------------------------
   Uma proposta não é um facto, e não se escreve sozinha: aparece no ecrã
   com a razão à frente, com os campos abertos para trocar, e só entra no
   ficheiro quando alguém carregar em aceitar.

   O cálculo é aritmética sobre o que já está no livro e na carteira —
   cadência das datas, quem foi publicado e há quanto tempo. Não usa
   modelo nenhum de linguagem e não gasta créditos: uma função de gestão
   que precisasse de uma API para funcionar deixava de funcionar no dia em
   que a API falhasse. */
PUB.cadencia=function(modelo,marca){
  var datas=((modelo&&modelo.porMarca&&modelo.porMarca[marca])||[])
    .map(function(p){return p.data;}).filter(Boolean).sort();
  if(datas.length<2) return 7;
  var contagem={}, i;
  for(i=1;i<datas.length;i++){
    var d=Math.round((Date.parse(datas[i]+"T00:00:00Z")-Date.parse(datas[i-1]+"T00:00:00Z"))/UM_DIA);
    if(d>0) contagem[d]=(contagem[d]||0)+1;
  }
  var melhor=7, quantas=0;
  Object.keys(contagem).forEach(function(d){
    if(contagem[d]>quantas || (contagem[d]===quantas && +d<melhor)){ melhor=+d; quantas=contagem[d]; }
  });
  return melhor;
};
function somarDias(iso,dias){
  var t=Date.parse(String(iso)+"T00:00:00Z");
  if(!isFinite(t)) return null;
  return new Date(t+dias*UM_DIA).toISOString().slice(0,10);
}
PUB.propostas=function(modelo,marca,opcoes){
  opcoes=opcoes||{};
  var candidatos=opcoes.projetos||[], quantas=opcoes.quantas||3;
  var hoje=opcoes.hoje||new Date().toISOString().slice(0,10);
  var daFaixa=(modelo&&modelo.porMarca&&modelo.porMarca[marca])||[];
  if(!PUB.faixaDaMarca(modelo,marca))
    return {propostas:[],porque:"o Excel não tem faixa para "+marca};
  var cadencia=PUB.cadencia(modelo,marca);
  var ultima=daFaixa.map(function(p){return p.data;}).filter(Boolean).sort().slice(-1)[0]||hoje;
  var partida=(ultima<hoje)?hoje:ultima;

  /* o histórico de cada projeto, lido do próprio calendário */
  var visto={}, tiposPorProjeto={}, tiposDaFaixa={};
  daFaixa.forEach(function(p){
    var k=flat(p.projeto);
    if(k && (!visto[k] || p.data>visto[k])) visto[k]=p.data||"";
    if(k && p.tipo){
      (tiposPorProjeto[k]||(tiposPorProjeto[k]={}))[p.tipo]=(tiposPorProjeto[k][p.tipo]||0)+1;
      tiposDaFaixa[p.tipo]=(tiposDaFaixa[p.tipo]||0)+1;
    }
  });
  function maisUsado(mapa){
    var melhor=null,n=0;
    Object.keys(mapa||{}).forEach(function(t){ if(mapa[t]>n){melhor=t;n=mapa[t];} });
    return melhor;
  }
  var tipoDaFaixa=maisUsado(tiposDaFaixa);

  var fila=candidatos.map(function(c){
    var nome=(typeof c==="string")?c:(c&&c.nome);
    var k=flat(nome);
    var ultimaVez=visto[k]||null;
    var agendado=ultimaVez && ultimaVez>=hoje;
    return {nome:nome, chave:k, ultimaVez:ultimaVez, agendado:!!agendado,
            tipo:maisUsado(tiposPorProjeto[k])||tipoDaFaixa||null};
  }).filter(function(c){ return c.nome && !c.agendado; });

  fila.sort(function(a,b){
    if(!a.ultimaVez && b.ultimaVez) return -1;
    if(a.ultimaVez && !b.ultimaVez) return 1;
    if(a.ultimaVez!==b.ultimaVez) return a.ultimaVez<b.ultimaVez?-1:1;
    return a.chave<b.chave?-1:1;
  });

  var saida=[], data=partida;
  fila.slice(0,quantas).forEach(function(c){
    data=somarDias(data,cadencia);
    saida.push({projeto:c.nome, tipo:c.tipo, data:data, marca:marca,
      porque: c.ultimaVez
        ? ("a última vez no calendário foi a "+c.ultimaVez.split("-").reverse().join("-"))
        : "nunca apareceu no calendário",
      cadencia:cadencia});
  });
  return {propostas:saida, cadencia:cadencia, partida:partida,
          porque: saida.length ? null
            : (candidatos.length ? "todos os projetos já estão agendados" : "não há projetos para propor")};
};

/* ---------- o que é comum às duas plataformas ---------------------------
   Desktop e telemóvel alcançam o ficheiro de maneiras diferentes — um
   manípulo do browser, um PUT no Graph — e param aí. Tudo o que decide o
   que se escreve vive nestas três funções, que os dois usam: aplicar as
   alterações ao XML, montar o ZIP de volta, e montar o plano de uma linha
   nova. Duas cópias destas regras acabariam por discordar. */
PUB.aplicarAlteracoes=function(xml,alteracoes){
  var i;
  for(i=0;i<(alteracoes||[]).length;i++){
    var a=alteracoes[i];
    var r=(a.tipo==="calculado")
      ? PUB.escreverValorCalculado(xml,a.ref,a.valor)
      : PUB.escreverCelula(xml,a.ref,a.valor,a.tipo);
    if(!r.ok) return {ok:false,xml:xml,porque:r.porque};
    xml=r.xml;
  }
  return {ok:true,xml:xml};
};
PUB.bytesComXml=function(modelo,xml){
  var novos={}; novos[modelo.livro.folha]=xml;
  return escreverZip(modelo.livro.zip,novos);
};
PUB.bytesComAlteracoes=function(modelo,alteracoes){
  var r=PUB.aplicarAlteracoes(modelo.livro.xml,alteracoes);
  if(!r.ok) return Promise.resolve({ok:false,porque:r.porque});
  return PUB.bytesComXml(modelo,r.xml).then(function(b){ return {ok:true,bytes:b}; });
};
/* O plano de uma linha nova: onde entra e como fica o XML. Devolve a razão
   em vez de atirar, porque as razões são para mostrar. */
PUB.planoDeLinhaNova=function(modelo,marca,dados){
  dados=dados||{};
  if(!String(dados.projeto||"").trim())
    return {ok:false,porque:"uma publicação sem projeto não se escreve"};
  var serie=dados.data?PUB.paraSerieExcel(dados.data):null;
  if(dados.data && serie===null)
    return {ok:false,porque:"data inválida: use AAAA-MM-DD"};
  var sitio=PUB.linhaParaNova(modelo,marca);
  if(!sitio) return {ok:false,porque:"o Excel não tem faixa para "+marca};
  var xml=modelo.livro.xml, i;
  var partes=[["projeto",dados.projeto,"texto"],["tipo",dados.tipo,"texto"],
              ["data",serie,"numero"]];
  if(sitio.existe){
    for(i=0;i<partes.length;i++){
      var alvo=sitio.celulas[partes[i][0]];
      var g=PUB.garantirCelula(xml,alvo);
      if(!g.ok) return {ok:false,porque:g.porque};
      var r=PUB.escreverCelula(g.xml,alvo,partes[i][1],partes[i][2]);
      if(!r.ok) return {ok:false,porque:r.porque};
      xml=r.xml;
    }
  }else{
    var valores={};
    valores[colLetras(sitio.coluna)]={valor:dados.projeto,tipo:"texto"};
    valores[colLetras(sitio.coluna+1)]={valor:dados.tipo,tipo:"texto"};
    valores[colLetras(sitio.coluna+2)]={valor:serie,tipo:"numero"};
    var rl=PUB.acrescentarLinha(xml,sitio.linha,valores);
    if(!rl.ok) return {ok:false,porque:rl.porque};
    xml=rl.xml;
  }
  return {ok:true,xml:xml,sitio:sitio};
};

/* Gravar uma publicação nova. O mesmo cuidado da edição: relê-se, escreve-se
   e volta a ler-se para confirmar. */
PUB.gravarNova=function(fonte,marca,dados){
  if(!fonte||!fonte.handle)
    return Promise.reject(new Error("Sem ligação de escrita ao ficheiro. Use «Ligar Organização.xlsx» e autorize a gravação."));
  var h=fonte.handle;
  dados=dados||{};
  return Promise.resolve(
      typeof h.requestPermission==="function" ? h.requestPermission({mode:"readwrite"}) : "granted")
    .then(function(p){
      if(p!=="granted") throw new Error("Permissão de escrita recusada pelo browser.");
      return h.getFile().then(PUB.lerFicheiro);
    })
    .then(function(fresco){
      var plano=PUB.planoDeLinhaNova(fresco,marca,dados);
      if(!plano.ok) return {ok:false,modelo:fresco,porque:plano.porque};
      return PUB.bytesComXml(fresco,plano.xml)
        .then(function(bytes){
          return h.createWritable().then(function(w){
            return Promise.resolve(w.write(bytes)).then(function(){return w.close();});
          });
        })
        .then(function(){ return h.getFile().then(PUB.lerFicheiro); })
        .then(function(depois){
          var achada=PUB.localizar(depois,{marca:marca,linha:plano.sitio.linha,
            coluna:plano.sitio.coluna+1, projeto:dados.projeto, tipo:dados.tipo,
            data:dados.data||null, celulas:plano.sitio.celulas});
          if(achada.estado!=="encontrada")
            return {ok:false,modelo:depois,
                    porque:"escreveu, mas a releitura não confirmou a linha nova — verifique o Excel"};
          return {ok:true,modelo:depois,publicacao:achada.publicacao,
                  linhaNova:!plano.sitio.existe,celulas:plano.sitio.celulas};
        });
    });
};

/* ---------- gravar ------------------------------------------------------
   A ordem importa e é a razão de haver aqui tantos passos: relê-se o
   ficheiro do disco antes de escrever (o Excel pode ter mexido nele desde
   que a app o leu), confirma-se que a linha continua a ser aquela linha,
   escreve-se, e só depois de reler outra vez é que se diz que gravou.
   Dizer «guardado» antes desta última leitura seria dizer o que não se
   sabe. */
PUB.gravar=function(fonte,alvo,mudancas){
  if(!fonte||!fonte.handle)
    return Promise.reject(new Error("Sem ligação de escrita ao ficheiro. Use «Ligar Organização.xlsx» e autorize a gravação."));
  if(typeof fonte.handle.createWritable!=="function")
    return Promise.reject(new Error("Este browser não deixa gravar no ficheiro local. Abra no OneDrive para editar."));
  var h=fonte.handle, plano=null, refsEscritas=null;
  return Promise.resolve(
      typeof h.requestPermission==="function" ? h.requestPermission({mode:"readwrite"}) : "granted")
    .then(function(p){
      if(p!=="granted") throw new Error("Permissão de escrita recusada pelo browser.");
      return h.getFile().then(PUB.lerFicheiro);
    })
    .then(function(fresco){
      var onde=PUB.localizar(fresco,alvo);
      if(onde.estado!=="encontrada")
        return {ok:false,conflito:true,modelo:fresco,
                porque:onde.porque||"a publicação já não está onde estava",
                mudouDeSitio:false};
      plano=PUB.planoDeEdicao(onde.publicacao,mudancas,fresco.livro.cadeia,
                              (fresco.porMarca&&fresco.porMarca[alvo.marca])||[]);
      if(!plano.alteracoes.length)
        return {ok:true,semMudanca:true,modelo:fresco,recusas:plano.recusas,
                publicacao:onde.publicacao};
      var aplicado=PUB.aplicarAlteracoes(fresco.livro.xml,plano.alteracoes);
      if(!aplicado.ok) return {ok:false,conflito:true,modelo:fresco,porque:aplicado.porque};
      refsEscritas=plano.alteracoes.slice();
      return PUB.bytesComXml(fresco,aplicado.xml)
        .then(function(bytes){
          return h.createWritable().then(function(w){
            return Promise.resolve(w.write(bytes)).then(function(){return w.close();});
          });
        })
        .then(function(){ return h.getFile().then(PUB.lerFicheiro); })
        .then(function(depois){
          var onde2=PUB.localizar(depois,{
            marca:alvo.marca,linha:onde.publicacao.linha,coluna:onde.publicacao.coluna,
            projeto:mudancas.projeto!==undefined?mudancas.projeto:onde.publicacao.projeto,
            tipo:mudancas.tipo!==undefined?mudancas.tipo:onde.publicacao.tipo,
            data:mudancas.data!==undefined?mudancas.data:onde.publicacao.data,
            celulas:onde.publicacao.celulas});
          if(onde2.estado!=="encontrada")
            return {ok:false,modelo:depois,porque:"gravou, mas a releitura não confirmou o valor — verifique o Excel"};
          return {ok:true,modelo:depois,publicacao:onde2.publicacao,
                  escritas:refsEscritas,recusas:plano.recusas,avisos:plano.avisos};
        });
    });
};

/* ---------- ligação local ao ficheiro sincronizado pelo OneDrive -------- */
function abrirBD(){
  if(db) return Promise.resolve(db);
  if(typeof indexedDB==="undefined") return Promise.resolve(null);
  return new Promise(function(ok,mal){
    var r=indexedDB.open(BD,1);
    r.onupgradeneeded=function(){if(!r.result.objectStoreNames.contains("h"))r.result.createObjectStore("h");};
    r.onsuccess=function(){db=r.result;ok(db);};r.onerror=function(){mal(r.error);};
  }).catch(function(){return null;});
}
function guardarHandle(h){
  return abrirBD().then(function(d){
    if(!d)return false;return new Promise(function(ok){var t=d.transaction("h","readwrite").objectStore("h").put(h,"organizacao");t.onsuccess=function(){ok(true);};t.onerror=function(){ok(false);};});
  });
}
PUB.handleGuardado=function(){
  /* Com o serviço local (ferramentas/servir/atelier-local.js), o livro vem
     dele: ligado sempre, como as pastas, e no Safari também. */
  if(window.__CORP_LOCAL && typeof window.__CORP_LOCAL.ficheiro==="function"){
    return Promise.resolve(window.__CORP_LOCAL.ficheiro("organizacao")).then(function(h){
      return h || PUB.handleGuardadoNoBrowser();
    }).catch(function(){ return PUB.handleGuardadoNoBrowser(); });
  }
  return PUB.handleGuardadoNoBrowser();
};
PUB.handleGuardadoNoBrowser=function(){
  return abrirBD().then(function(d){
    if(!d)return null;return new Promise(function(ok){var t=d.transaction("h","readonly").objectStore("h").get("organizacao");t.onsuccess=function(){ok(t.result||null);};t.onerror=function(){ok(null);};});
  });
};
PUB.lerHandle=function(h){ return h.getFile().then(PUB.lerFicheiro); };
/* A ligação é recuperada sozinha ao abrir a app: o handle fica guardado no
   IndexedDB e a permissão já dada volta com ele. Pede-se logo «readwrite»
   — pedir só leitura obrigava a uma segunda autorização à primeira
   gravação, no meio do trabalho. */
PUB.restaurar=function(){
  return PUB.handleGuardado().then(function(h){
    if(!h)return null;
    if(typeof h.queryPermission!=="function")return {handle:h,escrita:true};
    return Promise.resolve(h.queryPermission({mode:"readwrite"})).then(function(p){
      if(p==="granted") return {handle:h,escrita:true};
      return Promise.resolve(h.queryPermission({mode:"read"})).then(function(q){
        return q==="granted"?{handle:h,escrita:false}:null;
      });
    });
  });
};
/* O ficheiro pode ser alterado no Excel enquanto a app está aberta. Não se
   relê o livro inteiro a cada olhada: compara-se tamanho e data do
   ficheiro, que é o que o sistema já sabe sem abrir nada. */
PUB.mudouNoDisco=function(fonte,assinatura){
  if(!fonte||!fonte.handle||!assinatura) return Promise.resolve(false);
  return fonte.handle.getFile().then(function(f){
    return (f.size!==assinatura.tamanho) || (f.lastModified!==assinatura.alteradoEm);
  }).catch(function(){return false;});
};
PUB.escolher=function(){
  if(typeof window.showOpenFilePicker==="function"){
    return window.showOpenFilePicker({multiple:false,types:[{description:"Excel Organização",accept:{"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":[".xlsx"]}}]})
      .then(function(a){var h=a&&a[0];if(!h)throw new Error("Nenhum ficheiro escolhido.");
        return guardarHandle(h).then(function(){return {handle:h,escrita:true};});});
  }
  return new Promise(function(ok,mal){
    var i=document.createElement("input");i.type="file";i.accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    i.onchange=function(){var f=i.files&&i.files[0];if(f)ok({file:f,handle:null,escrita:false});else mal(new Error("Nenhum ficheiro escolhido."));};
    i.click();
  });
};

})();
