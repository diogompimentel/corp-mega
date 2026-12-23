/* A app: liga o modelo às vistas e as vistas ao dedo.

   É a única parte que conhece o DOM. Tudo o que decide alguma coisa vive
   nos módulos ao lado — e é por isso que se pode provar sem browser.
   ======================================================================= */
import {criarRouter} from "./router.js";
import {criarStore} from "./store.js";
import {criarSync, criarBootstrap, uuid, eAtualizacao, horasParada} from "./sync.js";
import {porMarca} from "./marca.js";
import {criarGraph, comRepeticao} from "./graph.js";
import {criarDataHub, descobrirSite, carregarCarteira, LISTAS_NECESSARIAS} from "./datahub.js";
import {construir, procurar} from "./search.js";
import {podeVerFinanceiro, filtrar} from "./permissoes.js";
import * as auth from "./auth.js";

import {render as verHoje} from "./views/hoje.js";
import {render as verProjetos} from "./views/projetos.js";
import {render as verProjeto} from "./views/projeto.js";
import {render as verTarefas} from "./views/tarefas.js";
import {render as verClientes} from "./views/clientes.js";
import {render as verColaboracoes} from "./views/colaboracoes.js";
import {render as verFinanceiro} from "./views/financeiro.js";
import {render as verConsultas} from "./views/consultas.js";
import {render as verQualidade} from "./views/qualidade.js";
import {render as verPerfil} from "./views/perfil.js";
import {render as verPesquisa} from "./views/pesquisa.js";
import {render as verPosts} from "./views/posts.js";
import * as POSTS from "./posts.js";
import {ligarArrasto} from "./arrastar.js";

const ROTAS = ["hoje", "projetos", "projeto", "tarefas", "clientes", "financeiro",
               "colaboracoes", "publicacoes", "consultas", "qualidade",
               "pesquisa", "perfil"];

const estado = {
  projetos:[], clientes:[], consultas:[], tarefas:[], qualidade:[], notas:[],
  colaboracoes:[], premios:[],
  stale:false, lastSync:null, indice:[], consulta:"", filtro:"",
  utilizador:null, sync:"ok", erro:null, marca:"corp", clienteEmFoco:null,
  /* Os posts, com aprovação: o calendário editorial é esta List «Posts»,
     lida ao entrar no ecrã e nunca guardada em cache. As imagens vivem na biblioteca do site do Data Hub, em
     «Publicacoes/Imagens/<pasta do projeto>». */
  posts:null, postsALer:false, postsAGravar:false, postsMensagem:null, postEditando:null,
  imagensPorProjeto:{}, miniaturas:{}, grandes:{}, originais:{}, postAberto:null, mesPosts:null, concursos:[],
  /* até se saber se há sessão, não se pede a ninguém que a inicie */
  aLigar:true,
  /* Por omissão não se vê o financeiro: o silêncio fecha a porta, não a
     abre. Só uma leitura da List «Users» a abre. */
  financeiro:false,
  /* Até que dia vai cada fonte, publicado pelo Sync Agent. Um número de
     dinheiro sem data lê-se como sendo de hoje, e o SAF-T do Moloni acaba no
     dia em que alguém o exportou. */
  frescura:{}
};

let store = null, sync = null, hub = null, router = null;
let siteAtual = null, graphAtual = null;
const palco = () => document.getElementById("palco");

/* ---------- o modelo de cada ecrã --------------------------------------- */
/* O rótulo da fase vem do Core que o build copia — o mesmo que o desktop
   usa. Assim «execucao» não aparece cru no telemóvel. */
function comRotulos(projetos){
  const N = window.NUC;
  if(!N || typeof N.rotuloDaFase !== "function") return projetos;
  return projetos.map(p => {
    const linha = p.brand === "opere" ? "opere" : "corp";
    let rotulo = null, passo = null;
    /* «Concluído 5/5» vem do estado, mesmo sem fase escrita (2026-12-23) */
    let dito = null;
    try{ dito = typeof N.passoDoProjeto === "function" ? N.passoDoProjeto(linha, p.phase, p.operationalState) : null; }catch(e){ dito = null; }
    if(!p.phase && !dito) return p;
    if(dito && dito.rotulo === "Concluído") rotulo = "Concluído";
    else try{ rotulo = N.rotuloDaFase(linha, p.phase); }catch(e){ rotulo = null; }
    passo = dito ? dito.passo : null;
    const mais = {};
    if(rotulo && rotulo !== p.phase) mais.phaseLabel = rotulo;
    if(passo) mais.phaseStep = passo;
    return Object.keys(mais).length ? Object.assign({}, p, mais) : p;
  });
}

function ordenarCarteira(lista){
  return (window.NUC && typeof window.NUC.ordenarProjetos === "function")
    ? window.NUC.ordenarProjetos(lista) : (lista || []);
}
/* A List guarda o texto em «Payload»; o telemóvel escreve-o em «text». As
   duas formas leem-se aqui, uma vez, em vez de em cada sítio que as mostra. */
function notaCanonica(n){
  if(!n) return n;
  let texto = n.text || n.texto || null;
  if(!texto && n.Payload){
    try{ texto = (JSON.parse(n.Payload) || {}).text || null; }catch(e){ texto = null; }
  }
  return Object.assign({}, n, {
    id:n.id || n.EntityId, projectId:n.projectId || n.ProjectId || null,
    text:texto || n.Title || "", createdAt:n.createdAt || n.CreatedAt || null});
}
/* O que resolve uma exceção, nas palavras do Core: «Rever honorários»,
   «Associar documentos». A tabela vive em «nucleo/qualidade.js» e o build
   copia-a — escrevê-la outra vez aqui daria dois vocabulários para a mesma
   fila. Sem o Core, fica o tipo, que é melhor do que uma frase inventada. */
function rotuloDaExcecao(tipo){
  if(window.NUC && typeof window.NUC.acaoDaExcecao === "function"){
    try{ return window.NUC.acaoDaExcecao(tipo).rotulo; }catch(e){}
  }
  return "Resolver";
}
function projetoPorId(id){
  return estado.projetos.filter(p => p.id === id)[0] || null;
}
function itensDeHoje(){
  /* O Core do desktop é copiado para «dist/core» pelo build e exposto em
     «window.NUC»: a fila de Hoje é a mesma nos dois sítios. Sem ele — em
     desenvolvimento — cai-se numa ordenação simples pelo prazo. */
  if(window.NUC && typeof window.NUC.itensDeHoje === "function"){
    /* A exceção leva o que a resolve, já nas palavras do Core: a vista é
       pura e não vai buscar o «window». */
    const fila = window.NUC.itensDeHoje({
      projects:estado.projetos, tasks:estado.tarefas, meetings:[],
      quality:estado.qualidade, sources:estado.frescura,
      now:new Date().toISOString()
    });
    /* uma linha por projeto, como no Atelier */
    return (typeof window.NUC.hojePorProjeto === "function"
      ? window.NUC.hojePorProjeto(fila, estado.projetos) : fila).map(i => (i.type === "quality" && i.reason)
      ? Object.assign({}, i, {rotulo:rotuloDaExcecao(i.reason)}) : i);
  }
  return estado.tarefas
    .filter(t => t.status !== "concluida" && !t.completedAt)
    .sort((a, b) => String(a.dueAt || "9999").localeCompare(String(b.dueAt || "9999")))
    .map(t => ({id:t.id, type:"task", projectId:t.projectId, title:t.title,
                dueAt:t.dueAt, action:"abrir-tarefa"}));
}

