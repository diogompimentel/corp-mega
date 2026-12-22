/* PUBLICAÇÕES — o calendário, e o caminho de cada post até sair.

   O calendário vive aqui e só aqui (pedido do atelier a 2026-12-21: «quero
   gerir dentro da app»). Já não se lê nem se escreve o Organização.xlsx.

   Vista pura: recebe o modelo, devolve HTML. Serve o telemóvel e o
   computador — é a mesma página, e num ecrã largo os cartões ficam lado a
   lado. */
import {esc} from "../formato.js";
import {ROTULO, acoesPossiveis, aEditarParaAprovar, porSeccao, podeRemarcar, podeApagar,
        calendarioDoMes, mesDe, eDiaDePost, horarioDe,
        REDES, redesDe, textoDaRede, refDoConcurso, imagensDoPost,
        historicoPorProjeto, imagensJaSaidas} from "../posts.js";

function dataPt(s){
  if(!s) return "sem data";
  const p = String(s).slice(0, 10).split("-");
  return p.length === 3 ? p[2] + "-" + p[1] + "-" + p[0] : String(s);
}
function nomeLimpo(n){
  return String(n || "").replace(/^\s*\d+[.\-_ ]*/, "").replace(/\s*_+\s*/g, " · ").trim();
}
/* O nome vem da List «Users»; sem ele, a parte da conta antes do «@». */
let PESSOAS = {};
function pessoa(upn){
  if(!upn) return "—";
  return PESSOAS[String(upn).toLowerCase()] || String(upn).split("@")[0];
}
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
      + '</td>').join("") + '</tr>';
  });
  return h + '</tbody></table>';
}

/* O texto de cada rede, dobrado menos o primeiro. Num post aprovado, cada
   rede leva os três passos: copiar, abrir, dizer que saiu. */
function redes(p, m, detalhe){
  const lista = redesDe(p.brand || m.marca);
  const saiu = p.published || {};
  return lista.map((r, n) => {
    const feito = !!saiu[r] || p.status === "publicado";
    const bot = (a, t, forte) => '<button type="button" class="acao' + (forte ? ' acao-forte' : '') + '" data-acao="' + a
      + '" data-item="' + esc(p.id) + '" data-rede="' + r + '"' + (m.aGravar ? ' disabled' : '') + '>' + esc(t) + '</button>';
    const texto = textoDaRede(p, r);
    /* no painel ao lado o texto da primeira rede vem já à vista: abrir o
       post é para o ler (pedido do Diogo, 2026-12-22) */
    return '<details class="mais"' + (n === 0 && (detalhe || lista.length === 1) || (p.status === "aprovado" && !feito && r === lista.filter(x => !saiu[x])[0]) ? ' open' : '') + '>'
      + '<summary>' + esc(REDES[r].nome) + (feito ? ' · publicado' : (texto.trim() ? '' : ' · sem texto')) + '</summary>'
      + '<pre class="post-texto">' + esc(texto) + '</pre>'
      /* «Copiar texto» em qualquer estado, para levar o texto para onde for
         preciso (Diogo, 2026-12-22); abrir a rede e marcar só depois de
         aprovado */
      + (p.status === "aprovado" && !feito
          ? '<div class="acoes">' + bot("copiar-texto-post", "Copiar texto")
            + '<a class="acao" href="' + REDES[r].abrir + '" target="_blank" rel="noopener">Abrir ' + esc(REDES[r].nome) + '</a>'
            + bot("publicar-rede", "Já publiquei", true) + '</div>'
          : texto.trim() ? '<div class="acoes">' + bot("copiar-texto-post", "Copiar texto") + '</div>' : '')
      + '</details>';
  }).join("");
}

/* Quem aprova tem de ver a imagem a sério, não uma miniatura de 56 px
   (Diogo, 2026-12-22): cada imagem do post abre em grande. */
