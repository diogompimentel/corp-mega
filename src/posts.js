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
      /* quem propôs não aprova o seu: pode retirar o pedido para mexer.
         Quem aprova pode corrigir e aprovar logo, sem devolver (Diogo,
         2026-12-22): o post continua proposto por quem o propôs. */
      return autor ? ["retirar"] : ["editar", "aprovar", "devolver"];
    case "aprovado":
      return ["publicar", "retirar"];
    default:
      return [];
  }
}

function faltaParaAprovar(post){
  const redes = redesDe(post.brand);
  const semTexto = redes.filter(r => !textoDaRede(post, r).trim());
  if(semTexto.length) return "falta o texto" + (redes.length > 1 ? " de " + semTexto.map(r => REDES[r].nome).join(", ") : "");
  /* a imagem pode vir depois (fotografias ainda por tirar): aprova-se o
     texto e a data, e é publicar que a exige (Diogo, 2026-12-22) */
  if(!post.plannedAt) return "falta a data";
  if(redes.some(r => /\[falta:/.test(textoDaRede(post, r)))) return "o texto ainda tem factos por confirmar, entre parêntesis retos";
  return null;
}
/* Quem está a aprovar e abriu o post para o corrigir. */
export function aEditarParaAprovar(post, eu){
  return !!post && post.status === "para-aprovar" && !igual(post.proposedBy, eu);
}

/* Aplica uma ação. Devolve o post novo, ou {erro}. Não muda o recebido. */
export function aplicar(post, acao, eu, agora, comentario){
  if(acoesPossiveis(post, eu).indexOf(acao) < 0)
    return {erro:"«" + acao + "» não se pode fazer a um post " + (ROTULO[post.status] || post.status).toLowerCase()
                 + (acao === "aprovar" && igual(post.proposedBy, eu) ? " proposto por si" : "")};
  const novo = Object.assign({}, post, {updatedAt:agora});
  if(acao === "pedir-aprovacao" || acao === "aprovar"){
    /* o que impede pedir aprovação impede também aprovar: quem aprova pode
       agora editar, e um texto com «[falta: …]» não sai aprovado */
    const falta = faltaParaAprovar(post);
    if(falta) return {erro:falta};
  }
  if(acao === "pedir-aprovacao"){ novo.status = "para-aprovar"; novo.proposedBy = eu; novo.comment = null; }
  if(acao === "aprovar"){ novo.status = "aprovado"; novo.approvedBy = eu; novo.approvedAt = agora; }
  if(acao === "devolver"){
    if(!String(comentario || "").trim()) return {erro:"diga o que falta, para quem propôs saber o que mudar"};
    novo.status = "devolvido"; novo.comment = String(comentario).trim();
    novo.approvedBy = null; novo.approvedAt = null;
  }
  if(acao === "retirar"){ novo.status = "rascunho"; novo.approvedBy = null; novo.approvedAt = null; }
  /* o que já saiu numa rede saiu: retirar para emendar não o desfaz */
  if(acao === "publicar"){ novo.status = "publicado"; novo.publishedAt = agora; novo.publishedBy = eu; }
  return novo;
}

/* Mudar a data não mexe no que foi aprovado (texto e imagem), e por isso
   não obriga a pedir aprovação outra vez. Um publicado já aconteceu. */
export function podeRemarcar(post){ return !!post && post.status !== "publicado"; }
export function remarcar(post, data, agora){
  if(!podeRemarcar(post)) return {erro:"um post publicado não muda de data"};
  const d = String(data || "").slice(0, 10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return {erro:"falta a data"};
  return Object.assign({}, post, {plannedAt:d, updatedAt:agora});
}
/* Largar no calendário um post noutro dia: a mesma regra de mudar a data,
   sem deixar pôr no passado o que ainda não saiu. «igual» quando se largou
   onde já estava, que não é erro nem escrita. */
export function largarNoDia(post, dia, hoje, agora){
  if(post && String(post.plannedAt || "").slice(0, 10) === dia) return {igual:true};
  if(podeRemarcar(post) && String(dia) < String(hoje)) return {erro:"esse dia já passou"};
  return remarcar(post, dia, agora);
}
/* Só se apaga o que ainda não foi a ninguém: um pedido à espera retira-se
   primeiro, e um publicado é o registo do que aconteceu. */
export function podeApagar(post){
  return !!post && (post.status === "rascunho" || post.status === "devolvido");
}

/* ---------- o calendário ---------------------------------------------------
   Um mês em semanas de segunda a domingo, com os posts em cada dia. Os dias
   dos meses vizinhos que completam as semanas vêm marcados. */
export function mesDe(iso){ return String(iso || "").slice(0, 7); }
export function somarMeses(mes, n){
  const p = String(mes).split("-").map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1 + n, 1, 12));
  return d.toISOString().slice(0, 7);
}
export function calendarioDoMes(posts, mes){
  const porDia = {};
  (posts || []).forEach(p => {
    const d = String(p.plannedAt || "").slice(0, 10);
    if(d) (porDia[d] = porDia[d] || []).push(p);
  });
  const primeiro = mes + "-01";
  const recuo = (new Date(primeiro + "T12:00:00Z").getUTCDay() + 6) % 7;
  let dia = somarDias(primeiro, -recuo);
  const semanas = [];
  do{
    const s = [];
    for(let i = 0; i < 7; i++){
      s.push({iso:dia, dentro:mesDe(dia) === mes, posts:porDia[dia] || []});
      dia = somarDias(dia, 1);
    }
    semanas.push(s);
  }while(mesDe(dia) === mes);
  return semanas;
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
/* ---------- as redes ------------------------------------------------------
   Um post é uma imagem, uma data e um texto por rede. Que redes tem cada
   marca e como se escreve em cada uma decide-o «window.PUB», o mesmo do
   Atelier. O «caption» é o do Instagram; os outros vão em «texts». */
export const REDES = {
  instagram:{nome:"Instagram", abrir:"https://www.instagram.com/"},
  facebook:{nome:"Facebook", abrir:"https://www.facebook.com/"},
  linkedin:{nome:"LinkedIn", abrir:"https://www.linkedin.com/"},
  google:{nome:"Google", abrir:"https://business.google.com/"}
};
const REDES_DA_MARCA = {corp:["instagram", "facebook", "linkedin", "google"], opere:["instagram"]};
/* ---------- as imagens ----------------------------------------------------
   Um post leva várias imagens, por ordem (carrossel): «images» no Payload
   (pedido do Diogo, 2026-12-22). A primeira é a capa e continua também em
   «imageId»/«imageName» e na coluna ImageUrl, como antes: o calendário, o
   Atelier e os posts gravados antes disto leem-na sem saber da lista. */
export function imagensDoPost(p){
  if(p && Array.isArray(p.images) && p.images.some(i => i && i.id)) return p.images.filter(i => i && i.id);
  return p && p.imageId ? [{id:p.imageId, name:p.imageName || null}] : [];
}
export function comImagens(p, lista){
  const l = (lista || []).filter(i => i && i.id).map(i => ({id:i.id, name:i.name || null}));
  return Object.assign({}, p, {images:l, imageId:l.length ? l[0].id : null, imageName:l.length ? l[0].name : null});
}
/* carregar numa imagem da galeria junta-a no fim; carregar outra vez tira-a */
export function alternarImagem(p, img){
  const l = imagensDoPost(p);
  return comImagens(p, l.some(i => i.id === img.id) ? l.filter(i => i.id !== img.id) : l.concat([img]));
}
export function tirarImagem(p, id){ return comImagens(p, imagensDoPost(p).filter(i => i.id !== id)); }
export function moverImagem(p, id, delta){
  const l = imagensDoPost(p).slice();
  const i = l.findIndex(x => x.id === id), j = i + delta;
  if(i < 0 || j < 0 || j >= l.length) return comImagens(p, l);
  const t = l[i]; l[i] = l[j]; l[j] = t;
  return comImagens(p, l);
}

/* Um post de um concurso guarda «Concursos/<pasta>» como referência: as
   imagens ficam numa pasta própria e o nome vem da lista do NAS. */
export const PREFIXO_CONCURSO = "Concursos/";
export function refDoConcurso(c){ return PREFIXO_CONCURSO + c.ref; }
export function concursoDoRef(concursos, ref){
  if(!ref || String(ref).indexOf(PREFIXO_CONCURSO) !== 0) return null;
  const pasta = String(ref).slice(PREFIXO_CONCURSO.length);
  return (concursos || []).filter(c => c && c.ref === pasta)[0] || {ref:pasta, name:pasta.replace(/^\d+\.\s*/, "")};
}
export function redesDe(marca){ return REDES_DA_MARCA[marca === "opere" ? "opere" : "corp"]; }
export function textoDaRede(post, rede){
  return rede === "instagram" ? String(post.caption || "") : String((post.texts || {})[rede] || "");
}
export function comTextos(post, textos){
  const novo = Object.assign({}, post, {texts:Object.assign({}, post.texts)});
  Object.keys(textos || {}).forEach(r => {
    if(r === "instagram") novo.caption = textos[r]; else novo.texts[r] = textos[r];
  });
  return novo;
}
/* Só o concelho, nunca a rua: a morada de uma casa de um cliente não se põe
   num post. A projeção escreve «rua, freguesia, concelho»; com uma parte só
   não se sabe qual é, e pergunta-se.

   Na CO.RP cada rede tem a sua regra (Diogo, 2026-12-22):
     · Instagram — a frase comum, os créditos e as hashtags;
     · Facebook — mais artístico: uma linha sobre a imagem, que só quem a
       escolheu sabe escrever, e a frase em linhas curtas;
     · LinkedIn — o estado do projeto. A fase que a app conhece é calculada
       das pastas e pode estar atrás (o Beato aparecia em execução já pronto
       para obra): vai como sugestão entre parêntesis retos, para confirmar,
       nunca como facto;
     · Google — só factos, sem hashtags nem publicidade.
   O nome não se repete por cima quando a frase já o traz, e as hashtags
   escritas na frase não se duplicam. */
const FASE_EM_INGLES = {
  "estudo-previo":"concept design", "pip":"feasibility request (PIP)", "licenciamento":"licensing",
  "execucao":"construction documents", "assistencia-tecnica":"under construction",
  "entregue-concluido":"completed"
};
const MAOS = [[/@opere\.visual/gi, "OPERE"], [/@corp\.arquitetos/gi, "CO.RP ARQUITETOS"]];
function semHashtags(t){ return String(t || "").replace(/(^|\s)#[^\s#]+/g, "$1").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(); }
function hashtagsDe(t){ return (String(t || "").match(/#[^\s#.,;!?]+/g) || []); }
function semArrobas(t){ return MAOS.reduce((s, [re, nome]) => s.replace(re, nome), String(t || "")); }
function unicas(l){ return l.filter((v, i, a) => a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i); }
function juntar(blocos){ return blocos.filter(b => String(b || "").trim()).join("\n\n"); }
function curto(t, max){
  t = String(t || "").replace(/\s+/g, " ").trim();
  if(t.length <= max) return t;
  const frases = t.match(/[^.!?]+[.!?]+/g) || [];
  let out = "";
  for(const f of frases){ if((out + f).trim().length > max) break; out += f; }
  return (out.trim() || t.slice(0, max).replace(/\s+\S*$/, "") + "…");
}
export function textosSugeridos(PUB, {projeto, assunto, marca, tipo, frase}){
  const p = projeto || {};
  const falta = o => "[falta: " + o + "]";
  const partes = String(p.location || "").split(",").map(x => x.trim()).filter(Boolean);
  const meta = {projeto:nomeLimpo(p.name || p.folderRef || assunto) || falta("nome do projeto"), tipo:tipo || ""};
  if(projeto && marca !== "opere")
    meta.local = partes.length >= 2 ? partes[partes.length - 1] : falta("concelho");
  if(marca === "opere") return PUB.gerarVersoes(frase || "", "opere", meta);

  const casa = ((PUB.PERFIS_EDITORIAIS || {}).corp || {}).hashtags
    || ["#architecture", "#portuguesearchitecture", "#corparquitetos", "#architecturedesign", "#design"];
  const corpo = semHashtags(frase);
  const doNome = String(meta.projeto).toLowerCase();
  /* sem frase, uma linha com o nome e o sítio; com frase, a frase manda */
  const base = corpo || (meta.projeto + (meta.local ? ", " + meta.local : "") + ".");
  const comNome = corpo && corpo.toLowerCase().indexOf(doNome) < 0 && !/^\[falta/.test(meta.projeto)
    ? meta.projeto + (meta.local && !/^\[falta/.test(meta.local) ? ", " + meta.local : "") : "";
  const tagsFrase = hashtagsDe(frase);
  const texto = semArrobas(base);
  const faseApp = FASE_EM_INGLES[p.phase] || p.phaseLabel || "";
  return {
    instagram:juntar([comNome, base, unicas(tagsFrase.length ? tagsFrase : casa).slice(0, 8).join(" ")]),
    facebook:juntar([falta("uma linha sobre a imagem") + "\n" + (comNome ? comNome + "\n" : "")
                       + texto.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean).slice(0, 3).join("\n"),
                     "#corparquitetos #architecture"]),
    linkedin:juntar([projeto ? falta("estado do projeto" + (faseApp ? " (a app diz: " + faseApp + ")" : "")) : "",
                     (comNome ? comNome + ". " : "") + texto,
                     unicas(["#architecture", "#portuguesearchitecture", "#corparquitetos"]).join(" ")]),
    google:curto(semArrobas(semHashtags((comNome ? comNome + ". " : "") + base)).replace(/\s*\n+\s*/g, " "), 300)
  };
}
/* Marca uma rede como publicada. O post só passa a publicado quando saiu em
   todas: até lá continua em «por publicar», a dizer o que falta. */
export function publicarNaRede(post, rede, eu, agora){
  const redes = redesDe(post && post.brand);
  if(!post || post.status !== "aprovado") return {erro:"só se publica o que está aprovado"};
  if(redes.indexOf(rede) < 0) return {erro:"esta marca não publica no " + rede};
  if(!imagensDoPost(post).length) return {erro:"falta a imagem: retire o post, junte-a e volte a pedir aprovação"};
  const saiu = Object.assign({}, post.published, {[rede]:{at:agora, by:eu}});
  const novo = Object.assign({}, post, {published:saiu, updatedAt:agora});
  return redes.every(r => saiu[r]) ? aplicar(novo, "publicar", eu, agora) : novo;
}

/* Quando cada marca publica: CO.RP à quinta e OPERE ao domingo, às 18h.
   Dito pelo Diogo a 2026-12-21; é o que está no calendário do atelier
   («Post - CORP», «Post - OPERE»). 0 é domingo. */
export const HORARIO = {corp:{dia:4, nome:"quintas", hora:"18h"},
                        opere:{dia:0, nome:"domingos", hora:"18h"}};
export function horarioDe(marca){ return HORARIO[marca === "opere" ? "opere" : "corp"]; }
export function eDiaDePost(marca, iso){
  return new Date(String(iso).slice(0, 10) + "T12:00:00Z").getUTCDay() === horarioDe(marca).dia;
}
/* Os próximos dias de publicação sem post, a contar de amanhã: um post
   para hoje já não tem tempo de ser preparado e aprovado. */
export function diasLivres(marca, posts, hoje, quantos){
  const ocupados = new Set((posts || []).map(p => String(p.plannedAt || "").slice(0, 10)));
  const fora = [];
  for(let d = somarDias(hoje, 1); fora.length < (quantos || 1); d = somarDias(d, 1))
    if(eDiaDePost(marca, d) && !ocupados.has(d)) fora.push(d);
  return fora;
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

/* «Descarregar todas»: as imagens do post num zip, numeradas pela ordem do
   carrossel (Diogo, 2026-12-22). JPEG e PNG já vêm comprimidos, por isso o
   zip só as guarda, sem comprimir outra vez: é mais simples e não fica
   maior. */
export function nomesParaZip(imagens){
  const usados = {};
  return imagens.map((i, n) => {
    const base = String(i.name || "imagem.jpg").replace(/[\\/:*?"<>|]+/g, "-");
    let nome = String(n + 1).padStart(2, "0") + " " + base;
    while(usados[nome]) nome = nome.replace(/(\.[^.]+)?$/, "-" + (usados[nome]++) + "$1");
    usados[nome] = 1;
    return nome;
  });
}
export function nomeDoZip(post, nomeDoProjeto){
  const t = String(nomeDoProjeto || post.projectName || "post").replace(/^\d+\.\s*/, "")
    .replace(/[\\/:*?"<>|]+/g, "-").trim();
  return (t || "post") + " " + String(post.plannedAt || "").slice(0, 10) + ".zip";
}
let TABELA = null;
function crc32(b){
  if(!TABELA){
    TABELA = new Uint32Array(256);
    for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABELA[n] = c >>> 0; }
  }
  let c = 0xFFFFFFFF;
  for(let i = 0; i < b.length; i++) c = TABELA[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
export function zipGuardado(ficheiros){
  const enc = new TextEncoder();
  const partes = ficheiros.map(f => ({nome:enc.encode(f.nome), dados:f.dados, crc:crc32(f.dados)}));
  const total = partes.reduce((s, p) => s + 30 + 46 + 2 * p.nome.length + p.dados.length, 22);
  const out = new Uint8Array(total), v = new DataView(out.buffer);
  let pos = 0;
  const inicio = [];
  /* bit 11: nomes em UTF-8, para os acentos chegarem certos */
  partes.forEach(p => {
    inicio.push(pos);
    v.setUint32(pos, 0x04034b50, true); v.setUint16(pos + 4, 20, true); v.setUint16(pos + 6, 0x0800, true);
    v.setUint16(pos + 8, 0, true); v.setUint32(pos + 10, 0, true);
    v.setUint32(pos + 14, p.crc, true); v.setUint32(pos + 18, p.dados.length, true); v.setUint32(pos + 22, p.dados.length, true);
    v.setUint16(pos + 26, p.nome.length, true); v.setUint16(pos + 28, 0, true);
    out.set(p.nome, pos + 30); pos += 30 + p.nome.length;
    out.set(p.dados, pos); pos += p.dados.length;
  });
  const centro = pos;
  partes.forEach((p, i) => {
    v.setUint32(pos, 0x02014b50, true); v.setUint16(pos + 4, 20, true); v.setUint16(pos + 6, 20, true);
    v.setUint16(pos + 8, 0x0800, true); v.setUint16(pos + 10, 0, true); v.setUint32(pos + 12, 0, true);
    v.setUint32(pos + 16, p.crc, true); v.setUint32(pos + 20, p.dados.length, true); v.setUint32(pos + 24, p.dados.length, true);
    v.setUint16(pos + 28, p.nome.length, true);
    v.setUint32(pos + 42, inicio[i], true);
    out.set(p.nome, pos + 46); pos += 46 + p.nome.length;
  });
  v.setUint32(pos, 0x06054b50, true); v.setUint16(pos + 8, partes.length, true); v.setUint16(pos + 10, partes.length, true);
  v.setUint32(pos + 12, pos - centro, true); v.setUint32(pos + 16, centro, true);
  return out;
}

/* O que já saiu, por projeto (Diogo, 2026-12-22): para equilibrar os
   projetos e não repetir imagens. Conta um post publicado e também o que já
   saiu só nalgumas redes. A data é a da primeira rede em que saiu; sem
   registo por rede, a da publicação, ou a marcada. */
function saidas(p){
  const pub = p.published || {};
  const redes = Object.keys(pub).filter(r => pub[r]);
  if(!redes.length && p.status !== "publicado") return null;
  const datas = redes.map(r => String((pub[r] && pub[r].at) || pub[r] || "")).filter(d => /^\d{4}-/.test(d)).sort();
  return {redes:redes.length ? redesDe(p.brand).filter(r => redes.indexOf(r) >= 0) : redesDe(p.brand),
          data:String(datas[0] || p.publishedAt || p.plannedAt || "").slice(0, 10)};
}
export function historicoPorProjeto(posts){
  const grupos = {};
  (posts || []).forEach(p => {
    const s = saidas(p);
    if(!s) return;
    const chave = p.projectRef || ("assunto:" + (p.projectName || "sem assunto"));
    const g = grupos[chave] || (grupos[chave] = {ref:p.projectRef || "", nome:p.projectName || p.projectRef || "Sem assunto", posts:[]});
    g.posts.push({id:p.id, data:s.data, redes:s.redes, imagens:imagensDoPost(p).length});
  });
  return Object.values(grupos).map(g => {
    g.posts.sort((a, b) => b.data.localeCompare(a.data));
    g.ultimo = g.posts[0].data;
    return g;
  }).sort((a, b) => b.ultimo.localeCompare(a.ultimo) || a.nome.localeCompare(b.nome));
}
/* As imagens que já saíram noutro post, com a data mais recente: a galeria
   marca-as, para não se repetir sem dar por isso. */
export function imagensJaSaidas(posts, excetoId){
  const out = {};
  (posts || []).forEach(p => {
    if(p.id === excetoId) return;
    const s = saidas(p);
    if(!s) return;
    imagensDoPost(p).forEach(i => { if(!out[i.id] || out[i.id] < s.data) out[i.id] = s.data; });
  });
  return out;
}