function pintar(){
  const r = router.actual();
  /* Os valores são retirados do modelo antes de chegarem às vistas: esconder
     o separador e deixar os números na ficha não esconde nada. */
  /* A ordem da carteira é a da casa — do número mais alto para o mais
     baixo — e vem do Core, a mesma regra que o desktop aplica. O Data Hub
     devolve os projetos pela ordem em que os escreveu, que não é ordem
     nenhuma. */
  const projetos = ordenarCarteira(filtrar(estado.projetos, estado.financeiro));
  const comum = {stale:estado.stale && !estado.aLer && !estado.aLigar, razaoVelho:navigator.onLine ? "Não atualizou" : "Sem rede", lastSync:estado.lastSync, now:new Date().toISOString(),
                 projetos, semFinanceiro:!estado.financeiro,
                 frescura:estado.frescura || {}};
  let html = "";

  if(estado.erro) html += '<div class="erro" role="alert">' + estado.erro + '</div>';

  if(r.nome === "hoje") html += verHoje(Object.assign({itens:itensDeHoje()}, comum));
  else if(r.nome === "projetos")
    html += verProjetos(Object.assign({filtro:estado.filtro}, comum));
  else if(r.nome === "projeto"){
    const p = projetos.filter(x => x.id === r.parametro)[0] || null;
    html += verProjeto({
      projeto:p, semFinanceiro:!estado.financeiro,
      cliente:p ? estado.clientes.filter(c => c.id === p.clientId)[0] : null,
      tarefas:estado.tarefas.filter(t => t.projectId === (p && p.id)
        && t.status !== "concluida" && !t.completedAt),
      notas:estado.notas.filter(n => n.projectId === (p && p.id)),
      documentos:p && p.documentsUrl,
      /* O que está por resolver neste projeto. Vinha do Data Hub e só o Hoje
         o mostrava — e só o que bloqueia. */
      qualidade:estado.qualidade.filter(q => q && q.projectId === (p && p.id))
        .map(q => Object.assign({}, q, {rotulo:rotuloDaExcecao(q.type)}))
    });
  }
  else if(r.nome === "tarefas") html += verTarefas(Object.assign({tarefas:estado.tarefas}, comum));
  /* As consultas e a fila de qualidade viajavam para o telemóvel desde o
     princípio e não tinham ecrã: liam-se uma vez, no Hoje, e só as que
     bloqueavam. */
  else if(r.nome === "consultas")
    html += verConsultas(Object.assign({consultas:comProjetoDoMesmoNome(estado.consultas),
                                        clientes:estado.clientes,
                                        filtro:estado.filtroConsultas}, comum));
  else if(r.nome === "qualidade")
    html += verQualidade(Object.assign({qualidade:estado.qualidade.map(q =>
      Object.assign({}, q, {rotulo:rotuloDaExcecao(q.type)}))}, comum));
  else if(r.nome === "clientes")
    html += verClientes(Object.assign({clientes:estado.clientes, consultas:estado.consultas,
                                       destaque:estado.clienteEmFoco}, comum));
  else if(r.nome === "colaboracoes")
    html += verColaboracoes(Object.assign({colaboracoes:estado.colaboracoes,
                                           premios:estado.premios, consultas:estado.consultas,
                                           clientes:estado.clientes}, comum));
  else if(r.nome === "financeiro"){
    html += estado.financeiro
      ? verFinanceiro(Object.assign({faturacao:estado.faturacao || []}, comum))
      : '<h1>Financeiro</h1><div class="vazio"><b>Esta área não está disponível '
        + 'para a sua conta.</b><span>Fale com o Diogo ou o João se precisar '
        + 'destes números.</span></div>';
  }
  else if(r.nome === "publicacoes")
    html += verPosts({posts:estado.posts, eu:estado.utilizador && estado.utilizador.upn,
                  aLer:estado.postsALer, aGravar:estado.postsAGravar,
                  mensagem:estado.postsMensagem, editando:estado.postEditando,
                  projetos:estado.projetos, concursos:estado.marca === "corp" ? estado.concursos : [],
                  miniaturas:estado.miniaturas, grandes:estado.grandes,
                  aberto:estado.postAberto, marca:estado.marca,
                  mes:estado.mesPosts, hoje:hojeLocal(), aLigar:estado.aLigar, semSessao:!hub && !estado.aLigar,
                  pessoas:estado.pessoas, verImagem:estado.verImagem, originais:estado.originais});
  else if(r.nome === "pesquisa")
    html += verPesquisa({consulta:estado.consulta,
                         resultados:procurar(estado.indice, estado.consulta, 30)});
  else if(r.nome === "perfil"){
    html += verPerfil({utilizador:estado.utilizador, estado:estado.sync,
                       lastSync:estado.lastSync,
                       pendentes:estado.pendentes, conflitos:estado.conflitos,
                       falhadas:estado.falhadas, paradaHa:estado.paradaHa,
                       comandos:estado.comandos, mac:estado.mac,
                       fontes:estado.fontes, fontesEmFalta:estado.fontesEmFalta,
                       frescura:estado.frescura || {},
                       financeiro:estado.financeiro});
  }

  palco().innerHTML = html;
  marcarNavegacao(r.nome);
  ligarGestos();
  /* Os posts leem-se ao entrar nas Publicações: um botão «Ver os posts»
     antes de ver o que está para aprovar era um passo a mais. */
  if(r.nome === "publicacoes" && estado.posts === null && !estado.postsALer && hub && !estado.postsMensagem)
    setTimeout(lerPosts, 0);
}

