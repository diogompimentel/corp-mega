/* POSTS — o que se publica nas redes, com um passo de aprovação.

   Pedido do atelier a 2026-12-18: «preciso de algo em que eu ponha os posts
   e ele possa aprovar para depois publicar, ou vice-versa». Quem propõe não
   aprova o seu próprio post; quem aprova pode ser qualquer outra pessoa da
   app. Publicar continua a ser à mão — a app deixa o texto e a imagem
   prontos, e regista quem fez cada passo.

   Tudo aqui é puro: recebe dados, devolve dados. Quem lê e escreve na List
   «Posts» do Data Hub é a «app.js».

   O texto sugerido segue a regra do núcleo de conteúdo: só factos que o
   projeto tem. O que falta fica assinalado entre parêntesis retos, para
   quem prepara o post saber o que tem de confirmar antes de o pedir. */

export const ESTADOS = ["rascunho", "para-aprovar", "aprovado", "devolvido", "publicado"];
export const ROTULO = {
  "rascunho":"Rascunho", "para-aprovar":"Para aprovar", "aprovado":"Aprovado",
  "devolvido":"Devolvido", "publicado":"Publicado"
};

function igual(a, b){
  return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase()
    && String(a || "").trim() !== "";
}

/* O que esta pessoa pode fazer com este post, agora. */
export function acoesPossiveis(post, eu){
  if(!post) return [];
  const autor = igual(post.proposedBy, eu);
  switch(post.status){
    case "rascunho":
    case "devolvido":
      return ["editar", "pedir-aprovacao"];
    case "para-aprovar":
      /* quem propôs não aprova o seu: pode retirar o pedido para mexer */
      return autor ? ["retirar"] : ["aprovar", "devolver"];
    case "aprovado":
      return ["publicar", "retirar"];
    default:
      return [];
  }
}

