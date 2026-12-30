/* HOJE — a fila de ação do dia, no bolso.

   As mesmas três perguntas do Hoje do Atelier, pela mesma ordem: o que é da
   casa fazer, de quem estamos à espera e há quanto tempo, e que dinheiro
   está parado. Antes era uma lista só, e «procurar empreiteiros» (à espera
   de terceiros) ficava entre duas tarefas nossas como se fosse uma delas.

   Só entra o que exige uma decisão ou um gesto. Um projeto suspenso é um
   facto; não é uma ação, e não vem para aqui ocupar o polegar. */
import {esc, prazo, vazio, avisoVelho, euros} from "../formato.js";
import {comVerbo, separar, esperaSemRepetir} from "../verbos.js";

const RAZAO = {
  task:"tarefa", meeting:"reunião", quality:"dados por resolver",
  "next-action":"próxima ação", billing:"por faturar", collection:"por cobrar",
  "source-stale":"fonte velha"
};
const GRUPOS = [
  {id:"casa", titulo:"Para fazer", vazio:"Nada por fazer."},
  {id:"espera", titulo:"À espera de outros", vazio:"Ninguém por quem esperar."},
  {id:"dinheiro", titulo:"Dinheiro", vazio:"Nada por faturar nem por cobrar."}
];

/* O grupo vem do Core («group»). Um item antigo, de antes do campo, vai
   pela mesma regra que o Core usa. */
function grupoDe(i){
  if(i.group) return i.group;
  if(i.type === "billing" || i.type === "collection") return "dinheiro";
  /* um prazo da câmara passado é espera de outros que virou ação nossa:
     fica no grupo de quem tem a bola, que a essa altura somos nós */
  if(i.type === "deadline") return "casa";
  if(i.type === "next-action" && !/^Ação /.test(String(i.reason || ""))) return "espera";
  return "casa";
}

/* O nome que se lê: sem o número da pasta, e na OPERE sem o «_» entre o
   cliente e o trabalho — como no Atelier. */
function nomeLimpo(n){
  return String(n || "").replace(/^\s*\d+[.\-_ ]*/, "").replace(/\s*_+\s*/g, " · ").trim();
}
function projetoDe(item, projetos){
  return (projetos || []).filter(x => x.id === item.projectId)[0] || null;
}
function valorDoDinheiro(i, p){
  const f = (p && p.finance) || {};
  if(typeof i.amount === "number") return i.amount;
  if(i.type === "billing" && typeof f.toInvoice === "number") return f.toInvoice;
  if(i.type === "collection" && typeof f.toReceive === "number") return f.toReceive;
  return 0;
}
function dataDeHoje(now){
  const d = now ? new Date(now) : new Date();
  try{ return d.toLocaleDateString("pt-PT", {weekday:"long", day:"numeric", month:"long"}); }
  catch(x){ return d.toISOString().slice(0, 10); }
}
function mesmaCoisa(a, b){
  const f = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  return f(a) === f(b);
}

export function render(modelo){
  modelo = modelo || {};
  const itens = modelo.itens || [];
  const velho = modelo.stale ? avisoVelho(modelo.lastSync, modelo.razaoVelho) : "";

  const por = {casa:[], espera:[], dinheiro:[]};
  itens.forEach(i => (por[grupoDe(i)] || por.casa).push(i));
  const dinheiro = por.dinheiro.reduce((a, i) => a + valorDoDinheiro(i, projetoDe(i, modelo.projetos)), 0);
  /* Duas marcas na fila: diz-se de qual é cada linha. Uma só: não se repete. */
  const marcas = new Set(itens.map(i => i.brand).filter(Boolean));
  const comMarca = marcas.size > 1;

  const cabeca = '<h1>Hoje</h1>'
    + '<p class="sub hoje-data">' + esc(dataDeHoje(modelo.now)) + '</p>'
    + (itens.length
        ? '<p class="sub hoje-totais"><b>' + por.casa.length + '</b> para fazer · <b>'
          + por.espera.length + '</b> à espera'
          + (!por.dinheiro.length ? '' : ' · <b>' + (dinheiro ? esc(euros(dinheiro)) + '</b> por faturar ou cobrar'
                      : por.dinheiro.length + '</b> de dinheiro')) + '</p>'
        : "");

  if(!itens.length)
    return velho + cabeca
      + vazio("Nada à espera de ninguém.",
              "Quando houver prazo, tarefa ou decisão por dar, aparece aqui.");

  return velho + cabeca + GRUPOS.map(g => {
    const lista = por[g.id];
    /* os totais já estão no cabeçalho */
    const titulo = '<h2 class="hoje-grupo">' + esc(g.titulo) + '</h2>';
    if(!lista.length) return titulo + '<p class="sub">' + esc(g.vazio) + '</p>';
    /* Cada trabalho repetido é um cartão com o seu título por fora; os
       sozinhos seguidos partilham um. O título dentro da lista ficava colado
       à margem, e o item seguinte parecia pertencer-lhe. */
    let h = "", aberta = false;
    agrupar(lista).forEach(gr => {
      const junto = gr.itens.length > 1;
      if(aberta && junto){ h += '</ul>'; aberta = false; }
      if(junto) h += cabecaDoGrupo(gr);
      if(junto || !aberta) h += '<ul class="lista lista-hoje">';
      h += gr.itens.map(i => linha(i, gr, modelo, comMarca)).join("");
      if(junto) h += '</ul>'; else aberta = true;
    });
    return titulo + h + (aberta ? '</ul>' : "");
  }).join("");
}