function verGrande(p, n, html){
  return '<button type="button" class="post-ver" data-acao="ver-imagem" data-item="' + esc(p.id)
    + '" data-rede="' + n + '" aria-label="Ver a imagem ' + (n + 1) + ' em grande">' + html + '</button>';
}
export function visor(m){
  const v = m.verImagem;
  if(!v) return "";
  const p = (m.posts || []).filter(x => x.id === v.post)[0];
  const lista = p ? imagensDoPost(p) : [];
  if(!lista.length) return "";
  const n = Math.max(0, Math.min(v.n, lista.length - 1)), i = lista[n];
  const url = (m.originais || {})[i.id] || (m.grandes || {})[i.id] || (m.miniaturas || {})[i.id];
  return '<div class="visor" role="dialog" aria-modal="true" aria-label="' + esc(nomeDoPost(p)) + ', imagem ' + (n + 1) + ' de ' + lista.length + '">'
    + (url ? '<img src="' + esc(url) + '" alt="' + esc(i.name || "") + '">' : '<p class="sub">a carregar a imagem…</p>')
    + '<div class="visor-barra">'
    + '<button type="button" class="acao" data-acao="ver-imagem" data-item="' + esc(p.id) + '" data-rede="' + (n - 1) + '"' + (n === 0 ? ' disabled' : '') + ' aria-label="Imagem anterior">‹</button>'
    + '<span>' + (n + 1) + ' / ' + lista.length + '</span>'
    + '<button type="button" class="acao" data-acao="ver-imagem" data-item="' + esc(p.id) + '" data-rede="' + (n + 1) + '"' + (n === lista.length - 1 ? ' disabled' : '') + ' aria-label="Imagem seguinte">›</button>'
    + '<button type="button" class="acao acao-forte" data-acao="fechar-imagem">Fechar</button>'
    + '</div></div>';
}

