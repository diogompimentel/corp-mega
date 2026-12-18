/* POSTS — sugerir, pedir aprovação, aprovar, publicar.

   Vista pura: recebe o modelo, devolve HTML. Serve o telemóvel e o
   computador — é a mesma página, e num ecrã largo os cartões ficam lado a
   lado. */
import {esc} from "../formato.js";
import {ROTULO, acoesPossiveis, porSeccao} from "../posts.js";

function dataPt(s){
  if(!s) return "sem data";
  const p = String(s).slice(0, 10).split("-");
  return p.length === 3 ? p[2] + "-" + p[1] + "-" + p[0] : String(s);
}
function nomeLimpo(n){
  return String(n || "").replace(/^\s*\d+[.\-_ ]*/, "").replace(/\s*_+\s*/g, " · ").trim();
}
function pessoa(upn){ return upn ? String(upn).split("@")[0] : "—"; }
function imagem(url, alt){
  return url ? '<img class="post-img" src="' + esc(url) + '" alt="' + esc(alt || "") + '" loading="lazy">'
             : '<div class="post-img post-img-vazia">sem imagem</div>';
}

const BOTAO = {
  "editar":["Editar", ""], "pedir-aprovacao":["Pedir aprovação", " acao-forte"],
  "aprovar":["Aprovar", " acao-forte"], "devolver":["Devolver", ""],
  "retirar":["Retirar", ""], "publicar":["Marcar publicado", " acao-forte"]
};

