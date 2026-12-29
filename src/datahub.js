/* O Data Hub, visto do telemóvel.

   Lê as Lists e devolve o modelo canónico — o mesmo contrato que o desktop
   usa — em vez de itens do SharePoint. O «Payload» traz o modelo completo;
   as colunas servem os filtros do lado do servidor.

   Escrever é sempre com uma chave de idempotência: a mesma ação enviada
   duas vezes cria uma coisa só. */

export function criarDataHub({graph, siteId, listas}){
  const base = () => "/sites/" + siteId;

  function idDaLista(nome){
    const id = (listas || {})[nome];
    if(!id) throw new Error("lista desconhecida: " + nome);
    return id;
  }

  function doItem(item){
    const f = (item && item.fields) || {};
    if(f.Payload){
      try{
        const p = JSON.parse(f.Payload);
        /* o id do item SharePoint fica à mão para o PATCH, sem poluir o
           modelo canónico */
        /* o estado da linha não vai no Payload e é preciso: uma exceção
           resolvida não pode voltar a pedir o mesmo trabalho */
        /* nem todos os modelos levam «id» (colaborações e prémios não levam),
           e sem ele o IndexedDB recusa guardá-los */
        return Object.assign({}, p, {id:p.id || f.EntityId || ("item-" + item.id), __itemId:item.id, __etag:item["@odata.etag"] || null,
                                     __status:f.Status || null});
      }catch(e){ /* payload ilegível: devolve-se os campos, que são melhores que nada */ }
    }
    return Object.assign({}, f, {__itemId:item.id, __etag:item["@odata.etag"] || null});
  }

  async function list(nome, opcoes){
    opcoes = opcoes || {};
    let caminho = base() + "/lists/" + idDaLista(nome) + "/items?expand=fields";
    if(opcoes.changedSince)
      caminho += "&$filter=fields/UpdatedAt ge '" + encodeURIComponent(opcoes.changedSince) + "'";
    const itens = [];
    let seguinte = caminho;
    while(seguinte){
      const pagina = await graph.get(seguinte);
      (pagina.value || []).forEach(i => itens.push(doItem(i)));
      seguinte = pagina["@odata.nextLink"] || null;
    }
    return itens;
  }

  async function get(nome, entityId){
    const todos = await list(nome);
    return todos.filter(i => i.id === entityId || i.EntityId === entityId)[0] || null;
  }

  async function criar(nome, campos){
    return graph.post(base() + "/lists/" + idDaLista(nome) + "/items", {fields:campos});
  }

  async function atualizar(nome, itemId, campos, etag){
    /* Com ETag, o servidor recusa a escrita se a versão mudou entretanto —
       é o que impede o telemóvel de apagar em silêncio uma alteração feita
       no Mac dois minutos antes. */
    return graph.patch(base() + "/lists/" + idDaLista(nome) + "/items/" + itemId + "/fields",
                       campos, etag ? {"If-Match":etag} : undefined);
  }

  /* Apagar também leva o ETag: não se apaga uma linha que outra pessoa
     acabou de mudar. O SharePoint guarda-a na reciclagem do site. */
  async function apagar(nome, itemId, etag){
    return graph.apagar(base() + "/lists/" + idDaLista(nome) + "/items/" + itemId,
                        etag ? {"If-Match":etag} : undefined);
  }

  /* Descobrir os ids das Lists uma vez, e guardá-los. */
  async function descobrirListas(nomes){
    const r = await graph.get(base() + "/lists");
    const mapa = {};
    (r.value || []).forEach(l => {
      const nome = l.displayName || l.name;
      if(!nomes || nomes.indexOf(nome) >= 0) mapa[nome] = l.id;
    });
    return mapa;
  }

  return {list, get, criar, atualizar, apagar, descobrirListas};
}

/* ---------- a carteira toda, sem tudo ou nada ---------------------------
   Ler as listas com um «Promise.all» fazia uma lista em baixo apagar as
   outras: se as Tarefas falhassem, a app caía na cache e não mostrava
   projeto nenhum. Cada lista é lida por si; o que falha fica dito.

   A exceção é «Projects»: sem carteira não há nada para mostrar, e aí vale
   mais o último retrato em cache do que um ecrã vazio. */