function cartao(p, m, detalhe){
  const acoes = acoesPossiveis(p, m.eu);
  return '<li class="post">'
    + (p.imageId ? verGrande(p, 0, imagem((m.grandes || {})[p.imageId] || (m.miniaturas || {})[p.imageId], p.imageName))
                 : imagem(null, ""))
    + '<div class="post-corpo">'
    + '<span class="etiq etiq-' + esc(p.status) + '">' + esc(ROTULO[p.status] || p.status) + '</span>'
    + '<b>' + esc(nomeDoPost(p)) + '</b>'
    + '<p class="sub">' + esc(dataPt(p.plannedAt)) + (p.plannedAt ? ', ' + esc(horarioDe(p.brand || m.marca).hora) : '')
    + (m.hoje && p.plannedAt && String(p.plannedAt).slice(0, 10) < m.hoje && p.status !== "publicado" ? ' (a data passou)' : '')
    + (p.proposedBy ? ' · proposto por ' + esc(pessoa(p.proposedBy)) : '')
    + (p.approvedBy ? ' · aprovado por ' + esc(pessoa(p.approvedBy)) : '')
    + (p.publishedAt ? ' · publicado a ' + esc(dataPt(p.publishedAt)) : '') + '</p>'
    + (!p.imageId && p.status !== "publicado"
        ? '<p class="sub">Sem imagem. ' + (p.status === "aprovado" ? 'Antes de publicar, retire-o, junte a imagem e volte a pedir aprovação.'
                                                                  : 'Pode ser aprovado assim; a imagem é precisa para publicar.') + '</p>' : '')
    + (p.comment ? '<p class="post-comentario">«' + esc(p.comment) + '»</p>' : '')
    + redes(p, m, detalhe)
    + (imagensDoPost(p).length > 1
        ? '<p class="sub">' + imagensDoPost(p).length + ' imagens, por esta ordem.</p><div class="post-tira">'
          + imagensDoPost(p).map((i, n) => verGrande(p, n, imagem((m.miniaturas || {})[i.id], i.name))).join("") + '</div>' : '')
    + (p.status === "aprovado" && p.imageId
        ? '<div class="acoes">' + imagensDoPost(p).map((i, n, l) => '<button type="button" class="acao" data-acao="descarregar-imagem-post" data-item="'
            + esc(p.id) + '" data-rede="' + n + '">Descarregar imagem' + (l.length > 1 ? ' ' + (n + 1) : '') + '</button>').join("")
          + (imagensDoPost(p).length > 1 ? '<button type="button" class="acao acao-forte" data-acao="descarregar-todas-post" data-item="'
              + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>Descarregar todas (zip)</button>' : '') + '</div>' : '')
    + (acoes.length ? '<div class="acoes">' + acoes.filter(a => a !== "publicar").map(a =>
        '<button type="button" class="acao' + BOTAO[a][1] + '" data-acao="post-' + a + '" data-item="'
        + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>' + esc(BOTAO[a][0]) + '</button>').join("") + '</div>' : '')
    + (podeRemarcar(p) ? '<div class="acoes">'
        + '<button type="button" class="acao" data-acao="post-remarcar" data-item="' + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>Mudar data</button>'
        + (podeApagar(p) ? '<button type="button" class="acao" data-acao="post-apagar" data-item="' + esc(p.id) + '"' + (m.aGravar ? ' disabled' : '') + '>Apagar</button>' : '')
        + '</div>' : '')
    + '</div></li>';
}

/* Substitui a secção «Publicados», que mostrava só os últimos dez. Cada
   linha abre o post no painel ao lado, com os botões de sempre. */
function historico(posts){
  const g = historicoPorProjeto(posts);
  return '<h2 class="hoje-grupo">Já saiu, por projeto' + (g.length ? ' · ' + g.length : '') + '</h2>'
    + (g.length ? '<div class="post-historico">' + g.map(x =>
        '<details class="mais"><summary>' + esc(x.nome) + ' · ' + x.posts.length + (x.posts.length === 1 ? ' post' : ' posts')
        + ' · último a ' + esc(dataPt(x.ultimo)) + '</summary><ul class="lista-simples">'
        + x.posts.map(p => '<li><button type="button" class="ligacao" data-acao="post-abrir" data-item="' + esc(p.id) + '">'
            + esc(dataPt(p.data)) + '</button> · ' + esc(p.redes.map(r => REDES[r].nome).join(", "))
            + (p.imagens > 1 ? ' · ' + p.imagens + ' imagens' : '') + '</li>').join("")
        + '</ul></details>').join("") + '</div>'
      : '<p class="sub">Ainda não saiu nenhum post marcado na app.</p>');
}

function seccao(titulo, lista, m, vazio){
  return '<h2 class="hoje-grupo">' + esc(titulo) + (lista.length ? ' · ' + lista.length : '') + '</h2>'
    + (lista.length ? '<ul class="posts">' + lista.map(p => cartao(p, m)).join("") + '</ul>'
                    : '<p class="sub">' + esc(vazio) + '</p>');
}

/* A imagem do post à vista, por cima da galeria, com o botão para a tirar.
   Com o botão sozinho por baixo da galeria, tirar a imagem não mudava nada
   que se visse: a marcada estava fora do ecrã e só o botão desaparecia
   («está lá mas não funciona», Diogo, 2026-12-22). O ficheiro fica na
   pasta; só sai do post. */
function escolhida(e, imgs, m){
  const lista = imagensDoPost(e);
  if(!lista.length) return '<p class="sub post-sem-imagem">Sem imagem. Escolha uma abaixo ou envie uma.</p>';
  const url = id => ((imgs.filter(x => x.id === id)[0] || {}).thumb) || (m.miniaturas || {})[id] || (m.grandes || {})[id];
  const bot = (acao, id, texto, rotulo, off) => '<button type="button" class="acao" data-acao="' + acao + '" data-item="' + esc(id) + '"'
    + ' aria-label="' + esc(rotulo) + '"' + (off ? ' disabled' : '') + '>' + texto + '</button>';
  return '<p class="sub">' + (lista.length > 1 ? lista.length + ' imagens, por esta ordem. A primeira é a capa.' : 'A imagem do post.') + '</p>'
    + '<ol class="post-escolhidas">' + lista.map((i, n) => {
      const nome = i.name || ((imgs.filter(x => x.id === i.id)[0] || {}).name) || "imagem " + (n + 1);
      return '<li class="post-escolhida">' + imagem(url(i.id), nome)
        + '<div><b>' + (n + 1) + '. ' + esc(nome) + '</b><div class="acoes">'
        + (lista.length > 1 ? bot("post-imagem-antes", i.id, "←", "Passar " + nome + " para antes", n === 0)
                            + bot("post-imagem-depois", i.id, "→", "Passar " + nome + " para depois", n === lista.length - 1) : '')
        + bot("post-tirar-imagem", i.id, "Tirar", "Tirar " + nome + " do post")
        + '</div></div></li>';
    }).join("") + '</ol>';
}

/* A galeria. Num post sem projeto ela é a pasta «Sem projeto», onde ficam
   as imagens enviadas antes de se escolher o projeto (a do Natal, uma planta
   do Verney): aparecia aberta em todos os posts novos e parecia que já
   estavam no post (Diogo, 2026-12-22). Aí fica dobrada, salvo se uma delas
   estiver escolhida. */
function galeria(e, imgs, posts){
  const saiu = imagensJaSaidas(posts, e.id);
  const grelha = '<p class="sub">Carregue numa imagem para a juntar ao post; outra vez para a tirar.</p>'
          + '<div class="post-galeria">' + imgs.map(i => {
            const pos = imagensDoPost(e).findIndex(x => x.id === i.id);
            return '<button type="button" class="post-escolha' + (pos >= 0 ? ' escolhida' : '') + '"'
              + ' data-acao="post-escolher-imagem" data-item="' + esc(i.id) + '" aria-pressed="'
              + (pos >= 0 ? 'true' : 'false') + '" aria-label="' + esc(i.name) + '">'
              + imagem(i.thumb, i.name) + (pos >= 0 ? '<span class="post-ordem">' + (pos + 1) + '</span>' : '')
              + (saiu[i.id] ? '<span class="post-saiu">saiu a ' + esc(dataPt(saiu[i.id])) + '</span>' : '') + '</button>';
          }).join("") + '</div>';
  if(e.projectRef) return grelha;
  const aberta = imgs.some(i => imagensDoPost(e).some(x => x.id === i.id));
  return '<details class="post-sem-projeto"' + (aberta ? ' open' : '') + '><summary>Imagens já enviadas sem projeto ('
    + imgs.length + ')</summary>' + grelha + '</details>'
    + (aberta ? '' : '<p class="sub">Escolha o projeto para ver as imagens dele, ou envie uma.</p>');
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
    + ((m.concursos || []).length
        ? '<optgroup label="Concursos">' + m.concursos.map(c => {
            const ref = refDoConcurso(c);
            return '<option value="' + esc(ref) + '"' + (ref === e.projectRef ? ' selected' : '') + '>'
              + esc((c.entity ? c.entity + " · " : "") + c.name) + '</option>';
          }).join("") + '</optgroup>' : '')
    + '</select>'
    + (e.projectRef ? '' : '<label for="post-assunto">Assunto</label>'
        + '<input type="text" id="post-assunto" value="' + esc(e.projectName || "") + '" placeholder="ex.: Natal">')
    /* sem «Tipo»: não fazia sentido haver (Diogo, 2026-12-22). O que um
       post antigo tiver fica guardado, mas não se pede nem se mostra. */
    + '<label for="post-data">Data</label>'
    + '<input type="date" id="post-data" value="' + esc(String(e.plannedAt || "").slice(0, 10)) + '">'
    + '<label>Imagens</label>'
    + escolhida(e, imgs, m)
    + (imgs.length ? galeria(e, imgs, m.posts) : '<p class="sub">' + (e.projectRef ? 'Sem imagens deste projeto. Envie uma do computador ou do telemóvel.' : 'Escolha o projeto para ver as imagens dele, ou envie uma.') + '</p>')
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
    + (aEditarParaAprovar(e, m.eu)
        ? '<button type="button" class="acao" data-acao="post-guardar"' + (m.aGravar ? ' disabled' : '') + '>Guardar sem aprovar</button>'
          + '<button type="button" class="acao acao-forte" data-acao="post-guardar-e-aprovar"' + (m.aGravar ? ' disabled' : '') + '>Guardar e aprovar</button>'
        : '<button type="button" class="acao" data-acao="post-guardar"' + (m.aGravar ? ' disabled' : '') + '>Guardar rascunho</button>'
          + '<button type="button" class="acao acao-forte" data-acao="post-guardar-e-pedir"' + (m.aGravar ? ' disabled' : '') + '>Pedir aprovação</button>')
    + '<button type="button" class="acao" data-acao="post-fechar">Cancelar</button>'
    + '</div></div>';
}

export function render(m){
  m = m || {};
  PESSOAS = m.pessoas || {};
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
        + esc(aberto.id) + '">Fechar</button><ul class="posts cal-detalhe">' + cartao(aberto, m, true) + '</ul></div>' : '') + '</div>';
  h += seccao("Para aprovar por si", s.aprovar, m, "Nada à espera da sua aprovação.");
  h += seccao("Aprovados — por publicar", s.publicar, m, "Nenhum aprovado por publicar.");
  h += seccao("Em preparação", s.meus, m, "Nenhum post em preparação.");
  h += historico(m.posts);
  return h + visor(m);
}
