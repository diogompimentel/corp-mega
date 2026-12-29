/* Uma empresa de cada vez.

   Só os projetos e as colaborações eram separados; tarefas, exceções,
   consultas, clientes e pesquisa vinham das duas, e um trabalho da OPERE
   aparecia no Hoje da CO.RP. A regra vive aqui, uma vez, e vale tanto para o
   que chega da rede como para o que está guardado no aparelho.

   Um cliente das duas marcas aparece nas duas. O que não diz de quem é nem
   tem projeto conhecido fica à vista: escondê-lo era perdê-lo. */
export function porMarca(dados, marca){
  dados = dados || {};
  const projetos = dados.projects || [];
  const marcaDoProjeto = {};
  projetos.forEach(p => { if(p && p.id) marcaDoProjeto[p.id] = p.brand || null; });

  const minha = m => !m || String(m).toLowerCase() === marca;
  const daMarca = x => x && minha(x.brand || marcaDoProjeto[x.projectId]);
  const so = lista => (lista || []).filter(daMarca);

  return {
    projetos:projetos.filter(p => p && minha(p.brand)),
    clientes:(dados.clients || []).filter(c =>
      c && (!(c.brands || []).length || c.brands.some(minha))),
    tarefas:so(dados.tasks), consultas:so(dados.consultations),
    qualidade:so(dados.quality), notas:so(dados.notes),
    colaboracoes:so(dados.collaborations), premios:so(dados.awards),
    faturacao:so(dados.billing)
  };
}

/* A escolha entre as duas marcas está dentro de cada página, por baixo do
   título, e o menu é um só (Diogo, 2026-12-29). As Colaborações só existem
   na CO.RP, a ficha é de um projeto e a conta é de uma pessoa: não a têm. */
const COM_ESCOLHA = ["hoje", "consultas", "projetos", "clientes", "financeiro",
                     "publicacoes", "tarefas", "qualidade", "pesquisa"];
export function comEscolhaDeMarca(html, rota, marca){
  if(COM_ESCOLHA.indexOf(rota) < 0) return html;
  const botao = (id, nome) => '<button type="button" data-acao="ver-marca" data-item="' + id
    + '" aria-pressed="' + (marca === id) + '">' + nome + '</button>';
  return html.replace("</h1>", () => '</h1><div class="marcas" role="group" aria-label="Empresa">'
    + botao("corp", "CO.RP") + botao("opere", "OPERE") + '</div>');
}