/* «ProjectFinance» não entra aqui: é lida à parte, porque um 403 nela é
   uma resposta legítima e não uma fonte em baixo. */
/* «Collaborations» e «Awards» são recentes: um Data Hub que ainda não as
   tenha responde com erro, e isso é uma fonte em falta como as outras — a
   carteira continua, e o telemóvel diz o que não conseguiu ler. */
/* «NotesDecisions» era escrita e nunca lida: uma nota escrita no telemóvel
   desaparecia do ecrã na recarga seguinte, e nenhuma nota do computador
   chegava cá. Escrever num sítio que ninguém lê é a pior das duas metades. */
const LISTAS = ["Projects", "Clients", "Tasks", "Consultations", "Conflicts",
                "Collaborations", "Awards", "NotesDecisions", "AppMeta"];

/* Todas as Lists de que a app precisa, dita por quem as lê e escreve. O
   «config.js» tinha a lista à mão e ficou para trás: faltavam-lhe
   «ProjectFinance», «Collaborations» e «Awards», e o resultado não era um
   erro — era uma carteira inteira sem honorários, sem faturado e sem por
   faturar, com o ar de quem ainda não os tinha preenchido. Uma lista que o
   código sabe de cor não se repete numa configuração. */
export const LISTAS_NECESSARIAS = LISTAS.concat(
  ["ProjectFinance", "NotesDecisions", "Commands", "Users", "AuditLog",
   "Aliases", "SyncRuns", "Posts"]);
const CHAVE = {Projects:"projects", Clients:"clients", Tasks:"tasks",
               Consultations:"consultations", Conflicts:"quality",
               Collaborations:"collaborations", Awards:"awards",
               NotesDecisions:"notes", AppMeta:"meta"};

/* O dinheiro vive na List «ProjectFinance», que pode ter permissões
   próprias. Quem não lhe chega recebe um 403 — e isso não é uma fonte em
   falta, é a resposta certa: a carteira continua, sem valores. */
async function juntarFinanceiro(hub, projetos){
  let finance = null;
  try{
    finance = await hub.list("ProjectFinance");
  }catch(e){
    /* Sem acesso, ou sem a List: o projeto fica como veio, sem números. */
    return {projetos, semAcesso:true};
  }
  const porId = {};
  (finance || []).forEach(f => { if(f && f.id && !f.pedido) porId[f.id] = f; });
  /* Honorários escritos no telemóvel que o Mac ainda não aplicou: mostram-se
     já, senão a leitura seguinte trazia de volta o valor antigo. */
  const pedidos = (finance || []).filter(f => f && f.pedido && (f.pedido.tipo === "project.fees" || f.pedido.tipo === "project.billed")
      && (f.pedido.status || "pending") === "pending")
    .sort((a, b) => String(a.pedido.quando).localeCompare(String(b.pedido.quando)));
  const editar = typeof window !== "undefined" && window.NUC && window.NUC.editarCanonico;
  const comPedido = p => editar ? pedidos.filter(f => f.pedido.projectId === p.id)
    .reduce((r, f) => Object.assign(editar(r, f.pedido.tipo === "project.billed"
      ? {faturadas:f.pedido.faturadas} : {honorarios:f.pedido.valor}), {pendente:true}), p) : p;

  return {
    projetos: (projetos || []).map(p => {
      const meu = porId[p.id];
      if(!meu) return comPedido(p);
      return comPedido(Object.assign({}, p, {
        finance: Object.assign({}, p.finance || {}, meu.finance || {}),
        /* A proveniência do dinheiro viaja com o dinheiro: em «Projects» ela
           vem vazia de propósito, porque «1.211,80 € recebidos para 495,00 €
           de base» é um valor escrito por palavras. */
        provenance: Object.assign({}, p.provenance || {}, meu.provenance || {}),
        health: (p.health || []).concat(
          (meu.health || []).filter(h => (p.health || []).indexOf(h) < 0))
      }));
    }),
    pedidos:pedidos.map(f => ({id:f.id, tipo:f.pedido.tipo, criadoEm:f.pedido.quando, pasta:f.pedido.folderRef || null, quem:f.pedido.quem || null})),
    faturacao:(finance || []).filter(f => f && (Array.isArray(f.documents) || f.months || Array.isArray(f.quarters))),
    semAcesso:false
  };
}

