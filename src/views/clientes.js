/* CLIENTES — o essencial para ligar ou escrever, agora.

   Um cliente das duas marcas aparece uma vez, com as duas. */
import {esc, vazio, numerar, celulaDoNumero, emColunas} from "../formato.js";

export function render(modelo){
  modelo = modelo || {};
  const clientes = modelo.clientes || [];
  if(!clientes.length)
    return '<h1>Clientes</h1>' + vazio("Ainda não há clientes.",
      "Sincronize no Perfil para os trazer do Data Hub.");

  const projetosDe = id => (modelo.projetos || []).filter(p => p.clientId === id).length;

  /* Quem chega aqui da pesquisa vem à procura de um cliente, não da lista:
     esse fica à cabeça e marcado. */
  const destaque = modelo.destaque || null;
  /* Um cliente não tem número da casa. Vale o do seu projeto mais recente,
     do mais alto para o mais baixo; quem ainda não tem projeto vem a seguir,
     pela consulta mais recente. */
  const maior = (lista, id, ler) => lista.filter(x => x.clientId === id)
    .reduce((m, x) => { const n = ler(x); return n !== null && (m === null || n > m) ? n : m; }, null);
  const ordem = new Map(clientes.map(c => [c.id, {
    p:maior(modelo.projetos || [], c.id, p => numerar(p.folderRef).n),
    q:maior(modelo.consultas || [], c.id, x => numerar(x.reference, x.workName).n)}]));
  const desce = (a, b) => (b === null ? -1 : b) - (a === null ? -1 : a);
  const porTrabalho = clientes.slice().sort((a, b) => {
    const x = ordem.get(a.id), y = ordem.get(b.id);
    return desce(x.p, y.p) || desce(x.q, y.q)
      || String(a.name || "").localeCompare(String(b.name || ""), "pt");
  });
  const ordenados = destaque
    ? porTrabalho.filter(c => c.id === destaque).concat(porTrabalho.filter(c => c.id !== destaque))
    : porTrabalho;

  return '<h1>Clientes</h1>'
    + '<p class="sub">' + clientes.length + ' cliente(s)</p>'
    + '<ul class="lista">' + ordenados.map(c => {
        const tel = (c.phones || [])[0];
        const mail = (c.emails || [])[0];
        const n = projetosDe(c.id);
        return '<li class="linha com-num' + (c.id === destaque ? " destacado" : "") + '">'
          + celulaDoNumero(ordem.get(c.id).p)
          + '<span class="titulo">' + esc(c.name || "sem nome") + '</span>'
          + emColunas([
              /* a lista já é de uma empresa só: a marca diz-se quando são as duas */
              [n ? n + (n === 1 ? " projeto" : " projetos") : "",
               (c.brands || []).length > 1 ? "CO.RP e OPERE" : ""].filter(Boolean).join(" · "),
              [tel ? '<a href="tel:' + esc(tel) + '">telefonar</a>' : "",
              mail ? '<a href="mailto:' + esc(mail) + '">email</a>' : ""
              ].filter(Boolean).join(" · ")]) + '</li>';
      }).join("") + '</ul>';
}
