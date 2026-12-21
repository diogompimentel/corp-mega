/* PUBLICAÇÕES — o calendário, e o caminho de cada post até sair.

   O calendário vive aqui e só aqui (pedido do atelier a 2026-12-21: «quero
   gerir dentro da app»). Já não se lê nem se escreve o Organização.xlsx.

   Vista pura: recebe o modelo, devolve HTML. Serve o telemóvel e o
   computador — é a mesma página, e num ecrã largo os cartões ficam lado a
   lado. */
import {esc} from "../formato.js";
import {ROTULO, acoesPossiveis, porSeccao, podeRemarcar, podeApagar,
        calendarioDoMes, mesDe, eDiaDePost, horarioDe,
        REDES, redesDe, textoDaRede} from "../posts.js";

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

function nomeDoPost(p){ return nomeLimpo(p.projectName || p.projectRef) || "Sem assunto"; }
function mesPt(mes){
  const t = new Date(mes + "-01T12:00:00Z").toLocaleDateString("pt-PT", {month:"long", year:"numeric", timeZone:"UTC"});
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const DIAS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

function mini(url){
  return url ? '<img class="cal-mini" src="' + esc(url) + '" alt="" draggable="false">' : '';
}
function fantasma(x, m){
  const nome = nomeLimpo(x.s.projeto.name || x.s.projeto.folderRef), capa = x.s.imagens[0];
  return '<button type="button" class="cal-post cal-sugestao" data-acao="post-da-sugestao" data-item="' + x.n + '"'
    + ' data-arrasta="sugestao" data-nome="' + esc(nome) + '" title="' + esc("Sugestão: " + nome) + '"'
    + ' aria-label="' + esc("Sugestão: " + nome + ". Preparar este post") + '">'
    + mini(capa && ((m.miniaturas || {})[capa.id] || capa.thumb)) + '<span>Sugestão: ' + esc(nome) + '</span></button>';
}

function calendario(m){
  const mes = m.mes || mesDe(m.hoje || new Date().toISOString());
  let h = '<div class="cal-barra">'
    + '<button type="button" class="acao" data-acao="cal-mes" data-item="-1" aria-label="Mês anterior">‹</button>'
    + '<h2>' + esc(mesPt(mes)) + '</h2>'
    + (m.hoje && mes !== mesDe(m.hoje) ? '<button type="button" class="acao cal-ir-hoje" data-acao="cal-hoje">Hoje</button>' : '')
    + '<button type="button" class="acao" data-acao="cal-mes" data-item="1" aria-label="Mês seguinte">›</button>'
    + '</div>'
    + '<p class="sub cal-nota">Às ' + esc(horarioDe(m.marca).nome) + ', ' + esc(horarioDe(m.marca).hora)
    + '. Arraste um post para mudar a data; carregue num dia vazio para criar.</p>'
    + '<table class="cal"><thead><tr>'
    + DIAS.map(d => '<th scope="col">' + d + '</th>').join("") + '</tr></thead><tbody>';
  /* a sugestão aparece já no dia livre para onde foi pensada */
  const sugeridas = {};
  (m.sugestoes || []).forEach((s, n) => { if(s.plannedAt) sugeridas[s.plannedAt] = {s, n}; });
  calendarioDoMes(m.posts, mes).forEach(s => {
    h += '<tr>' + s.map(d =>
      '<td class="' + (d.dentro ? "" : "cal-fora") + (d.iso === m.hoje ? " cal-hoje" : "")
      + (eDiaDePost(m.marca, d.iso) ? " cal-certo" : "")
      + (m.hoje && d.iso < m.hoje ? " cal-passado" : "") + '" data-dia="' + d.iso + '">'
      + '<button type="button" class="cal-dia" data-acao="post-no-dia" data-item="' + d.iso + '"'
      + ' aria-label="Post novo a ' + esc(dataPt(d.iso)) + '">' + Number(d.iso.slice(8))
      + (eDiaDePost(m.marca, d.iso) ? '<span class="cal-hora"> ' + esc(horarioDe(m.marca).hora) + '</span>' : '') + '</button>'
      + d.posts.map(p => {
          const atrasado = m.hoje && d.iso < m.hoje && p.status !== "publicado";
          const estado = (ROTULO[p.status] || p.status) + (atrasado ? ", a data passou" : "");
          return '<button type="button" class="cal-post etiq-' + esc(p.status)
            + (p.id === m.aberto ? ' cal-aberto' : '') + '" data-acao="post-abrir" data-item="' + esc(p.id) + '"'
            + ' title="' + esc(nomeDoPost(p) + " · " + estado) + '"'
            + ' aria-label="' + esc(nomeDoPost(p) + ", " + estado) + '"'
            + (podeRemarcar(p) ? ' data-arrasta="post" data-nome="' + esc(nomeDoPost(p)) + '"' : '') + '>'
            + mini((m.miniaturas || {})[p.imageId])
            + '<span>' + esc(nomeDoPost(p)) + '</span></button>';
        }).join("")
      + (sugeridas[d.iso] && !d.posts.length ? fantasma(sugeridas[d.iso], m) : '')
      + '</td>').join("") + '</tr>';
  });
  return h + '</tbody></table>';
}

/* O texto de cada rede, dobrado menos o primeiro. Num post aprovado, cada
   rede leva os três passos: copiar, abrir, dizer que saiu. */
function redes(p, m){
  const lista = redesDe(p.brand || m.marca);
  const saiu = p.published || {};
  return lista.map((r, n) => {
    const feito = !!saiu[r] || p.status === "publicado";
    const bot = (a, t, forte) => '<button type="button" class="acao' + (forte ? ' acao-forte' : '') + '" data-acao="' + a
      + '" data-item="' + esc(p.id) + '" data-rede="' + r + '"' + (m.aGravar ? ' disabled' : '') + '>' + esc(t) + '</button>';
    const texto = textoDaRede(p, r);
    return '<details class="mais"' + (n === 0 && lista.length === 1 || (p.status === "aprovado" && !feito && r === lista.filter(x => !saiu[x])[0]) ? ' open' : '') + '>'
      + '<summary>' + esc(REDES[r].nome) + (feito ? ' · publicado' : (texto.trim() ? '' : ' · sem texto')) + '</summary>'
      + '<pre class="post-texto">' + esc(texto) + '</pre>'
      + (p.status === "aprovado" && !feito
          ? '<div class="acoes">' + bot("copiar-texto-post", "Copiar texto")
            + '<a class="acao" href="' + REDES[r].abrir + '" target="_blank" rel="noopener">Abrir ' + esc(REDES[r].nome) + '</a>'
            + bot("publicar-rede", "Já publiquei", true) + '</div>' : '')
      + '</details>';
  }).join("");
}

function cartao(p, m){
  const acoes = acoesPossiveis(p, m.eu);
  return '<li class="post">'
    + imagem((m.grandes || {})[p.imageId] || (m.miniaturas || {})[p.imageId], p.imageName)
    + '<div class="post-corpo">'
    + '<span class="etiq etiq-' + esc(p.status) + '">' + esc(ROTULO[p.status] || p.status) + '</span>'
    + '<b>' + esc(nomeDoPost(p)) + '</b>'
    + '<p class="sub">' + esc(dataPt(p.plannedAt)) + (p.plannedAt ? ', ' + esc(horarioDe(p.brand || m.marca).hora) : '')
    + (m.hoje && p.plannedAt && String(p.plannedAt).slice(0, 10) < m.hoje && p.status !== "publicado" ? ' (a data passou)' : '')
    + (p.kind ? ' · ' + esc(p.kind) : '')
    + (p.proposedBy ? ' · proposto por ' + esc(pessoa(p.proposedBy)) : '')
    + (p.approvedBy ? ' · aprovado por ' + esc(pessoa(p.approvedBy)) : '')
    + (p.publishedAt ? ' · publicado a ' + esc(dataPt(p.publishedAt)) : '') + '</p>'
    + (p.comment ? '<p class="post-comentario">«' + esc(p.comment) + '»</p>' : '')
    + redes(p, m)
    + (p.status === "aprovado" && p.imageId
        ? '<div class="acoes"><button type="button" class="acao" data-acao="descarregar-imagem-post" data-item="' + esc(p.id) + '">Descarregar imagem</button></div>' : '')
    + (acoes.length ? '<div class="acoes">' + acoes.filter(a => a !== "publicar").map(a =>
        '<button type="button" class="acao' + BOTAO[a][1] + '" data-acao="post-' + a + '" data-item="'
        + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>' + esc(BOTAO[a][0]) + '</button>').join("") + '</div>' : '')
    + (podeRemarcar(p) ? '<div class="acoes">'
        + '<button type="button" class="acao" data-acao="post-remarcar" data-item="' + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>Mudar data</button>'
        + (podeApagar(p) ? '<button type="button" class="acao" data-acao="post-apagar" data-item="' + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>Apagar</button>' : '')
        + '</div>' : '')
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
    + '<option value="">Sem projeto (escrever o assunto)</option>'
    + (m.projetos || []).map(p => '<option value="' + esc(p.folderRef) + '"'
        + (p.folderRef === e.projectRef ? ' selected' : '') + '>'
        + esc(nomeLimpo(p.name || p.folderRef)) + '</option>').join("")
    + '</select>'
    + (e.projectRef ? '' : '<label for="post-assunto">Assunto</label>'
        + '<input type="text" id="post-assunto" value="' + esc(e.projectName || "") + '" placeholder="ex.: Natal">')
    + '<label for="post-tipo">Tipo</label>'
    + '<input type="text" id="post-tipo" list="post-tipos" value="' + esc(e.kind || "") + '">'
    + '<datalist id="post-tipos"><option value="Imagem"><option value="Imagem/Desenho"><option value="Desenho"><option value="Foto obra"></datalist>'
    + '<label for="post-data">Data</label>'
    + '<input type="date" id="post-data" value="' + esc(String(e.plannedAt || "").slice(0, 10)) + '">'
    + '<label>Imagem</label>'
    + (imgs.length
        ? '<div class="post-galeria">' + imgs.map(i =>
            '<button type="button" class="post-escolha' + (i.id === e.imageId ? ' escolhida' : '') + '"'
            + ' data-acao="post-escolher-imagem" data-item="' + esc(i.id) + '" aria-pressed="'
            + (i.id === e.imageId ? 'true' : 'false') + '" aria-label="' + esc(i.name) + '">'
            + imagem(i.thumb, i.name) + '</button>').join("") + '</div>'
        : '<p class="sub">' + (e.projectRef ? 'Sem imagens deste projeto. Envie uma do computador ou do telemóvel.' : 'Escolha o projeto para ver as imagens dele, ou envie uma.') + '</p>')
    + '<label for="post-ficheiro">Ou enviar outra imagem</label>'
    + '<input type="file" id="post-ficheiro" accept="image/*" data-campo="post-ficheiro">'
    + '<label for="post-frase">Uma frase em inglês (entra em todas as redes)</label>'
    + '<textarea id="post-frase" rows="2">' + esc(e.phrase || "") + '</textarea>'
    + '<div class="acoes"><button type="button" class="acao" data-acao="post-gerar">Escrever os textos</button></div>'
    + redesDe(e.brand || m.marca).map(r =>
        '<label for="post-texto-' + r + '">' + esc(REDES[r].nome) + '</label>'
        + '<textarea id="post-texto-' + r + '" rows="' + (r === "google" ? 4 : 7) + '">' + esc(textoDaRede(e, r)) + '</textarea>').join("")
    + (redesDe(e.brand || m.marca).some(r => /\[falta:/.test(textoDaRede(e, r))) ? '<p class="sub">O que está entre parêntesis retos falta no projeto: confirme e escreva antes de pedir aprovação.</p>' : '')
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
  let h = '<h1>Publicações</h1>';
  if(m.mensagem)
    h += '<div class="' + (m.mensagem.ok ? "cartao" : "erro") + (m.mensagem.fixa ? " cal-aviso" : "") + '" role="status">'
      + '<span>' + esc(m.mensagem.texto) + '</span>'
      + (m.mensagem.anular ? '<button type="button" class="acao" data-acao="post-anular"' + (m.aGravar ? ' disabled' : '') + '>Anular</button>' : '')
      + '</div>';
  if((m.aLer || m.aLigar) && !m.posts) return h + '<p class="sub">a ler o calendário…</p>';
  if(!m.posts)
    return h + (m.semSessao
      ? '<p class="sub">Inicie sessão com a conta do atelier para ver o calendário.</p>'
        + '<div class="acoes"><button type="button" class="acao acao-forte" data-acao="login">Iniciar sessão</button></div>'
      : '<div class="acoes"><button type="button" class="acao acao-forte" data-acao="ler-posts">Ver o calendário</button></div>');
  if(m.editando) return h + editor(m);

  const s = porSeccao(m.posts, m.eu);
  h += '<div class="acoes"><button type="button" class="acao acao-forte" data-acao="post-novo">Post novo</button>'
    + '<button type="button" class="acao" data-acao="ler-posts"' + (m.aLer ? ' disabled' : '') + '>' + (m.aLer ? 'A ler…' : 'Atualizar') + '</button></div>';
  const aberto = m.posts.filter(p => p.id === m.aberto)[0];
  h += '<div class="cal-zona' + (aberto ? ' com-post' : '') + '"><div>' + calendario(m) + '</div>'
    + (aberto ? '<div class="cal-lado"><button type="button" class="acao cal-fechar" data-acao="post-abrir" data-item="'
        + esc(aberto.id) + '">Fechar</button><ul class="posts cal-detalhe">' + cartao(aberto, m) + '</ul></div>' : '') + '</div>';
  h += seccao("Para aprovar por si", s.aprovar, m, "Nada à espera da sua aprovação.");
  h += seccao("Aprovados — por publicar", s.publicar, m, "Nenhum aprovado por publicar.");
  h += seccao("Em preparação", s.meus, m, "Nenhum post em preparação.");
  const sug = m.sugestoes || [];
  h += '<h2 class="hoje-grupo">Sugestões</h2>'
    + (sug.length ? '<ul class="posts">' + sug.map((x, n) => sugestao(x, n, m)).join("") + '</ul>'
       : '<p class="sub">Sem sugestões: nenhum projeto com imagens e sem post recente.</p>');
  if(s.feitos.length) h += seccao("Publicados", s.feitos, m, "");
  return h;
}