/* Oito linhas a dizer «Ação CO.RP por definir», uma por projeto, com o nome
   do projeto em letra pequena por baixo: quem lê percorre a mesma frase
   oito vezes para chegar a oito nomes. Os itens do mesmo trabalho ficam
   juntos, a frase passa a ser um cabeçalho com a conta, e cada linha fica
   com o nome do projeto, que é o que muda. Um item sozinho continua como
   estava — um cabeçalho para uma linha só seria arrumação a mais. */
/* Uma próxima ação escrita, com verbo, não se agrupa: com o cabeçalho
   «Entregar estudo prévio · 2» por cima, lia-se a ação antes do projeto e
   parecia um item à parte (Diogo, 2026-12-23). Cada projeto fica na sua
   linha, nome primeiro. O que se agrupa é o que falta escrever. */
function agrupar(itens){
  const por = {}, ordem = [];
  itens.forEach((i, n) => {
    const k = (i.type === "next-action" && separar(i.title).verbo)
      ? "sozinho:" + n : String(i.title || "") + "|" + i.type;
    if(!por[k]){ por[k] = {titulo:i.title, itens:[]}; ordem.push(por[k]); }
    por[k].itens.push(i);
  });
  return ordem;
}

/* O que vinha entre parênteses no título é uma ressalva: fica à vista, por
   baixo, e o título diz só o que há a fazer. */
