/* CONSULTAS — o trabalho antes de ser trabalho.

   Uma consulta é um pedido que chegou: pode virar projeto, pode ficar sem
   resposta, pode ser perdida. O desktop tem o ecrã inteiro — propostas,
   rondas, valores. Aqui interessa a pergunta do telefone: «em que ficou
   aquela consulta?», e «quais estão à espera de nós».

   A consulta adjudicada não desaparece: fica ligada ao projeto que gerou, e
   daqui abre-se esse projeto. Sem projeto ligado não há botão que leve a
   lado nenhum — um botão que não leva a nada é pior do que a ausência dele.

   Não se conta dinheiro neste ecrã. O valor de uma consulta é o da proposta,
   e uma consulta arquiva várias rondas da mesma: somá-las inventaria um
   número que ninguém tem. */
import {esc, vazio, numerar, porNumero, celulaDoNumero} from "../formato.js";

/* Adjudicada é um fim; as outras palavras que as consultas usam são muitas e
   não são nossas. Divide-se pelo que decide o que fazer a seguir: o que está
   em aberto, o que virou trabalho, e o que acabou sem virar. */
const ADJUDICADA = /adjudic|ganh|aceit/i;
const FECHADA = /perdid|recusad|desist|cancelad|sem resposta|arquivad/i;

function grupoDe(c){
  const s = String((c && c.status) || "");
  if(c && c.projectId) return "trabalho";
  if(ADJUDICADA.test(s)) return "trabalho";
  if(FECHADA.test(s)) return "fechada";
  return "aberta";
}

const GRUPOS = [
  {id:"aberta", titulo:"Em aberto", vazio:"Nenhuma consulta à espera."},
  {id:"trabalho", titulo:"Viraram trabalho", vazio:"Nenhuma adjudicada."},
  {id:"fechada", titulo:"Acabaram sem trabalho", vazio:"Nenhuma fechada."}
];

function nomeDoCliente(id, clientes){
  if(!id) return null;
  const c = (clientes || []).filter(x => x.id === id)[0];
  return c && c.name ? c.name : String(id).replace(/^nif:/i, "NIF ");
}

function linha(c, clientes){
  const cliente = nomeDoCliente(c.clientId, clientes);
  const ESTADO = {"aguarda-decisao":"aguarda decisão"};
  const quem = numerar(c.reference, c.workName);
  /* a referência que não é um número da casa continua escrita */
  const meta = [quem.n === null ? c.reference : "", cliente, ESTADO[c.status] || c.status]
    .filter(Boolean).join(" · ");
  const cabeca = celulaDoNumero(quem.n)
    + '<span class="titulo">' + esc(quem.nome || c.reference || "consulta") + '</span>';
  /* Com projeto ligado, a linha abre o projeto. Sem ele, é uma linha que se
     lê e não se toca: a consulta vive no computador. */
  return c.projectId
    ? '<li><button type="button" class="linha com-num" data-acao="abrir-projeto"'
      + ' data-projeto="' + esc(c.projectId) + '">'
      + cabeca
      + '<span class="meta">' + esc(meta) + '</span>'
      + '<span class="etiq">abrir projeto</span></button></li>'
    : '<li class="linha com-num">' + cabeca
      + '<span class="meta">' + esc(meta) + '</span></li>';
}

export function render(modelo){
  modelo = modelo || {};
  const todas = modelo.consultas || [];
  if(!todas.length)
    return '<h1>Consultas</h1>' + vazio("Ainda não há consultas.",
      "Sincronize no Perfil para as trazer do Data Hub.");

  const q = String(modelo.filtro || "").trim().toLowerCase();
  const casa = c => !q || [c.workName, c.reference, c.status]
    .filter(Boolean).some(t => String(t).toLowerCase().indexOf(q) >= 0);
  const consultas = todas.filter(casa);

  const campo = '<input type="search" data-campo="filtro-consultas" value="' + esc(modelo.filtro || "")
    + '" placeholder="filtrar por nome, referência ou estado" autocomplete="off"'
    + ' enterkeyhint="search" aria-label="Filtrar consultas">';

  return '<h1>Consultas</h1>'
    + '<p class="sub">' + (q ? consultas.length + " de " + todas.length
                             : todas.length + " consulta(s)") + '</p>'
    + campo
    + (q && !consultas.length
        ? vazio("Nada casa com «" + modelo.filtro + "».",
                "Talvez esteja escrito de outra maneira.")
        : "")
    + GRUPOS.map(g => {
        const minhas = consultas.filter(c => grupoDe(c) === g.id)
          .map(c => ({c, o:numerar(c.reference, c.workName)}))
          .sort((a, b) => porNumero(a.o, b.o)).map(x => x.c);
        /* Um grupo vazio não se esconde quando há filtro nenhum: «nenhuma
           consulta à espera» é uma resposta, e um ecrã que a cala deixa quem
           lê sem saber se procurou mal. Com filtro, esconde-se — o vazio ali
           é do filtro e já está dito acima. */
        if(!minhas.length) return q ? "" :
          '<h2>' + esc(g.titulo) + '</h2><p class="sub">' + esc(g.vazio) + '</p>';
        return '<h2>' + esc(g.titulo) + ' · ' + minhas.length + '</h2>'
          + '<ul class="lista">'
          + minhas.map(c => linha(c, modelo.clientes)).join("") + '</ul>';
      }).join("");
}