export async function carregarCarteira(hub){
  const carteira = {projects:[], clients:[], tasks:[], consultations:[], quality:[],
                    collaborations:[], awards:[], notes:[], meta:[], fontesEmFalta:[]};

  const projetos = await hub.list("Projects");
  const comDinheiro = await juntarFinanceiro(hub, projetos || []);
  carteira.projects = comDinheiro.projetos;
  carteira.billing = comDinheiro.faturacao || [];
  carteira.semFinanceiro = comDinheiro.semAcesso;

  /* Os comandos que ainda não chegaram aos processos: vão-se aplicar no Mac,
     e o telemóvel diz que estão à espera dele. */
  const comandos = hub.list("Commands").then(itens => {
    carteira.comandos = (itens || []).filter(c => (c.Status || c.status) === "pending").map(c => {
      let carga = {};
      try{ carga = JSON.parse(c.Payload || "{}"); }catch(e){}
      return {id:c.EntityId || c.id, tipo:c.Type, criadoEm:c.CreatedAt, pasta:carga.folderRef || null, quem:carga.quem || null};
    }).concat(comDinheiro.pedidos || []);
  }).catch(() => { carteira.comandos = null; });

  /* ao mesmo tempo: uma a seguir à outra eram oito segundos à espera */
  await Promise.all([comandos].concat(LISTAS.map(async nome => {
    if(nome === "Projects") return;
    try{
      const itens = (await hub.list(nome)) || [];
      carteira[CHAVE[nome]] = (nome === "Conflicts")
        /* O que se resolveu sai, e o que alguém explicou por escrito
           também: é a mesma regra do Atelier, que mostra esses à parte. */
        ? itens.filter(i => {
            const estado = i.__status || "aberto";
            return estado !== "resolvido" && estado !== "explicado" && !i.explained;
          })
        : itens;
    }catch(e){
      carteira.fontesEmFalta.push(nome);
    }
  })));

  /* A saúde das fontes é publicada pelo Sync Agent; o telemóvel lê-a, não a
     recalcula — não tem como saber se o Moloni foi lido no Mac. */
  const health = (carteira.meta || []).filter(
    m => (m.Key || m.key) === "health")[0];
  if(health){
    try{ carteira.fontes = JSON.parse(health.Value || health.value || "[]"); }
    catch(e){ carteira.fontes = []; }
  }
  /* E até que dia vai cada uma, que é outra pergunta: a saúde diz se a
     leitura correu, isto diz de quando são os números. O Financeiro mostrava
     dinheiro sem data, e o SAF-T do Moloni acaba no dia em que alguém o
     exportou. */
  const frescura = (carteira.meta || []).filter(
    m => (m.Key || m.key) === "sources")[0];
  if(frescura){
    try{ carteira.frescura = JSON.parse(frescura.Value || frescura.value || "{}"); }
    catch(e){ carteira.frescura = {}; }
  }
  /* A última passagem do Mac, que é quem aplica os comandos. */
  const mac = (carteira.meta || []).filter(m => (m.Key || m.key) === "mac")[0];
  if(mac){
    try{ carteira.mac = JSON.parse(mac.Value || mac.value || "{}"); }
    catch(e){ carteira.mac = null; }
  }
  /* O que já não existe na origem continua na List: escondia-se atrás de um
     projeto repetido ou de uma colaboração que já é de um projeto. Sem esta
     nota do Sync Agent, mostra-se tudo. */
  const vivos = (carteira.meta || []).filter(m => (m.Key || m.key) === "live")[0];
  if(vivos){
    try{
      const v = JSON.parse(vivos.Value || vivos.value || "{}");
      ["projects", "clients", "consultations", "collaborations", "awards"].forEach(k => {
        if(!Array.isArray(v[k]) || !v[k].length) return;
        const ha = new Set(v[k]);
        carteira[k] = (carteira[k] || []).filter(x => ha.has(String(x.id)));
      });
    }catch(e){ /* nota ilegível: mostra-se tudo */ }
  }
  delete carteira.meta;
  return carteira;
}

/* Onde fica o site, a partir do hostname e do caminho. */
export async function descobrirSite(graph, hostname, sitePath){
  const r = await graph.get("/sites/" + hostname + ":" + sitePath);
  return r.id;
}
