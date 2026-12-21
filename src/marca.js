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
