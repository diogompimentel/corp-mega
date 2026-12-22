/* A sincronização vista do telemóvel.

   Três coisas: escrever ações mesmo sem rede, enviá-las quando ela volta, e
   nunca enviar a mesma duas vezes.

   A chave de idempotência é do cliente e viaja com a ação. É ela que faz
   um envio repetido — porque a rede caiu depois de o servidor gravar — não
   criar uma segunda tarefa. */

export function uuid(){
  if(typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  /* Sem crypto.randomUUID a app não pode ficar sem identificadores: um
     fallback com tempo e aleatoriedade chega para não colidir. */
  return "m-" + Date.now().toString(36) + "-"
    + Math.random().toString(36).slice(2, 10);
}

export function criarSync({store, estaOnline, enviar, aoMudarEstado}){
  const avisar = e => { if(typeof aoMudarEstado === "function") aoMudarEstado(e); };

  async function mutate(m){
    const mutationId = m.mutationId || uuid();
    const jaLa = (await store.getAll("outbox")).some(x => x.mutationId === mutationId);
    const registo = {
      id:mutationId, mutationId,
      type:m.type, entity:m.entity, entityId:m.id || null,
      projectId:m.projectId || null, baseVersion:m.baseVersion || null,
      payload:m.payload || {}, status:"pending",
      criadaEm:m.criadaEm || new Date().toISOString(), erro:null
    };
    /* A mesma mutação escrita duas vezes é a mesma intenção: fica uma. */
    if(!jaLa) await store.put("outbox", registo);

    if(estaOnline()){
      try{ await flushOutbox(); }catch(e){ /* fica em fila; a próxima tenta */ }
    }
    return registo;
  }

  async function flushOutbox(){
    if(!estaOnline()) return {enviadas:0, pendentes:(await store.getAll("outbox")).length};
    avisar("a-sincronizar");
    /* Por ordem de escrita: uma tarefa criada antes de ser concluída tem de
       chegar primeiro, senão o servidor recebe uma conclusão de algo que
       ainda não existe. */
    const fila = (await store.getAll("outbox"))
      .filter(m => m.status !== "conflict" && m.status !== "failed")
      .sort((a, b) => String(a.criadaEm).localeCompare(String(b.criadaEm)));

    let enviadas = 0;
    for(const m of fila){
      try{
        await enviar(m);
        await store.remove("outbox", m.id);
        enviadas++;
      }catch(e){
        if(e && e.conflito){
          /* Um conflito não se resolve às escondidas nem se deita fora: a
             ação fica, marcada, para uma pessoa decidir. */
          await store.put("outbox", Object.assign({}, m, {
            status:"conflict", erro:String(e.message || e)}));
          continue;
        }
        /* Uma recusa que não passa com o tempo (o Data Hub diz que o pedido
           está errado, ou o item não existe) ficava à cabeça da fila e
           prendia tudo o que vinha atrás, para sempre. Fica marcada, à vista,
           e a fila continua. */
        if(falhaDeVez(e)){
          await store.put("outbox", Object.assign({}, m, {
            status:"failed", erro:String((e && e.message) || e)}));
          continue;
        }
        /* Erro de rede: pára aqui e mantém a ordem para a próxima vez. */
        avisar("erro");
        break;
      }
    }
    const restantes = await store.getAll("outbox");
    avisar(restantes.length ? "erro" : "ok");
    return {enviadas, pendentes:restantes.length};
  }

  async function pendentes(){
    const fila = await store.getAll("outbox");
    const porEnviar = fila.filter(m => m.status !== "conflict" && m.status !== "failed");
    return {
      total:fila.length,
      conflitos:fila.filter(m => m.status === "conflict").length,
      falhadas:fila.filter(m => m.status === "failed").map(m => ({id:m.id, tipo:m.type, erro:m.erro, criadaEm:m.criadaEm})),
      /* a mais antiga por enviar: uma ação parada há um dia é um problema,
         mesmo que a rede pareça estar bem */
      maisAntiga:porEnviar.map(m => m.criadaEm).sort()[0] || null
    };
  }

  /* Uma ação que o Data Hub recusou fica à vista; quem a vê decide. Tentar
     outra vez põe-na de volta na fila, no mesmo lugar (a ordem é a de
     criação). Descartar tira-a deste aparelho: não chegou a lado nenhum. */
  async function falhada(id){
    const m = (await store.getAll("outbox")).filter(x => x.id === id)[0];
    return m && m.status === "failed" ? m : null;
  }
  async function retentar(id){
    const m = await falhada(id);
    if(!m) return false;
    const de_novo = Object.assign({}, m, {status:"pending"});
    delete de_novo.erro;
    await store.put("outbox", de_novo);
    await flushOutbox();
    return true;
  }
  async function descartar(id){
    if(!(await falhada(id))) return false;
    await store.remove("outbox", id);
    return true;
  }

  return {mutate, flushOutbox, pendentes, retentar, descartar};
}


/* ---------- o arranque ---------------------------------------------------
   Com rede, traz o retrato novo e guarda-o. Sem rede, devolve o último que
   houver — e diz que é velho. Um ecrã vazio por causa de um elevador seria
   a app a mentir sobre a carteira. */
export function criarBootstrap({store, carregar}){
  return async function bootstrap(){
    let novo;
    try{ novo = await carregar(); }
    catch(e){
      const [projects, clients, consultations, tasks, quality,
             collaborations, awards, notes] = await Promise.all([
        store.getAll("projects"), store.getAll("clients"), store.getAll("consultations"),
        store.getAll("tasks"), store.getAll("quality"),
        store.getAll("collaborations"), store.getAll("awards"), store.getAll("notes")
      ]);
      return {stale:true, lastSync:await store.meta("lastSync"),
              frescura:await store.meta("frescura"),
              projects, clients, consultations, tasks, quality,
              collaborations, awards, notes, billing:(await store.meta("billing")) || [],
              erro:String(e && e.message || e)};
    }

    /* Ler correu bem: é isto que se mostra. Guardar no aparelho é outra
       coisa, e uma gravação recusada deitava fora o que se acabara de ler e
       dizia «offline» com a rede a funcionar. */
    const agora = new Date().toISOString();
    let erroAoGuardar = null;
    try{
      await Promise.all(["projects", "clients", "consultations", "tasks", "quality",
                         "collaborations", "awards", "notes"].map(l =>
        store.clear(l).then(() => store.putMany(l, novo[l] || []))));
      await store.meta("lastSync", agora);
      /* A idade de cada fonte guarda-se com o retrato: sem rede, o dinheiro
         em cache continua a poder dizer de quando é. */
      await store.meta("frescura", novo.frescura || null);
      await store.meta("billing", novo.billing || []);
    }catch(e){ erroAoGuardar = String(e && e.message || e); }
    return Object.assign({stale:false, lastSync:agora, erroAoGuardar}, novo);
  };
}

/* Uma mudança atualiza um item que já existe, ou cria um novo. Fechar uma
   tarefa atualiza a tarefa. Um comando cria-se sempre: até 2026-12-22 o
   «Estado» do projeto ia como comando mas era tratado como atualização,
   procurava no Data Hub um comando que ainda não existia, falhava com «item
   desaparecido», e nenhum estado mudado na app chegou alguma vez ao
   projeto. */
export function eAtualizacao(m){
  return !!m && m.entity !== "Commands" && (m.type === "task.complete" || m.type === "project.state");
}

/* Uma recusa definitiva: o Data Hub responde que o pedido está errado (4xx),
   ou quem envia diz que não há como (o item a atualizar não existe). Sessão
   expirada (401), tempo esgotado (408) e excesso de pedidos (429) passam
   com o tempo, e esperam na fila. */
export function falhaDeVez(e){
  if(!e) return false;
  if(e.permanente) return true;
  const s = Number(e.status);
  return s >= 400 && s < 500 && [401, 408, 429].indexOf(s) < 0;
}
/* Há quanto tempo, em horas, está parada a ação mais antiga. */
export function horasParada(maisAntiga, agora){
  if(!maisAntiga) return 0;
  return Math.max(0, (Date.parse(agora || new Date().toISOString()) - Date.parse(maisAntiga)) / 3600000);
}