/* Aplica uma ação. Devolve o post novo, ou {erro}. Não muda o recebido. */
export function aplicar(post, acao, eu, agora, comentario){
  if(acoesPossiveis(post, eu).indexOf(acao) < 0)
    return {erro:"«" + acao + "» não se pode fazer a um post " + (ROTULO[post.status] || post.status).toLowerCase()
                 + (acao === "aprovar" && igual(post.proposedBy, eu) ? " proposto por si" : "")};
  const novo = Object.assign({}, post, {updatedAt:agora});
  if(acao === "pedir-aprovacao"){
    if(!String(post.caption || "").trim()) return {erro:"falta o texto"};
    if(!post.imageId) return {erro:"falta a imagem"};
    if(!post.plannedAt) return {erro:"falta a data"};
    if(/\[falta:/.test(post.caption)) return {erro:"o texto ainda tem factos por confirmar, entre parêntesis retos"};
    novo.status = "para-aprovar"; novo.proposedBy = eu; novo.comment = null;
  }
  if(acao === "aprovar"){ novo.status = "aprovado"; novo.approvedBy = eu; novo.approvedAt = agora; }
  if(acao === "devolver"){
    if(!String(comentario || "").trim()) return {erro:"diga o que falta, para quem propôs saber o que mudar"};
    novo.status = "devolvido"; novo.comment = String(comentario).trim();
    novo.approvedBy = null; novo.approvedAt = null;
  }
  if(acao === "retirar"){ novo.status = "rascunho"; novo.approvedBy = null; novo.approvedAt = null; }
  if(acao === "publicar"){ novo.status = "publicado"; novo.publishedAt = agora; novo.publishedBy = eu; }
  return novo;
}

/* ---------- SharePoint <-> modelo -------------------------------------- */
export function paraCampos(p){
  return {
    Title: String(p.projectName || p.projectRef || "post").slice(0, 250),
    EntityId: p.id, Brand: p.brand, ProjectRef: p.projectRef || null,
    PlannedAt: p.plannedAt ? (String(p.plannedAt).slice(0, 10) + "T12:00:00Z") : null,
    Status: p.status, Caption: p.caption || "",
    ImageUrl: p.imageId || null, ImageName: p.imageName || null,
    ProposedBy: p.proposedBy || null, ApprovedBy: p.approvedBy || null,
    ApprovedAt: p.approvedAt || null, PublishedAt: p.publishedAt || null,
    Comment: p.comment || null, UpdatedAt: p.updatedAt || null,
    Payload: JSON.stringify(p)
  };
}
export function doItem(item){
  /* o «datahub.js» já abriu o Payload; os campos de coluna mandam no
     estado, porque é por eles que o SharePoint filtra */
  const p = Object.assign({}, item);
  if(item.__status) p.status = item.__status;
  return p;
}

/* ---------- o texto, a partir do projeto --------------------------------- */
function nomeLimpo(n){
  return String(n || "").replace(/^\s*\d+[.\-_ ]*/, "").replace(/\s*_+\s*/g, " · ").trim();
}
export function textoSugerido(projeto, marca){
  const p = projeto || {};
  const falta = o => "[falta: " + o + "]";
  const nome = nomeLimpo(p.name || p.folderRef) || falta("nome do projeto");
  /* Só o concelho, nunca a rua: a morada de uma casa de um cliente não se
     põe num post. A projeção escreve «rua, freguesia, concelho»; com uma
     parte só não se sabe qual é, e pergunta-se. */
  const partes = String(p.location || "").split(",").map(x => x.trim()).filter(Boolean);
  const local = partes.length >= 2 ? partes[partes.length - 1] : falta("concelho");
  const fase = p.phaseLabel || null;
  const linhas = [nome, local + (fase ? " · " + fase : "")];
  linhas.push("");
  linhas.push(marca === "opere"
    ? "Visualização arquitetónica · OPERE"
    : "Projeto CO.RP Arquitetos");
  return linhas.join("\n");
}

/* ---------- o que propor a seguir ------------------------------------------
   Um projeto que já tem post nos últimos noventa dias, ou um em curso de
   aprovação, não se propõe outra vez. Os que têm imagens à mão vêm
   primeiro — sem imagem não há post. A data é a seguinte à última
   agendada, à cadência dada (sete dias por omissão). */
export function sugestoes({projetos, posts, imagens, hoje, cadencia, quantas}){
  cadencia = cadencia || 7; quantas = quantas || 3;
  const recentes = new Set();
  const limite = somarDias(hoje, -90);
  (posts || []).forEach(p => {
    if(!p.projectRef) return;
    if(p.status !== "publicado" || String(p.publishedAt || p.plannedAt || "") >= limite)
      recentes.add(p.projectRef);
  });
  const ultimas = (posts || []).map(p => String(p.plannedAt || "").slice(0, 10)).filter(Boolean).sort();
  let data = ultimas.length && ultimas[ultimas.length - 1] >= hoje
    ? somarDias(ultimas[ultimas.length - 1], cadencia) : somarDias(hoje, 2);
  /* as imagens podem vir já listadas, ou só contadas (a pasta diz quantas
     tem, e lê-se o conteúdo depois, só das que se propõem) */
  const imagensDe = ref => {
    const v = (imagens || {})[ref];
    return Array.isArray(v) ? v.length : (typeof v === "number" ? v : 0);
  };
  const candidatos = (projetos || [])
    .filter(p => p && p.folderRef && !recentes.has(p.folderRef)
                 && p.operationalState !== "Suspenso")
    .map(p => ({p, n:imagensDe(p.folderRef)}))
    .filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n || String(b.p.folderRef).localeCompare(String(a.p.folderRef)));
  return candidatos.slice(0, quantas).map(x => {
    const v = (imagens || {})[x.p.folderRef];
    const s = {projeto:x.p, plannedAt:data, imagens:Array.isArray(v) ? v : [],
               porque:x.n + (x.n === 1 ? " imagem" : " imagens") + " na pasta, sem post nos últimos 90 dias"};
    data = somarDias(data, cadencia);
    return s;
  });
}
export function somarDias(iso, n){
  const d = new Date(String(iso).slice(0, 10) + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/* As listas do ecrã, do ponto de vista de quem está a ver. */
export function porSeccao(posts, eu){
  const s = {aprovar:[], meus:[], publicar:[], feitos:[]};
  (posts || []).forEach(p => {
    if(p.status === "para-aprovar") (igual(p.proposedBy, eu) ? s.meus : s.aprovar).push(p);
    else if(p.status === "aprovado") s.publicar.push(p);
    else if(p.status === "publicado") s.feitos.push(p);
    else s.meus.push(p);
  });
  const porData = (a, b) => String(a.plannedAt || "9").localeCompare(String(b.plannedAt || "9"));
  s.aprovar.sort(porData); s.meus.sort(porData); s.publicar.sort(porData);
  s.feitos.sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
  s.feitos = s.feitos.slice(0, 10);
  return s;
}