function partes(titulo){
  const t = String(titulo || ""), m = t.match(/\s*\(([^()]*)\)/);
  return m ? {titulo:t.replace(m[0], ""), ressalva:m[1]} : {titulo:t, ressalva:""};
}
function acaoDaQualidade(i){
  if(i.type !== "quality" || !i.rotulo || i.rotulo === "Resolver" || mesmaCoisa(i.rotulo, i.title)) return "";
  return i.rotulo;
}
function cabecaDoGrupo(g){
  const acao = acaoDaQualidade(g.itens[0]);
  const verbo = !acao && g.itens[0].type === "next-action";
  return '<h3 class="hoje-tarefa">' + (verbo ? comVerbo(partes(g.titulo).titulo) : esc(acao || partes(g.titulo).titulo)) + ' · ' + g.itens.length
    + (acao ? '<span>' + esc(g.titulo) + '</span>' : '') + '</h3>';
}
function linha(i, g, modelo, comMarca){
  const p = prazo(i.dueAt, modelo.now);
  const proj = projetoDe(i, modelo.projetos);
  const projeto = proj ? nomeLimpo(proj.name || proj.folderRef) : (i.projectRef ? nomeLimpo(i.projectRef) : null);
  const muitos = g.itens.length > 1;
  /* O porquê por inteiro — «trabalho concluído com saldo por faturar» diz
     mais do que «por faturar» —, e só quando não repete o título. */
  /* Numa exceção de qualidade, o título era a explicação e o que fazer não
     aparecia: lê-se primeiro «Rever honorários», e a explicação por baixo,
     como no Atelier. */
  const acao = acaoDaQualidade(i);
  const dito = acao ? {titulo:acao, ressalva:""} : partes(i.title);
  const porque = [dito.ressalva,
    /* no grupo, a explicação já está no título dele */
    String(acao ? (muitos ? "" : i.title) : (i.reason && !mesmaCoisa(i.reason, i.title)) ? (i.type === "next-action" ? esperaSemRepetir(i.reason, i.title) : i.reason)
            : (i.type === "task" ? "" : (RAZAO[i.type] || "")))
      .replace(/\b1 dia\(s\)/g, "1 dia").replace(/dia\(s\)/g, "dias")]
    .filter(Boolean).join(" · ");
  /* Primeiro o projeto, depois o que há a fazer (Diogo, 2026-12-23): lê-se
     a lista pelos nomes, e o verbo vem logo a seguir, em destaque. Sem
     projeto — uma fonte velha — fica como estava. */
  const oQue = (i.type === "next-action" && !acao) ? comVerbo(dito.titulo) : esc(dito.titulo);
  const primeiroOProjeto = !muitos && !!projeto;
  const meta = (muitos || primeiroOProjeto)
    ? porque
    : [projeto, porque].filter(Boolean).join(" · ");
  const ha = (typeof i.waitingDays === "number")
    ? (i.waitingDays === 0 ? "desde hoje" : ("há " + i.waitingDays + " d")) : "";
  /* sessenta dias à espera de outros: a conta é do Core e vem no item */
  const parado = !!i.parado;
  const marca = comMarca && i.brand ? (i.brand === "opere" ? "OPERE" : "CO.RP") : "";
  /* Verbo, o quê e prazo mudam-se na própria linha (Diogo, 2026-12-23). O
     nome continua a abrir o projeto; caixas dentro de um botão não abrem,
     por isso ficam ao lado dele. */
  const ed = (!muitos && proj && i.type === "next-action" && !acao && separar(i.title).verbo && modelo.controlos)
    ? modelo.controlos(proj) : null;
  const nota = [/^Ação (CO\.RP|OPERE)$/.test(meta) ? "" : esc(meta), marca ? '<b>' + esc(marca) + '</b>' : ""].filter(Boolean).join(" · ");
  if(ed)
    return '<li><div class="linha linha-ed"><button type="button" class="titulo" data-acao="abrir-projeto"'
      + ' data-item="' + esc(i.id) + '" data-projeto="' + esc(i.projectId) + '">' + esc(projeto) + '</button>'
      + '<span class="ed-acao">' + ed.verbo + ed.oque + '</span>'
      /* escolhida, a data basta: o que falta está escrito ao lado */
      + '<span class="ed-prazo">' + ed.prazo.replace(/( selected>[^<]*?) · \d+ semanas?(?=<)/, "$1")
      + (p ? '<span class="etiq ' + p.classe + '">' + esc(p.texto) + '</span>' : '') + '</span>'
      /* há quanto tempo, à direita; de quem se espera e a marca, por baixo da ação */
      + (ha ? '<span class="ha' + (parado ? ' ha-parado' : '') + '">' + (parado ? '<b>parado</b> ' : '') + esc(parado ? ha.replace(/^há /, '') : ha) + '</span>' : '')
      + (nota ? '<span class="meta">' + nota + '</span>' : '')
      + '</div></li>';
  const tf = (i.type === "task" && modelo.prazoDaTarefa) ? modelo.prazoDaTarefa(
    (modelo.tarefas || []).filter(t => "tarefa:" + t.id === i.id || t.id === i.id)[0]) : "";
  return '<li' + (tf ? ' class="com-ed"' : '') + '><button type="button" class="linha" data-acao="' + esc(i.action) + '"'
    + ' data-item="' + esc(i.id) + '"'
    + (i.projectId ? ' data-projeto="' + esc(i.projectId) + '"' : '') + '>'
    + '<span class="titulo">' + (muitos ? esc(projeto || dito.titulo)
        : (primeiroOProjeto ? '<span class="o-nome">' + esc(projeto) + '</span> <span class="o-que">' + oQue + '</span>' : oQue)) + '</span>'
    + '<span class="meta">' + [meta ? esc(meta) : "", marca ? '<b>' + esc(marca) + '</b>' : ""].filter(Boolean).join(" · ") + '</span>'
    + (p ? (tf ? '' : '<span class="etiq ' + p.classe + '">' + esc(p.texto) + '</span>')
         : (i.type === "quality"
            ? '<span class="etiq etiq-bloqueio">bloqueia</span>'
            : (ha ? '<span class="etiq' + (parado ? ' etiq-vencido' : '') + '">' + (parado ? 'parado ' : '') + esc(parado ? ha.replace(/^há /, '') : ha) + '</span>' : '')))
    + '</button>' + (tf ? '<span class="ed-prazo">' + tf
        + (p ? '<span class="etiq ' + p.classe + '">' + esc(p.texto) + '</span>' : '') + '</span>' : '') + '</li>';
}
