/* Formatar é decidir o que se afirma.

   Um valor por saber escreve-se «por confirmar», nunca «0 €»: um zero é uma
   afirmação, e a mais perigosa aqui — lê-se como «não foi faturado». */

export function esc(s){
  return String(s == null ? "" : s).replace(/[&<>"]/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
}

export function euros(v){
  if(typeof v !== "number" || !isFinite(v)) return null;
  /* À mão, e não com o Intl: em pt-PT o Intl escreve «9250 €» sem ponto
     abaixo dos dez mil, e o Atelier escreve «9.250 €». */
  const n = String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+$)/g, ".");
  return (v < 0 ? "-" : "") + n + "\u00a0€";
}

export function dinheiro(v){
  const f = euros(v);
  return f === null ? '<i class="porconfirmar">por confirmar</i>' : esc(f);
}

/* A fase viaja como id no contrato («execucao»); o rótulo é da casa e vem
   do Core. Sem rótulo, escreve-se o id de forma legível em vez de o mostrar
   cru — «Execucao» sem acento parece um erro, e é. */
const FASES = {
  "estudo-previo":"Estudo prévio", "pip":"PIP", "licenciamento":"Licenciamento",
  "execucao":"Projeto de execução", "assistencia-tecnica":"Assistência técnica",
  "consulta":"Consulta", "adjudicado":"Adjudicado", "producao":"Produção",
  "entregue-concluido":"Entregue / Concluído"
};
/* O passo — «2/4» — vai a seguir ao nome da fase (Diogo, 2026-12-23). */
export function fase(id, rotulo, passo){
  const nome = rotulo || (id ? (FASES[id] || titulo(String(id).replace(/-/g, " "))) : "");
  return nome && passo ? nome + " " + passo : nome;
}

export function titulo(s){
  const t = String(s || "");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}

/* Um prazo diz-se em relação a hoje: «vencido há 8 dias» decide-se mais
   depressa do que «2026-08-20». */
export function prazo(iso, hoje){
  if(!iso) return null;
  const a = Date.parse(String(iso).slice(0, 10) + "T12:00:00Z");
  const b = Date.parse(String(hoje || new Date().toISOString()).slice(0, 10) + "T12:00:00Z");
  if(isNaN(a) || isNaN(b)) return null;
  const d = Math.round((a - b) / 86400000);
  if(d < 0) return {texto:"vencido há " + (-d) + (d === -1 ? " dia" : " dias"), classe:"etiq-vencido"};
  if(d === 0) return {texto:"hoje", classe:"etiq-hoje"};
  if(d === 1) return {texto:"amanhã", classe:"etiq"};
  return {texto:"daqui a " + d + " dias", classe:"etiq"};
}

/* O número da casa e o nome, separados: o número vai para a esquerda, como
   nas pastas. «07.», «0_103. Atelier Central_ESCOLA», «106_Desiré Casas» e
   «0_21, Fragmentos» são todas maneiras em que ele está escrito. */
export function numerar(...escritos){
  let n = null, nome = "";
  escritos.filter(Boolean).forEach(t => {
    const m = String(t).trim().match(/^(?:0_)?(\d{1,4})\s*(?:[.,_]|-(?!\d))\s*(.*)$/);
    if(m && n === null) n = Number(m[1]);
    const resto = m ? m[2] : String(t).trim();
    if(resto) nome = resto;
  });
  return {n, nome:nome.replace(/\s*_+\s*/g, " · ").trim()};
}
/* Do mais alto para o mais baixo; o que não tem número fica no fim. */
export function porNumero(a, b){
  if(a.n === b.n) return String(a.nome || "").localeCompare(String(b.nome || ""), "pt");
  if(a.n === null) return 1;
  if(b.n === null) return -1;
  return b.n - a.n;
}
export function celulaDoNumero(n){
  return '<span class="num">' + (n === null || n === undefined ? "" : String(n).padStart(2, "0")) + '</span>';
}

export function vazio(titulo, nota){
  return '<div class="vazio"><b>' + esc(titulo) + '</b>'
    + (nota ? '<span>' + esc(nota) + '</span>' : '') + '</div>';
}

export function erro(mensagem){
  return '<div class="erro" role="alert">' + esc(mensagem) + '</div>';
}

/* Um retrato em cache não se esconde: diz-se que é de quando é. */
export function avisoVelho(lastSync, razao){
  if(!lastSync) return "";
  const d = new Date(lastSync);
  const quando = isNaN(d.getTime()) ? String(lastSync)
    : d.toLocaleString("pt-PT", {dateStyle:"short", timeStyle:"short"});
  return '<div class="velho">' + esc(razao || "Sem rede")
    + ' — a mostrar o retrato de ' + esc(quando) + '.</div>';
}

/* Até que dia vai uma fonte, e quando foi lida. Um número de dinheiro sem
   data lê-se como sendo de hoje — e o SAF-T do Moloni acaba no dia em que
   alguém o exportou, que pode ser o mês passado.

   Uma fonte que não está ligada diz-se: não passa por vazia. */
export function idadeDaFonte(f){
  if(!f || typeof f !== "object") return "";
  if(f.status === "missing")
    return '<p class="sub">Faturação por ligar: nenhum retrato do Moloni chegou aqui.</p>';
  if(f.status === "error")
    return '<div class="velho">Faturação não lida: '
         + esc(f.message || "erro na leitura") + '</div>';
  const ate = f.sourceThrough || null;
  const lido = f.generatedAt ? String(f.generatedAt).slice(0, 10) : null;
  if(!ate && !lido) return "";
  const dias = (typeof f.ageDays === "number") ? f.ageDays : null;
  const texto = (ate ? ("Faturação até " + ate) : "Faturação sem data declarada")
    + (lido ? (", lida a " + lido) : "")
    + (dias !== null ? (" · há " + dias + " dia" + (dias === 1 ? "" : "s")) : "");
  /* Velha leva a caixa de aviso, que é a mesma do retrato sem rede; fresca
     leva a linha pequena por baixo do título. A régua é a da casa, e a data
     crua está sempre no texto para quem quiser discordar dela. */
  return f.status === "stale"
    ? '<div class="velho">' + esc(texto) + '</div>'
    : '<p class="sub">' + esc(texto) + '</p>';
}

/* Dois detalhes de uma linha de lista: no telemóvel leem-se seguidos, com um
   ponto entre eles; no PC cada um tem a sua coluna (Diogo, 2026-12-23:
   «quero tudo alinhado, por colunas»). Recebe HTML já escapado. */
/* «passo» («2/5») tem coluna própria; vazio guarda o lugar, para alinhar */
export function emColunas(partes, passo){
  const comPasso = passo !== undefined;
  return '<span class="meta em-colunas' + (comPasso ? ' com-passo"><span class="passo-n">' + (passo || "") + '</span>' : '">') + '<span>' + (partes[0] || "") + '</span>'
    + (partes[0] && partes[1] ? '<span class="sep"> · </span>' : '')
    + '<span>' + (partes[1] || "") + '</span></span>';
}