function marcarNavegacao(rota){
  document.querySelectorAll(".lado a").forEach(a => {
    const minha = a.getAttribute("data-rota") || a.getAttribute("data-area");
    /* uma área que a conta não pode ver não aparece, como no Perfil */
    if(minha === "financeiro") a.hidden = !estado.financeiro;
    if(minha === rota || (rota === "projeto" && minha === "projetos"))
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const s = document.getElementById("estadoSync");
  if(s){
    /* Cada estado diz o que é: «offline» servia para tudo, também para uma
       leitura a meio e para uma falha com a rede a funcionar. */
    const semSessao = !estado.utilizador && !estado.aLigar;
    const dito = estado.aLer || (estado.aLigar && !estado.erro) ? ["a-sincronizar", "a atualizar…"]
      : semSessao ? ["erro", "sem sessão"]
      : estado.stale ? (navigator.onLine ? ["offline", "não atualizou"] : ["offline", "sem rede"])
      : (estado.falhadas || []).length ? ["erro", estado.falhadas.length + " não seguiram"]
      : estado.paradaHa >= 24 ? ["erro", "por enviar há " + Math.floor(estado.paradaHa / 24) + " dia(s)"]
      : !estado.pendentes && (estado.comandos || []).length ? ["a-sincronizar", "à espera do Mac"]
      : [estado.sync, estado.pendentes ? estado.pendentes + " por enviar" : ""];
    s.setAttribute("data-estado", dito[0]);
    s.textContent = dito[1];
    s.title = estado.stale && !estado.aLer && estado.erroDeLeitura ? "Data Hub: " + estado.erroDeLeitura : "";
  }
}

/* ---------- o dedo ------------------------------------------------------ */
function ligarGestos(){
  palco().querySelectorAll("[data-acao]").forEach(el => {
    el.addEventListener("click", ev => {
      const acao = el.getAttribute("data-acao");
      const projeto = el.getAttribute("data-projeto");
      const item = el.getAttribute("data-item");
      if(acao.indexOf("abrir-") !== 0) ev.preventDefault();
      executar(acao, {projeto, item, rede:el.getAttribute("data-rede")});
    });
  });
  const filtro = palco().querySelector('[data-campo="filtro"]');
  if(filtro){
    filtro.addEventListener("input", () => {
      estado.filtro = filtro.value;
      const onde = filtro.selectionStart;
      pintar();
      const novo = palco().querySelector('[data-campo="filtro"]');
      if(novo){ novo.focus(); try{ novo.setSelectionRange(onde, onde); }catch(e){} }
    });
  }
  const filtroC = palco().querySelector('[data-campo="filtro-consultas"]');
  if(filtroC){
    filtroC.addEventListener("input", () => {
      estado.filtroConsultas = filtroC.value;
      const onde = filtroC.selectionStart;
      pintar();
      const novo = palco().querySelector('[data-campo="filtro-consultas"]');
      if(novo){ novo.focus(); try{ novo.setSelectionRange(onde, onde); }catch(e){} }
    });
  }
  const projPost = palco().querySelector('[data-campo="post-projeto"]');
  if(projPost) projPost.addEventListener("change", () => { lerEditor(); trocarProjetoDoPost(projPost.value); });
  const ficheiroPost = palco().querySelector('[data-campo="post-ficheiro"]');
  if(ficheiroPost) ficheiroPost.addEventListener("change", () => {
    const f = ficheiroPost.files && ficheiroPost.files[0];
    if(f){ lerEditor(); enviarImagemDoPost(f); }
  });
  const campo = palco().querySelector('[data-campo="pesquisa"]');
  if(campo){
    campo.addEventListener("input", () => {
      estado.consulta = campo.value;
      const foco = campo.selectionStart;
      pintar();
      const novo = palco().querySelector('[data-campo="pesquisa"]');
      if(novo){ novo.focus(); try{ novo.setSelectionRange(foco, foco); }catch(e){} }
    });
  }
}

async function executar(acao, dados){
  try{
    if(acao === "abrir-projeto") return router.ir("projeto", dados.projeto || dados.item);
    /* Um cliente encontrado na pesquisa levava a lado nenhum: o botão
       existia e não fazia nada. Vai para a lista, com ele à cabeça. */
    if(acao === "abrir-cliente"){
      estado.clienteEmFoco = dados.item || null;
      return router.ir("clientes");
    }
    if(acao === "abrir-tarefa" || acao === "concluir-tarefa") return concluirTarefa(dados.item);
    /* Uma exceção de qualidade é sempre de um projeto: mandar quem lhe toca
       para a lista de todos era fazê-lo procurar aquele que acabou de
       carregar. Sem projeto — que acontece nas exceções da carteira — vale
       a lista. */
    if(acao === "resolver-qualidade")
      return dados.projeto ? router.ir("projeto", dados.projeto) : router.ir("projetos");
    if(acao === "definir-proxima-acao") return definirProximaAcao(dados.projeto);
    /* As reuniões vêm do calendário, que o telemóvel ainda não lê — mas a
       ação existe no Core e um dia chega cá. Sem tratamento, o botão não
       fazia nada e não havia como saber porquê. */
    if(acao === "abrir-reuniao")
      return dados.projeto ? router.ir("projeto", dados.projeto) : router.ir("hoje");
    if(acao === "faturar" || acao === "cobrar" || acao === "abrir-financeiro")
      return router.ir("financeiro");
    if(acao === "nova-tarefa") return novaTarefa(dados.projeto);
    if(acao === "nova-nota") return novaNota(dados.projeto);
    if(acao === "mudar-estado") return mudarEstado(dados.projeto);
    if(acao === "mudar-fase") return mudarFase(dados.projeto);
    if(acao === "login") return auth.login();
    if(acao === "logout") return auth.logout();
    if(acao === "sincronizar") return sincronizar();
    if(acao === "falhada-tentar") return tratarFalhada(dados.item, "tentar");
    if(acao === "falhada-descartar") return tratarFalhada(dados.item, "descartar");
    if(acao === "trocar-marca") return trocarMarca();
    if(acao === "ler-posts") return lerPosts();
    if(acao === "post-novo") return abrirPost(null);
    if(acao === "post-no-dia") return abrirPost(null, dados.item);
    if(acao === "cal-mes"){
      estado.mesPosts = POSTS.somarMeses(estado.mesPosts || POSTS.mesDe(hojeLocal()), Number(dados.item));
      return pintar();
    }
    if(acao === "post-abrir"){
      estado.postAberto = estado.postAberto === dados.item ? null : dados.item;
      if(estado.postAberto) await Promise.all(POSTS.imagensDoPost(porIdDoPost(estado.postAberto)).map(i => miniatura(i.id)));
      return pintar();
    }
    if(acao === "cal-hoje"){ estado.mesPosts = null; return pintar(); }
    if(acao === "ver-imagem"){
      const p = porIdDoPost(dados.item), lista = POSTS.imagensDoPost(p);
      const n = Number(dados.rede) || 0;
      if(!p || n < 0 || n >= lista.length) return;
      estado.verImagem = {post:p.id, n};
      pintar();
      /* a de 1600 px pode ainda não ter vindo: pede-se e volta-se a pintar */
      await original(lista[n].id); pintar();
      return;
    }
    if(acao === "fechar-imagem"){ estado.verImagem = null; return pintar(); }
    if(acao === "post-anular") return anularData();
    if(acao === "post-remarcar") return remarcarPost(dados.item);
    if(acao === "post-apagar") return apagarPost(dados.item);
    if(acao === "post-editar") return abrirPost(dados.item);
    if(acao === "post-fechar"){ estado.postEditando = null; return pintar(); }
    if(acao === "post-escolher-imagem"){
      lerEditor(); const e = estado.postEditando;
      const img = (e.imagensDoProjeto || []).filter(i => i.id === dados.item)[0] || {id:dados.item};
      Object.assign(e, POSTS.alternarImagem(e, img));
      return pintar();
    }
    if(acao === "post-tirar-imagem"){
      lerEditor(); Object.assign(estado.postEditando, POSTS.tirarImagem(estado.postEditando, dados.item)); return pintar();
    }
    if(acao === "post-imagem-antes" || acao === "post-imagem-depois"){
      lerEditor();
      Object.assign(estado.postEditando, POSTS.moverImagem(estado.postEditando, dados.item, acao === "post-imagem-antes" ? -1 : 1));
      return pintar();
    }
    if(acao === "post-guardar") return guardarPost(false);
    if(acao === "post-guardar-e-pedir") return guardarPost(true);
    if(acao === "post-guardar-e-aprovar") return guardarPost("aprovar");
    if(acao === "copiar-texto-post") return copiarTextoPost(dados.item, dados.rede);
    if(acao === "publicar-rede") return publicarRede(dados.item, dados.rede);
    if(acao === "post-gerar"){
      lerEditor(); estado.postEditando = escreverTextos(estado.postEditando); return pintar();
    }
    if(acao === "descarregar-imagem-post") return descarregarImagemPost(dados.item, dados.rede);
    if(acao === "descarregar-todas-post") return descarregarTodasPost(dados.item);
    if(acao.indexOf("post-") === 0) return mudarPost(dados.item, acao.slice(5));
  }catch(e){
    estado.erro = e.message || String(e);
    pintar();
  }
}

/* ---------- as ações de escrita ---------------------------------------- */
/* «validar», se vier, devolve uma frase quando o valor não serve: a folha
   mostra-a e não fecha. */
function folha(titulo, corpo, aoConfirmar, validar, ler){
  const d = document.createElement("div");
  d.className = "folha";
  d.innerHTML = '<h2>' + titulo + '</h2>' + corpo
    + '<p class="erro" data-aviso hidden></p>'
    + '<div class="acoes"><button type="button" class="acao acao-forte" data-ok>Guardar</button>'
    + '<button type="button" class="acao" data-cancelar>Cancelar</button></div>';
  document.body.appendChild(d);
  const fechar = () => d.remove();
  d.querySelector("[data-cancelar]").addEventListener("click", fechar);
  const aviso = d.querySelector("[data-aviso]");
  const avisar = v => {
    const frase = validar ? validar(v) : null;
    aviso.textContent = frase || "";
    aviso.hidden = !frase;
    return frase;
  };
  /* «ler» junta vários campos num valor; sem ele, vale o campo «data-valor» */
  const valorDe = () => {
    if(ler) return ler(d);
    const c = d.querySelector("[data-valor]");
    return c ? c.value : null;
  };
  d.querySelector("[data-ok]").addEventListener("click", () => {
    const valor = valorDe();
    if(avisar(valor)) return;
    aoConfirmar(valor);
    fechar();
  });
  const campo = d.querySelector("[data-valor]");
  if(validar) d.querySelectorAll("[data-valor],[data-verbo]").forEach(c =>
    c.addEventListener(c.tagName === "SELECT" ? "change" : "input", () => avisar(valorDe())));
  const primeiro = d.querySelector("[data-verbo]") || campo;
  if(primeiro) primeiro.focus();
}

async function novaTarefa(projectId){
  folha("Nova tarefa",
    '<label for="t">O que é preciso fazer</label>'
    + '<input type="text" id="t" data-valor placeholder="Entregar elementos à Câmara">',
    async titulo => {
      if(!titulo) return;
      const id = uuid();
      const p = projetoPorId(projectId);
      /* A tarefa aparece já: quem a escreveu tem de a ver, com rede ou sem
         ela. O «pendente» diz que ainda não chegou ao Data Hub. */
      const nova = {id, projectId, folderRef:p && p.folderRef, title:titulo,
                    status:"aberta", dueAt:null, pendente:true};
      estado.tarefas = estado.tarefas.concat([nova]);
      await store.put("tasks", nova);
      await sync.mutate({type:"task.create", entity:"Tasks", id, projectId,
                         payload:{Title:titulo, EntityId:id, ProjectId:projectId,
                                  Status:"aberta"}});
      /* E ao ficheiro do projeto, que é a fonte: escrita só na List, a
         tarefa vivia no SharePoint e não existia para quem abre o processo
         no computador. Vai com o mesmo id — outro fazia dela duas. */
      if(p && p.folderRef) await mandarAoProjeto("task.create", p, titulo, {id});
      await actualizarPendentes();
      pintar();
    });
}

async function concluirTarefa(id){
  const t = estado.tarefas.filter(x => x.id === id)[0];
  if(!t) return;
  t.status = "feita";
  t.completedAt = new Date().toISOString();
  t.pendente = true;
  await store.put("tasks", t);
  await sync.mutate({type:"task.complete", entity:"Tasks", id, projectId:t.projectId,
                     baseVersion:t.__etag || null,
                     payload:{Status:"feita", UpdatedAt:t.completedAt}});
  const p = projetoPorId(t.projectId);
  const pasta = t.folderRef || (p && p.folderRef);
  if(pasta) await mandarAoProjeto("task.complete", {id:t.projectId, folderRef:pasta},
                                  "feita", {id});
  await actualizarPendentes();
  pintar();
}

async function novaNota(projectId){
  folha("Nota",
    '<label for="n">O que ficou dito</label><textarea id="n" data-valor rows="4"></textarea>',
    async texto => {
      if(!texto) return;
      const id = uuid();
      const p = projetoPorId(projectId);
      const nota = {id, projectId, text:texto,
                    createdAt:new Date().toISOString(), pendente:true};
      estado.notas = estado.notas.concat([nota]);
      await store.put("notes", nota);
      await sync.mutate({type:"note.create", entity:"NotesDecisions", id, projectId,
                         payload:{Title:texto.slice(0, 60), EntityId:id, ProjectId:projectId,
                                  Type:"note", CreatedAt:new Date().toISOString(),
                                  Payload:JSON.stringify({text:texto})}});
      /* E à cronologia do processo, que é onde quem abre o projeto no
         computador a vai encontrar. */
      if(p && p.folderRef) await mandarAoProjeto("note.create", p, texto);
      await actualizarPendentes();
      pintar();
    });
}

/* O vocabulário do estado é fechado — e por marca. Escrever à mão daria
   tantos estados quantos os dias. */
const ESTADOS = ["A aguardar cliente", "A aguardar Câmara", "A aguardar terceiros",
                 "Ação CO.RP", "Ação OPERE", "Suspenso", "Concluído"];

async function mudarEstado(projectId){
  const p = projetoPorId(projectId);
  if(!p) return;
  const permitidos = ESTADOS.filter(e =>
    p.brand === "opere" ? e !== "Ação CO.RP" : e !== "Ação OPERE");
  folha("Estado operacional",
    '<label for="e">Quem tem a bola</label><select id="e" data-valor>'
    + permitidos.map(e => '<option' + (e === p.operationalState ? " selected" : "")
        + '>' + e + '</option>').join("") + '</select>',
    async novo => {
      if(!novo || novo === p.operationalState) return;
      p.operationalState = novo;
      p.pendente = true;
      await store.put("projects", p);
      /* Escrevia-se só a coluna do Data Hub, e a publicação seguinte
         reescrevia-a a partir do disco: o estado mudado no telemóvel durava
         quinze minutos e ninguém dava por isso. Agora vai por comando, e o
         agente escreve-o no ficheiro do projeto. */
      await mandarAoProjeto("project.state", p, novo);
      pintar();
    });
}

/* A fase escolhida à mão (Diogo, 2026-12-22). A das pastas atrasa-se: o
   Beato aparecia em execução já pronto para obra. A escada é a do núcleo
   (nucleo/fases.js); o Mac escreve-a no processo com «NUC.definirFase», e a
   fase escrita passa à frente da que as pastas dizem. */
const FASES_DA_MARCA = {
  corp:[["estudo-previo", "Estudo prévio"], ["pip", "PIP"], ["licenciamento", "Licenciamento"],
        ["execucao", "Projeto de execução"], ["assistencia-tecnica", "Assistência técnica"]],
  opere:[["consulta", "Consulta"], ["adjudicado", "Adjudicado"], ["producao", "Produção"],
         ["entregue-concluido", "Entregue / Concluído"]]
};
async function mudarFase(projectId){
  const p = projetoPorId(projectId);
  if(!p) return;
  const fases = FASES_DA_MARCA[p.brand === "opere" ? "opere" : "corp"];
  folha("Fase",
    '<label for="f">Em que fase está</label><select id="f" data-valor>'
    + (fases.some(f => f[0] === p.phase) ? '' : '<option value="" selected>por saber</option>')
    + fases.map(f => '<option value="' + f[0] + '"' + (f[0] === p.phase ? " selected" : "")
        + '>' + f[1] + '</option>').join("") + '</select>'
    + '<p class="sub">Fica escrita no processo do projeto e passa à frente da que as pastas dizem.</p>',
    async nova => {
      if(!nova || nova === p.phase) return;
      p.phase = nova; p.phaseLabel = null;
      p.pendente = true;
      await store.put("projects", p);
      await mandarAoProjeto("project.phase", p, nova);
      pintar();
    });
}

/* A próxima ação é a pergunta do «Hoje»: «o que é que isto está à espera
   que aconteça». Escrevê-la só na coluna do Data Hub era escrevê-la na
   areia — a publicação seguinte reescreve a coluna a partir do disco. Vai
   por comando, com a pasta, e o agente aplica-a no ficheiro do projeto. */
async function definirProximaAcao(projectId){
  const p = projetoPorId(projectId);
  if(!p) return;
  const N = window.NUC;
  const antes = N.separarProximaAcao(p.nextAction || "");
  const aspas = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  /* Um verbo da lista e o quê: «Aguardar — parecer da RAN». Escrita à mão
     repetia o estado e não dizia de que lado estava a bola (Diogo, 2026-12-23). */
  folha("Próxima ação",
    '<label for="av">O que é preciso fazer</label>'
    + '<select id="av" data-verbo><option value="">— escolher —</option>'
    + N.VERBOS_DA_ACAO.map(v => '<option' + (v === antes.verbo ? ' selected' : '') + '>' + v + '</option>').join("")
    + '</select>'
    + '<label for="a">O quê</label>'
    + '<input type="text" id="a" data-valor value="' + aspas(antes.oque)
    + '" placeholder="estudo prévio à Câmara">',
    async par => {
      const texto = N.juntarProximaAcao(par.verbo, par.oque, p.nextAction || "");
      if(!texto || texto === p.nextAction) return;
      p.nextAction = texto;
      p.pendente = true;
      await store.put("projects", p);
      await mandarAoProjeto("project.nextAction", p, texto);
      pintar();
    }, par => N.faltaNaProximaAcao(par.verbo, par.oque)
              || criticaDaProximaAcao(N.juntarProximaAcao(par.verbo, par.oque)),
    d => ({verbo:d.querySelector("[data-verbo]").value, oque:d.querySelector("[data-valor]").value}));
}
/* A 22-12-2026 três próximas ações eram estados — «Em obra», «Concluído»,
   «A aguardar Câmara» — e o Mac recusou-as horas depois, sem ninguém ver.
   A regra é a do núcleo; aqui só se acrescenta para onde ir. */
function criticaDaProximaAcao(texto){
  const N = typeof window !== "undefined" ? window.NUC : null;
  const frase = N && typeof N.criticaDaProximaAcao === "function" ? N.criticaDaProximaAcao(texto) : null;
  return frase ? frase + " Para dizer onde o projeto está, use «Estado» ou «Fase»." : null;
}
/* Um comando é a única escrita que chega ao ficheiro do projeto. Leva a
   pasta porque é por ela que o Mac o encontra — procurar por semelhança de
   nomes seria decidir uma identidade por parecença. */
async function mandarAoProjeto(tipo, p, valor, extra){
  const id = uuid();
  /* A marca diz ao Mac em que raiz procurar a pasta: os trabalhos da OPERE
     não estão em «02. Projetos». */
  const carga = Object.assign({folderRef:p.folderRef, brand:p.brand || null, valor:valor,
                               quem:(estado.utilizador || {}).upn || null,
                               quando:new Date().toISOString()}, extra || {});
  await sync.mutate({type:tipo, entity:"Commands", id, projectId:p.id,
    payload:{Title:tipo, EntityId:id, Type:tipo, EntityRef:p.id, Status:"pending",
             CreatedAt:new Date().toISOString(), Payload:JSON.stringify(carga)}});
  await actualizarPendentes();
}

async function trocarMarca(para){
  const nova = para || (estado.marca === "corp" ? "opere" : "corp");
  if(nova === estado.marca) return;
  estado.marca = nova;
  const m = document.getElementById("marcaAtual");
  if(m) m.textContent = estado.marca === "opere" ? "OPERE" : "CO.RP";
  document.documentElement.setAttribute("data-empresa", estado.marca);
  document.querySelectorAll("[data-marca]").forEach(b =>
    b.setAttribute("aria-pressed", b.getAttribute("data-marca") === estado.marca ? "true" : "false"));
  /* os posts são por marca: os da outra não ficam no ecrã */
  estado.posts = null; estado.postAberto = null;
  estado.postEditando = null; estado.postsMensagem = null;
  mostrarMarca(); pintar();
  await sincronizar();
}

async function tratarFalhada(id, como){
  if(como === "descartar"
     && !confirm("Descartar esta ação? Não chegou ao Data Hub, e deixa de existir neste aparelho.")) return;
  if(como === "tentar") await sync.retentar(id);
  else await sync.descartar(id);
  await actualizarPendentes();
  pintar();
}

async function actualizarPendentes(){
  const p = await sync.pendentes();
  estado.pendentes = p.total;
  estado.conflitos = p.conflitos;
  estado.falhadas = p.falhadas || [];
  estado.paradaHa = horasParada(p.maisAntiga);
  estado.sync = p.conflitos || estado.falhadas.length || estado.paradaHa >= 24 ? "erro" : (p.total ? "a-sincronizar" : "ok");
}


/* ---------- os posts -----------------------------------------------------
   A List «Posts» guarda o estado e quem fez cada passo; a imagem fica na
   biblioteca do site, para quem aprova a ver sem ter as pastas do Diogo. */
const PASTA_IMAGENS = "Publicacoes/Imagens";
function caminhoDrive(rel){
  return "/sites/" + siteAtual + "/drive/root:/" + rel.split("/").map(encodeURIComponent).join("/");
}
function agoraIso(){ return new Date().toISOString(); }
/* O dia daqui, não o de Greenwich: no verão, à meia-noite e meia, o
   «toISOString» ainda dizia ontem. */
function hojeLocal(){
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
/* Um post sem projeto (o de Natal, por exemplo) guarda as imagens numa
   pasta comum. */
/* O formulário e a resposta a um botão aparecem em cima; quem carregou no
   fundo da página tem de os ver. */
function aoTopo(){ window.scrollTo(0, 0); }
const SEM_PROJETO = "Sem projeto";
function pastaDoPost(e){ return (e && e.projectRef) || SEM_PROJETO; }
function nomeDoProjeto(ref){
  const c = POSTS.concursoDoRef(estado.concursos, ref);
  if(c) return c.name;
  const p = estado.projetos.filter(x => x.folderRef === ref)[0];
  return p ? (p.name || p.folderRef) : ref;
}
/* As pastas de «03. Concursos», publicadas pelo NAS em «AppMeta». Sem elas
   a lista do post mostra só os projetos, como antes. */
async function lerConcursos(){
  try{
    const meta = (await hub.list("AppMeta")) || [];
    const item = meta.filter(m => (m.Key || m.key) === "competitions")[0];
    estado.concursos = item ? JSON.parse(item.Value || item.value || "[]") : [];
  }catch(e){ /* sem a nota, sem concursos */ }
}
/* «guardarMensagem» quando a leitura vem a seguir a uma escrita: apagar
   ali o «Aprovado.» deixava quem carregou no botão sem resposta. */
async function lerPosts(guardarMensagem){
  if(!hub) return;
  estado.postsALer = true; if(!guardarMensagem) estado.postsMensagem = null; pintar();
  try{
    const [itens] = await Promise.all([hub.list("Posts"), lerConcursos()]);
    estado.posts = itens.map(POSTS.doItem).filter(p => !p.brand || p.brand === estado.marca);
    /* todas as do post, não só a primeira: a tira do cartão mostra-as todas,
       e sem isto as outras diziam «sem imagem» até se abrir o post */
    await miniaturas([].concat(...estado.posts.filter(p => p.status !== "publicado")
      .map(p => POSTS.imagensDoPost(p).map(i => i.id))));
  }catch(e){
    estado.postsMensagem = {ok:false, texto:"Não consegui ler os posts: " + (e.message || String(e))};
  }
  estado.postsALer = false;
  pintar();
}
async function imagensDoProjeto(ref){
  if(!ref) return [];
  if(Array.isArray(estado.imagensPorProjeto[ref])) return estado.imagensPorProjeto[ref];
  let lista = [];
  try{
    const r = await graphAtual.get(caminhoDrive(PASTA_IMAGENS + "/" + ref)
      + ":/children?$expand=thumbnails($select=large,c1600x1600)&$top=200");
    lista = (r.value || []).filter(x => x.file && /^image\//.test((x.file.mimeType || "")))
      .map(x => {
        const t = (x.thumbnails || [])[0] || {};
        const url = (t.large || t.c1600x1600 || {}).url || null;
        guardarImagens(x.id, t);
        return {id:x.id, name:x.name, thumb:url};
      });
  }catch(e){ if(e.status !== 404) throw e; }
  estado.imagensPorProjeto[ref] = lista;
  return lista;
}
/* A «medium» da Microsoft tem 176 px e saía esborratada em tamanho grande:
   no calendário e na galeria vai a de 800, no post aberto a de 1600. */
function guardarImagens(id, t){
  const media = (t.large || t.c1600x1600 || {}).url, grande = (t.c1600x1600 || t.large || {}).url;
  if(media) estado.miniaturas[id] = media;
  if(grande) estado.grandes[id] = grande;
}
/* O calendário dizia «sem imagem» em posts que, abertos, a mostravam
   (Diogo, 2026-12-22): com vinte pedidos de uma vez o SharePoint responde
   429 a alguns, e a uma imagem acabada de enviar ainda não fez a
   miniatura (devolve a lista vazia). Tenta-se outra vez, com pausa. */
async function miniatura(id, grande){
  if(!id || (grande ? estado.grandes[id] : estado.miniaturas[id])) return;
  const t = await comRepeticao(async () => {
    const r = await graphAtual.get("/sites/" + siteAtual + "/drive/items/" + encodeURIComponent(id) + "/thumbnails?$select=large,c1600x1600");
    const x = (r.value || [])[0];
    return x && (x.large || x.c1600x1600) ? x : null;
  }, [1500, 4000]);
  if(t) guardarImagens(id, t);
}
/* Seis de cada vez: menos 429 e as primeiras aparecem logo. */
async function miniaturas(ids){
  const l = Array.from(new Set(ids.filter(Boolean)));
  for(let i = 0; i < l.length; i += 6) await Promise.all(l.slice(i, i + 6).map(id => miniatura(id)));
}
/* No visor vai o ficheiro guardado, não a miniatura: a de 1600 px é
   recomprimida pelo SharePoint e via-se mal (Diogo, 2026-12-22). Enquanto
   o original não chega, mostra-se a miniatura grande. */
async function original(id){
  if(!id || estado.originais[id] || !graphAtual) return;
  if(!estado.grandes[id]) await miniatura(id, true);
  try{
    const dados = await graphAtual.lerBinario("/sites/" + siteAtual + "/drive/items/" + encodeURIComponent(id) + "/content");
    estado.originais[id] = URL.createObjectURL(new Blob([dados], {type:"image/jpeg"}));
  }catch(e){ /* fica a miniatura grande */ }
}
function porIdDoPost(id){ return (estado.posts || []).filter(p => p.id === id)[0] || null; }
/* Os textos das redes, escritos a partir do projeto e da frase. */
function escreverTextos(e){
  const p = estado.projetos.filter(x => x.folderRef === e.projectRef)[0] || null;
  return POSTS.comTextos(e, POSTS.textosSugeridos(window.PUB, {projeto:p, assunto:e.projectName,
    marca:e.brand, tipo:e.kind, frase:e.phrase}));
}
async function abrirPost(id, dia){
  const p = id ? porIdDoPost(id) : null;
  estado.postEditando = p ? Object.assign({}, p)
    : {novo:true, id:uuid(), brand:estado.marca, status:"rascunho", caption:"", plannedAt:dia || POSTS.diasLivres(estado.marca, estado.posts, hojeLocal(), 1)[0],
       projectRef:"", imageId:null};
  estado.postEditando.imagensDoProjeto = await imagensDoProjeto(pastaDoPost(estado.postEditando));
  /* as escolhidas que não são da galeria (de outra pasta) precisam de miniatura */
  await Promise.all(POSTS.imagensDoPost(estado.postEditando).map(i => miniatura(i.id)));
  estado.postsMensagem = null;
  pintar(); aoTopo();
}
/* O que está escrito no formulário passa para o estado antes de qualquer
   repintura — senão escolher uma imagem apagava o texto que se escrevia. */
function lerEditor(){
  const e = estado.postEditando;
  if(!e) return;
  const v = id => { const el = document.getElementById(id); return el ? el.value : undefined; };
  const d = v("post-data"), pr = v("post-projeto"), a = v("post-assunto"), k = v("post-tipo");
  const f = v("post-frase"), textos = {};
  if(f !== undefined) e.phrase = f.trim();
  POSTS.redesDe(e.brand).forEach(r => {
    const t = v("post-texto-" + r);
    if(t !== undefined) textos[r] = t;
  });
  Object.assign(e, POSTS.comTextos(e, textos));
  if(d !== undefined) e.plannedAt = d;
  if(k !== undefined) e.kind = k.trim();
  if(a !== undefined) e.projectName = a.trim();
  if(pr !== undefined) e.projectRef = pr;
}
async function trocarProjetoDoPost(ref){
  const e = estado.postEditando;
  if(!e) return;
  e.projectRef = ref; e.projectName = ref ? nomeDoProjeto(ref) : "";
  /* a imagem era da pasta do projeto anterior */
  Object.assign(e, POSTS.comImagens(e, []));
  e.imagensDoProjeto = await imagensDoProjeto(pastaDoPost(e));
  if(ref && e.imagensDoProjeto[0]) Object.assign(e, POSTS.comImagens(e, [e.imagensDoProjeto[0]]));
  if(ref && POSTS.redesDe(e.brand).every(r => !POSTS.textoDaRede(e, r).trim())) estado.postEditando = escreverTextos(e);
  pintar();
}
/* Uma fotografia do telemóvel tem 5 a 10 MB; o Graph aceita 4 MB de uma
   vez. Reduz-se a 2048 px no lado maior, em JPEG — chega para o Instagram. */
async function reduzir(ficheiro){
  const bmp = await createImageBitmap(ficheiro);
  const escala = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.9));
}
async function enviarImagemDoPost(ficheiro){
  const e = estado.postEditando;
  if(!e) return;
  estado.postsAGravar = true; estado.postsMensagem = null; pintar();
  try{
    const blob = await reduzir(ficheiro);
    const nome = new Date().toISOString().slice(0, 10) + "-"
      + String(ficheiro.name || "imagem").replace(/\.[^.]+$/, "").replace(/[^\w\-]+/g, "_").slice(0, 60) + ".jpg";
    const item = await graphAtual.escreverBinario(
      caminhoDrive(PASTA_IMAGENS + "/" + pastaDoPost(e) + "/" + nome) + ":/content", blob);
    delete estado.imagensPorProjeto[pastaDoPost(e)];
    e.imagensDoProjeto = await imagensDoProjeto(pastaDoPost(e));
    /* a enviada junta-se no fim das que o post já tem */
    Object.assign(e, POSTS.comImagens(e, POSTS.imagensDoPost(e).concat([{id:item.id, name:item.name}])));
    await miniatura(item.id);
  }catch(x){
    estado.postsMensagem = {ok:false, texto:"Não consegui enviar a imagem: " + (x.message || String(x))};
  }
  estado.postsAGravar = false;
  pintar();
}
async function gravarPost(p){
  const campos = POSTS.paraCampos(p);
  const existente = (estado.posts || []).filter(x => x.id === p.id)[0];
  if(existente && existente.__itemId) await hub.atualizar("Posts", existente.__itemId, campos, existente.__etag);
  else await hub.criar("Posts", campos);
}
async function guardarPost(pedir){
  lerEditor();
  const e = estado.postEditando;
  if(!e) return;
  if(!e.projectRef && !e.projectName){ estado.postsMensagem = {ok:false, texto:"Falta o projeto ou o assunto."}; return pintar(); }
  const eu = estado.utilizador && estado.utilizador.upn;
  /* os nomes das escolhidas, da galeria quando o post não os tinha */
  const daGaleria = id => (e.imagensDoProjeto || []).filter(i => i.id === id)[0];
  Object.assign(e, POSTS.comImagens(e, POSTS.imagensDoPost(e).map(i => ({id:i.id, name:i.name || (daGaleria(i.id) || {}).name}))));
  const img = daGaleria(e.imageId);
  let p = Object.assign({}, e, {projectName:e.projectRef ? nomeDoProjeto(e.projectRef) : e.projectName, updatedAt:agoraIso(),
                                imageName:img ? img.name : (e.imageName || null),
                                proposedBy:e.proposedBy || eu});
  delete p.novo; delete p.imagensDoProjeto; delete p.__itemId; delete p.__etag; delete p.__status;
  /* quem aprova e corrigiu fica registado; o post continua de quem o propôs */
  const aprovador = POSTS.aEditarParaAprovar(e, eu);
  if(aprovador){ p.editedBy = eu; p.editedAt = agoraIso(); }
  if(pedir === "aprovar"){
    const r = POSTS.aplicar(p, "aprovar", eu, agoraIso());
    if(r.erro){ estado.postsMensagem = {ok:false, texto:"Não aprovei: " + r.erro + "."}; return pintar(); }
    p = r;
  }else if(pedir){
    const r = POSTS.aplicar(p, "pedir-aprovacao", eu, agoraIso());
    if(r.erro){ estado.postsMensagem = {ok:false, texto:"Não pedi aprovação: " + r.erro + "."}; return pintar(); }
    p = r;
  }
  estado.postsAGravar = true; pintar(); aoTopo();
  try{
    await gravarPost(p);
    estado.postEditando = null;
    /* o calendário vai para o mês do que se acabou de guardar */
    if(p.plannedAt) estado.mesPosts = POSTS.mesDe(p.plannedAt);
    estado.postsMensagem = {ok:true, texto:pedir === "aprovar" ? "Corrigido e aprovado."
      : pedir ? "Pedido de aprovação enviado." : aprovador ? "Alterações guardadas; o post continua para aprovar." : "Rascunho guardado."};
    estado.postsAGravar = false;
    return lerPosts(true);
  }catch(x){
    estado.postsMensagem = {ok:false, texto:porqueNaoGravou(x)};
  }
  estado.postsAGravar = false;
  pintar();
}
function porqueNaoGravou(x){
  return (x.conflito ? "Alguém mudou este post entretanto — atualize e volte a tentar. " : "Não gravei: ") + (x.message || "");
}
/* Uma escrita sobre um post que já existe: escreve, diz o que fez e relê. */
async function escreverPost(fazer, mensagem){
  estado.postsAGravar = true; pintar(); aoTopo();
  try{
    await fazer();
    estado.postsMensagem = {ok:true, texto:mensagem};
    estado.postsAGravar = false;
    return lerPosts(true);
  }catch(x){
    estado.postsMensagem = {ok:false, texto:porqueNaoGravou(x)};
  }
  estado.postsAGravar = false;
  pintar();
}
function semMarcasDoItem(p){
  const limpo = Object.assign({}, p);
  delete limpo.__itemId; delete limpo.__etag; delete limpo.__status;
  return limpo;
}
async function mudarPost(id, acao){
  const p = porIdDoPost(id);
  if(!p) return;
  if(acao === "editar") return abrirPost(id);
  let comentario = null;
  if(acao === "devolver"){
    comentario = window.prompt("O que falta mudar neste post?");
    if(comentario === null) return;
  }
  const eu = estado.utilizador && estado.utilizador.upn;
  const r = POSTS.aplicar(p, acao, eu, agoraIso(), comentario);
  if(r.erro){ estado.postsMensagem = {ok:false, texto:"Não fiz: " + r.erro + "."}; return pintar(); }
  return escreverPost(
    () => hub.atualizar("Posts", p.__itemId, POSTS.paraCampos(semMarcasDoItem(r)), p.__etag),
    {aprovar:"Aprovado.", devolver:"Devolvido com o comentário.",
     retirar:"Voltou a rascunho.", publicar:"Marcado como publicado.",
     "pedir-aprovacao":"Pedido de aprovação enviado."}[acao] || "Feito.");
}
function remarcarPost(id){
  const p = porIdDoPost(id);
  if(!p) return;
  folha("Mudar data", '<label for="nova-data">Data</label><input type="date" id="nova-data" data-valor value="'
    + String(p.plannedAt || "").slice(0, 10) + '">', data => {
      const r = POSTS.remarcar(p, data, agoraIso());
      if(r.erro){ estado.postsMensagem = {ok:false, texto:"Não mudei: " + r.erro + "."}; return pintar(); }
      estado.mesPosts = POSTS.mesDe(r.plannedAt);
      escreverPost(() => hub.atualizar("Posts", p.__itemId, POSTS.paraCampos(semMarcasDoItem(r)), p.__etag),
                   "Data mudada.");
    });
}
/* Um post largado noutro dia. Muda logo no ecrã e grava a seguir; se a
   gravação for recusada, volta ao sítio e diz porquê. */
let relogioDoAviso = null;
function avisoQuePassa(){
  const este = estado.postsMensagem;
  clearTimeout(relogioDoAviso);
  relogioDoAviso = setTimeout(() => {
    if(estado.postsMensagem !== este || estado.postEditando) return;
    estado.postsMensagem = null;
    const el = palco().querySelector(".cal-aviso");
    if(el) el.remove();
  }, 7000);
}
async function porNoDia(id, dia, aAnular){
  const p = porIdDoPost(id);
  if(!p || estado.postsAGravar) return;
  const antes = String(p.plannedAt || "").slice(0, 10);
  const r = aAnular ? POSTS.remarcar(p, dia, agoraIso()) : POSTS.largarNoDia(p, dia, hojeLocal(), agoraIso());
  if(r.igual) return;
  if(r.erro){ estado.postsMensagem = {ok:false, fixa:true, texto:"Não mudei: " + r.erro + "."}; avisoQuePassa(); return pintar(); }
  const trocar = novo => { estado.posts = (estado.posts || []).map(x => x.id === id ? novo : x); };
  const marca = estado.marca;
  trocar(r); estado.postsAGravar = true; estado.postsMensagem = {ok:true, fixa:true, texto:"A gravar…"}; pintar();
  let mudou = false;
  try{
    await hub.atualizar("Posts", p.__itemId, POSTS.paraCampos(semMarcasDoItem(r)), p.__etag);
    mudou = true;
  }catch(x){
    if(estado.marca === marca){ trocar(p); estado.postsMensagem = {ok:false, fixa:true, texto:porqueNaoGravou(x)}; }
  }
  estado.postsAGravar = false;
  if(estado.marca !== marca) return pintar();
  if(!mudou) return pintar();
  const pt = d => d.split("-").reverse().slice(0, 2).join("-");
  estado.postsMensagem = {ok:true, fixa:true, texto:(p.projectName || p.projectRef || "Post") + ": " + (antes ? pt(antes) + " para " : "") + pt(dia) + ".",
                          anular:aAnular || !antes ? null : {id, dia:antes}};
  avisoQuePassa();
  return lerPosts(true);
}
function anularData(){
  const a = estado.postsMensagem && estado.postsMensagem.anular;
  if(!a) return;
  estado.mesPosts = POSTS.mesDe(a.dia);
  return porNoDia(a.id, a.dia, true);
}
ligarArrasto({
  raiz:palco,
  pode:() => !estado.postsAGravar && !estado.postEditando,
  virarMes:n => { estado.mesPosts = POSTS.somarMeses(estado.mesPosts || POSTS.mesDe(hojeLocal()), n); pintar(); },
  largar:(tipo, id, dia) => porNoDia(id, dia)
});
document.addEventListener("keydown", ev => {
  /* com uma imagem em grande, as setas passam e o Escape fecha só a imagem */
  if(estado.verImagem){
    const p = porIdDoPost(estado.verImagem.post), total = POSTS.imagensDoPost(p).length;
    if(ev.key === "Escape"){ estado.verImagem = null; return pintar(); }
    const passo = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
    const n = estado.verImagem.n + passo;
    if(passo && n >= 0 && n < total){
      estado.verImagem = {post:estado.verImagem.post, n}; pintar();
      original(POSTS.imagensDoPost(p)[n].id).then(pintar);
    }
    return;
  }
  if(ev.key !== "Escape" || !estado.postAberto || document.querySelector("[data-ok]")) return;
  estado.postAberto = null; pintar();
});
async function apagarPost(id){
  const p = porIdDoPost(id);
  if(!p || !POSTS.podeApagar(p)) return;
  if(!window.confirm("Apagar «" + (p.projectName || p.projectRef || "post") + "» do calendário?")) return;
  estado.postAberto = null;
  return escreverPost(() => hub.apagar("Posts", p.__itemId, p.__etag), "Apagado do calendário.");
}
function publicarRede(id, rede){
  const p = porIdDoPost(id);
  if(!p) return;
  const r = POSTS.publicarNaRede(p, rede, estado.utilizador && estado.utilizador.upn, agoraIso());
  if(r.erro){ estado.postsMensagem = {ok:false, texto:"Não fiz: " + r.erro + "."}; return pintar(); }
  return escreverPost(
    () => hub.atualizar("Posts", p.__itemId, POSTS.paraCampos(semMarcasDoItem(r)), p.__etag),
    r.status === "publicado" ? "Publicado em todas as redes." : "Publicado no " + POSTS.REDES[rede].nome + ".");
}
async function copiarTextoPost(id, rede){
  const p = porIdDoPost(id);
  if(!p) return;
  try{ await navigator.clipboard.writeText(POSTS.textoDaRede(p, rede || "instagram")); estado.postsMensagem = {ok:true, texto:"Texto do " + POSTS.REDES[rede || "instagram"].nome + " copiado."}; }
  catch(e){ estado.postsMensagem = {ok:false, texto:"Não consegui copiar: selecione o texto à mão."}; }
  pintar();
}
async function descarregarTodasPost(id){
  const p = porIdDoPost(id);
  const imgs = POSTS.imagensDoPost(p);
  if(!imgs.length) return;
  estado.postsMensagem = {ok:true, texto:"A juntar " + imgs.length + " imagens…"}; pintar();
  try{
    const dados = [];
    for(const i of imgs)           // uma de cada vez: no telemóvel, poupa a memória
      dados.push(new Uint8Array(await graphAtual.lerBinario("/sites/" + siteAtual + "/drive/items/" + encodeURIComponent(i.id) + "/content")));
    const nomes = POSTS.nomesParaZip(imgs);
    const zip = POSTS.zipGuardado(nomes.map((nome, n) => ({nome, dados:dados[n]})));
    const url = URL.createObjectURL(new Blob([zip], {type:"application/zip"}));
    const a = document.createElement("a");
    a.href = url; a.download = POSTS.nomeDoZip(p, p.projectRef ? nomeDoProjeto(p.projectRef) : p.projectName);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    estado.postsMensagem = {ok:true, texto:imgs.length + " imagens descarregadas, pela ordem do post."};
  }catch(e){
    estado.postsMensagem = {ok:false, texto:"Não consegui juntar as imagens: " + (e.message || e) + ". Descarregue-as uma a uma."};
  }
  pintar();
}
async function descarregarImagemPost(id, qual){
  const p = porIdDoPost(id);
  const img = POSTS.imagensDoPost(p)[Number(qual) || 0];
  if(!img) return;
  const r = await graphAtual.get("/sites/" + siteAtual + "/drive/items/" + encodeURIComponent(img.id));
  const url = r["@microsoft.graph.downloadUrl"];
  if(url) window.open(url, "_blank", "noopener");
}

/* ---------- ligar tudo -------------------------------------------------- */
async function carregarDoHub(){
  if(!hub) throw new Error("sem ligação ao Data Hub");
  return carregarCarteira(hub);
}

/* As duas marcas ficam guardadas; no ecrã está uma. Trocar de marca é voltar
   a filtrar, sem esperar pela rede. */
/* Uma consulta sem estado e com um projeto do mesmo nome já virou trabalho:
   é a leitura do Atelier, com a mesma função do Core. O que tem estado
   escrito fica como alguém o escreveu. */
function comProjetoDoMesmoNome(consultas){
  if(!window.NUC || typeof window.NUC.resolverIdentidade !== "function") return consultas;
  const candidatos = estado.projetos.filter(p => p.name).map(p => ({nome:p.name, p}));
  if(!candidatos.length) return consultas;
  return (consultas || []).map(c => {
    if(!c || c.projectId || c.projectRefused || c.status || !c.workName) return c;
    try{
      const r = window.NUC.resolverIdentidade(c.workName, candidatos);
      if(r && r.estado === "associado" && r.candidato)
        return Object.assign({}, c, {projectId:r.candidato.p.id});
    }catch(e){ /* sem certeza, fica em aberto */ }
    return c;
  });
}

function mostrarMarca(){
  const m = porMarca(estado.bruto, estado.marca);
  estado.projetos = comRotulos(m.projetos);
  estado.clientes = m.clientes; estado.tarefas = m.tarefas;
  estado.consultas = m.consultas; estado.qualidade = m.qualidade;
  /* As notas voltam do Data Hub como tudo o resto: escritas só em memória,
     desapareciam na recarga seguinte. */
  estado.notas = m.notas.map(notaCanonica);
  estado.colaboracoes = m.colaboracoes; estado.premios = m.premios;
  estado.faturacao = m.faturacao;
  estado.indice = construir({projetos:estado.projetos, clientes:estado.clientes,
                             tarefas:estado.tarefas, consultas:estado.consultas});
}

let tentarDeNovo = null;
async function sincronizar(){
  clearTimeout(tentarDeNovo);
  estado.aLer = true;
  marcarNavegacao(router.actual().nome);
  let b;
  try{ b = await criarBootstrap({store, carregar:carregarDoHub})(); }
  finally{ estado.aLer = false; }
  estado.bruto = b;
  mostrarMarca();
  estado.erroDeLeitura = b.stale ? (b.erro || null) : null;
  /* com rede e sem resposta, tenta-se outra vez sozinho */
  if(b.stale && hub && navigator.onLine) tentarDeNovo = setTimeout(sincronizar, 60000);
  if(b.fontes) estado.fontes = b.fontes;
  /* Sem leitura (b.stale), fica o que se sabia: não se inventa um Mac parado. */
  if(!b.stale){ estado.comandos = b.comandos || []; estado.mac = b.mac || null; }
  /* Até que dia vai cada fonte. Vem publicado pelo Sync Agent: o telemóvel
     não leu o SAF-T e não tem como o datar por conta própria. */
  if(b.frescura !== undefined) estado.frescura = b.frescura || {};
  /* Uma lista do Data Hub em baixo não esvazia a carteira, mas também não
     se esconde: o Perfil di-lo. */
  estado.fontesEmFalta = b.fontesEmFalta || [];
  /* A List do dinheiro é lida à parte, e um 403 nela é uma resposta
     legítima — para quem não pode ver o financeiro. Para quem pode, é uma
     fonte em baixo, e ficava calada: a carteira aparecia inteira, com todos
     os honorários vazios, com ar de não estarem preenchidos. */
  if(b.semFinanceiro && estado.financeiro
     && estado.fontesEmFalta.indexOf("ProjectFinance") < 0)
    estado.fontesEmFalta = estado.fontesEmFalta.concat(["ProjectFinance"]);
  estado.stale = b.stale;
  estado.lastSync = b.lastSync;
  if(!b.stale) await sync.flushOutbox();
  await actualizarPendentes();
  pintar();
}

async function arrancar(){
  /* O Service Worker regista-se primeiro e sozinho: o shell offline não pode
     depender de haver configuração, nem de a autenticação correr bem. Estava
     no fim, e uma app registada no Entra por configurar ficava sem offline
     sem ninguém perceber porquê. */
  if("serviceWorker" in navigator){
    /* Há versão nova: recarrega-se já, menos a meio de um post, que se
       perdia. Aí espera por se fechar o editor. */
    navigator.serviceWorker.addEventListener("message", ev => {
      if(ev.data !== "versao-nova") return;
      if(ev.ports && ev.ports[0]) ev.ports[0].postMessage("estou-aqui");
      const tenta = () => {
        const aEscrever = estado.postEditando || estado.postsAGravar
          || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
        if(aEscrever) setTimeout(tenta, 5000); else window.location.reload();
      };
      tenta();
    });
    try{
      const reg = await navigator.serviceWorker.register("./sw.js");
      /* uma app instalada fica aberta dias: pergunta ao voltar a ela */
      document.addEventListener("visibilitychange", () => {
        if(document.visibilityState === "visible") reg.update().catch(() => {});
      });
    }
    catch(e){ /* sem SW, a app continua — só não abre sem rede */ }
  }

  store = await criarStore();
  sync = criarSync({
    store,
    estaOnline: () => navigator.onLine,
    enviar: async m => {
      if(!hub) throw new Error("sem ligação");
      if(eAtualizacao(m)){
        const lista = m.entity;
        const alvo = await hub.get(lista, m.entityId || m.id);
        if(!alvo){ const e = new Error("o item a atualizar não existe no Data Hub"); e.permanente = true; throw e; }
        return hub.atualizar(lista, alvo.__itemId, m.payload, m.baseVersion || alvo.__etag);
      }
      return hub.criar(m.entity, m.payload);
    },
    aoMudarEstado: e => { estado.sync = e; marcarNavegacao(router.actual().nome); }
  });

  router = criarRouter(ROTAS, () => pintar());

  /* Delegado, e não ligado uma vez a cada botão: o palco é repintado a cada
     mudança de ecrã, e um listener posto no arranque morre com o HTML que o
     tinha. Ligações dentro de uma vista deixavam de funcionar sem um erro
     que se visse — o clique simplesmente não fazia nada. */
  document.addEventListener("click", ev => {
    const b = ev.target.closest ? ev.target.closest("[data-rota-ir]") : null;
    if(b) router.ir(b.getAttribute("data-rota-ir"));
  });
  /* Uma linha que leva a outro ecrã também tem de responder ao teclado: com
     role="link" e tabindex, quem navega por tabulação chega lá e carrega. */
  document.addEventListener("keydown", ev => {
    if(ev.key !== "Enter" && ev.key !== " ") return;
    const b = ev.target.closest ? ev.target.closest("[data-rota-ir]") : null;
    if(!b) return;
    ev.preventDefault();
    router.ir(b.getAttribute("data-rota-ir"));
  });
  /* O menu do telemóvel: a barra do PC, por cima do ecrã. Fecha-se ao
     escolher uma área, no véu, ou com Escape. */
  const fundoDoMenu = document.querySelector(".menu-fundo");
  const botaoDoMenu = document.querySelector('[data-acao="abrir-menu"]');
  const menu = aberto => {
    document.body.classList.toggle("menu-aberto", aberto);
    if(fundoDoMenu) fundoDoMenu.hidden = !aberto;
    if(botaoDoMenu) botaoDoMenu.setAttribute("aria-expanded", aberto ? "true" : "false");
    if(aberto){ const a = document.querySelector('.lado-menu a[aria-current="page"]') || document.querySelector(".lado-menu a"); if(a) a.focus(); }
  };
  if(botaoDoMenu) botaoDoMenu.addEventListener("click", () => menu(!document.body.classList.contains("menu-aberto")));
  if(fundoDoMenu) fundoDoMenu.addEventListener("click", () => menu(false));
  document.querySelectorAll(".lado-menu a").forEach(a => a.addEventListener("click", () => menu(false)));
  document.addEventListener("keydown", ev => {
    if(ev.key === "Escape" && document.body.classList.contains("menu-aberto")){ menu(false); if(botaoDoMenu) botaoDoMenu.focus(); }
  });
  window.addEventListener("hashchange", () => menu(false));
  const marca = document.querySelector('[data-acao="trocar-marca"]');
  if(marca) marca.addEventListener("click", () => trocarMarca());
  document.querySelectorAll("[data-marca]").forEach(b =>
    b.addEventListener("click", () => trocarMarca(b.getAttribute("data-marca"))));

  window.addEventListener("online", () => { sincronizar(); });
  window.addEventListener("offline", () => { estado.stale = true; pintar(); });

  /* Primeiro pinta-se com o que está em cache — abrir tem de ser instantâneo
     — e só depois se vai à rede. */
  await sincronizarLocal();
  router.arrancar();

  const cfg = window.CORP_CONFIG;
  if(!cfg){ estado.erro = "Falta o config.js: copie o config.example.js."; pintar(); return; }

  let r = {ok:false};
  try{ r = await auth.init(cfg); }
  catch(e){ estado.aLigar = false; estado.erro = "Autenticação indisponível: " + (e.message || e); }
  if(r.ok && auth.conta()){
    const graph = criarGraph({token:auth.token});
    try{
      const siteId = await descobrirSite(graph, cfg.siteHostname, cfg.sitePath);
      const provisorio = criarDataHub({graph, siteId, listas:{}});
      /* As Lists que a app precisa vêm do código, não da configuração:
         acrescentar uma vista e esquecer o «config.js» dava um ecrã vazio
         sem erro nenhum. O que estiver configurado junta-se, para uma
         instalação poder ter mais. */
      const listas = await provisorio.descobrirListas(
        LISTAS_NECESSARIAS.concat(cfg.listas || [])
          .filter((n, i, a) => a.indexOf(n) === i));
      siteAtual = siteId; graphAtual = graph;
      hub = criarDataHub({graph, siteId, listas});
      const conta = auth.conta();
      const autorizado = await auth.autorizar(hub, conta.username);
      if(!autorizado.permitido){
        estado.erro = "Acesso negado: " + autorizado.razao;
        hub = null; estado.aLigar = false; pintar(); return;
      }
      estado.utilizador = {upn:conta.username, nome:conta.name, papel:autorizado.papel};
      estado.financeiro = podeVerFinanceiro(autorizado.registo);
      estado.pessoas = autorizado.pessoas || {};
      estado.aLigar = false;
      await sincronizar();
    }catch(e){
      estado.aLigar = false;
      estado.erro = "Não foi possível ligar ao Data Hub: " + (e.message || e);
      pintar();
    }
  }else{
    estado.aLigar = false;
    pintar();
  }

}

async function sincronizarLocal(){
  const [projects, clients, tasks, consultations, quality,
         collaborations, awards, notes] = await Promise.all([
    store.getAll("projects"), store.getAll("clients"), store.getAll("tasks"),
    store.getAll("consultations"), store.getAll("quality"),
    store.getAll("collaborations"), store.getAll("awards"), store.getAll("notes")
  ]);
  estado.bruto = {projects, clients, tasks, consultations, quality, collaborations, awards, notes,
                  billing:(await store.meta("billing")) || []};
  mostrarMarca();
  estado.lastSync = await store.meta("lastSync");
  estado.stale = !!estado.lastSync;
  await actualizarPendentes();
}

arrancar();