function cartao(p, m){
  const acoes = acoesPossiveis(p, m.eu);
  return '<li class="post">'
    + imagem((m.miniaturas || {})[p.imageId], p.imageName)
    + '<div class="post-corpo">'
    + '<span class="etiq etiq-' + esc(p.status) + '">' + esc(ROTULO[p.status] || p.status) + '</span>'
    + '<b>' + esc(nomeLimpo(p.projectName || p.projectRef) || "Sem projeto") + '</b>'
    + '<p class="sub">' + esc(dataPt(p.plannedAt))
    + (p.proposedBy ? ' · proposto por ' + esc(pessoa(p.proposedBy)) : '')
    + (p.approvedBy ? ' · aprovado por ' + esc(pessoa(p.approvedBy)) : '')
    + (p.publishedAt ? ' · publicado a ' + esc(dataPt(p.publishedAt)) : '') + '</p>'
    + (p.comment ? '<p class="post-comentario">«' + esc(p.comment) + '»</p>' : '')
    + '<pre class="post-texto">' + esc(p.caption || "") + '</pre>'
    + (p.status === "aprovado"
        ? '<div class="acoes"><button type="button" class="acao" data-acao="copiar-texto-post" data-item="' + esc(p.id) + '">Copiar texto</button>'
          + (p.imageId ? '<button type="button" class="acao" data-acao="descarregar-imagem-post" data-item="' + esc(p.id) + '">Descarregar imagem</button>' : '')
          + '</div>' : '')
    + (acoes.length ? '<div class="acoes">' + acoes.map(a =>
        '<button type="button" class="acao' + BOTAO[a][1] + '" data-acao="post-' + a + '" data-item="'
        + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>' + esc(BOTAO[a][0]) + '</button>').join("") + '</div>' : '')
    + '</div></li>';
}

function seccao(titulo, lista, m, vazio){
  return '<h2 class="hoje-grupo">' + esc(titulo) + (lista.length ? ' · ' + lista.length : '') + '</h2>'
    + (lista.length ? '<ul class="posts">' + lista.map(p => cartao(p, m)).join("") + '</ul>'
                    : '<p class="sub">' + esc(vazio) + '</p>');
}

function editor(m){
  const e = m.editando;
  const imgs = e.imagensDoProjeto || [];
  return '<div class="cartao post-editor">'
    + '<h2>' + (e.novo ? "Post novo" : "Editar post") + '</h2>'
    + '<label for="post-projeto">Projeto</label>'
    + '<select id="post-projeto" data-campo="post-projeto">'
    + '<option value="">— escolher —</option>'
    + (m.projetos || []).map(p => '<option value="' + esc(p.folderRef) + '"'
        + (p.folderRef === e.projectRef ? ' selected' : '') + '>'
        + esc(nomeLimpo(p.name || p.folderRef)) + '</option>').join("")
    + '</select>'
    + '<label for="post-data">Data</label>'
    + '<input type="date" id="post-data" value="' + esc(String(e.plannedAt || "").slice(0, 10)) + '">'
    + '<label>Imagem</label>'
    + (imgs.length
        ? '<div class="post-galeria">' + imgs.map(i =>
            '<button type="button" class="post-escolha' + (i.id === e.imageId ? ' escolhida' : '') + '"'
            + ' data-acao="post-escolher-imagem" data-item="' + esc(i.id) + '" aria-pressed="'
            + (i.id === e.imageId ? 'true' : 'false') + '" aria-label="' + esc(i.name) + '">'
            + imagem(i.thumb, i.name) + '</button>').join("") + '</div>'
        : '<p class="sub">' + (e.projectRef ? 'Sem imagens deste projeto no Data Hub. Envie uma do computador ou do telemóvel.' : 'Escolha o projeto para ver as imagens dele.') + '</p>')
    + '<label for="post-ficheiro">Ou enviar outra imagem</label>'
    + '<input type="file" id="post-ficheiro" accept="image/*" data-campo="post-ficheiro">'
    + '<label for="post-texto">Texto</label>'
    + '<textarea id="post-texto" rows="7">' + esc(e.caption || "") + '</textarea>'
    + (/\[falta:/.test(e.caption || "") ? '<p class="sub">O que está entre parêntesis retos falta no projeto: confirme e escreva antes de pedir aprovação.</p>' : '')
    + '<div class="acoes">'
    + '<button type="button" class="acao" data-acao="post-guardar"' + (m.aGravar ? ' disabled' : '') + '>Guardar rascunho</button>'
    + '<button type="button" class="acao acao-forte" data-acao="post-guardar-e-pedir"' + (m.aGravar ? ' disabled' : '') + '>Pedir aprovação</button>'
    + '<button type="button" class="acao" data-acao="post-fechar">Cancelar</button>'
    + '</div></div>';
}

function sugestao(s, n, m){
  const capa = s.imagens[0];
  return '<li class="post">'
    + imagem(capa && ((m.miniaturas || {})[capa.id] || capa.thumb), capa && capa.name)
    + '<div class="post-corpo">'
    + '<b>' + esc(nomeLimpo(s.projeto.name || s.projeto.folderRef)) + '</b>'
    + '<p class="sub">' + esc(dataPt(s.plannedAt)) + ' · ' + esc(s.porque) + '</p>'
    + '<div class="acoes"><button type="button" class="acao acao-forte" data-acao="post-da-sugestao" data-item="' + n + '">Preparar este post</button></div>'
    + '</div></li>';
}

export function render(m){
  m = m || {};
  let h = '<h2 class="hoje-grupo">Posts</h2>';
  if(m.mensagem)
    h += '<div class="' + (m.mensagem.ok ? "cartao" : "erro") + '">' + esc(m.mensagem.texto) + '</div>';
  if(m.aLer) return h + '<p class="sub">a ler os posts…</p>';
  if(!m.posts)
    return h + '<div class="acoes"><button type="button" class="acao acao-forte" data-acao="ler-posts">Ver os posts</button></div>';
  if(m.editando) return h + editor(m);

  const s = porSeccao(m.posts, m.eu);
  h += '<div class="acoes"><button type="button" class="acao acao-forte" data-acao="post-novo">Post novo</button>'
    + '<button type="button" class="acao" data-acao="ler-posts">Atualizar</button></div>';
  h += seccao("Para aprovar por si", s.aprovar, m, "Nada à espera da sua aprovação.");
  h += seccao("Aprovados — por publicar", s.publicar, m, "Nenhum aprovado por publicar.");
  h += seccao("Em preparação", s.meus, m, "Nenhum post em preparação.");
  const sug = m.sugestoes || [];
  h += '<h2 class="hoje-grupo">Sugestões</h2>'
    + (sug.length ? '<ul class="posts">' + sug.map((x, n) => sugestao(x, n, m)).join("") + '</ul>'
       : '<p class="sub">Sem sugestões: nenhum projeto com imagens no Data Hub e sem post recente.</p>');
  if(s.feitos.length) h += seccao("Publicados", s.feitos, m, "");
  return h;
}
