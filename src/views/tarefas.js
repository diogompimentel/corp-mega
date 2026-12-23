/* TAREFAS — todas as tarefas abertas, do atelier inteiro.

   Ordenadas por prazo, porque é a única ordem que ajuda a decidir o que se
   faz a seguir. Uma tarefa concluída sai da lista. */
import {esc, prazo, vazio} from "../formato.js";

export function render(modelo){
  modelo = modelo || {};
  const tarefas = (modelo.tarefas || []).filter(t => t.status !== "concluida" && !t.completedAt);
  /* a nova abre-se numa caixa: escolhe-se o projeto e escreve-se ali */
  const nova = modelo.novaTarefaEm ? '<div class="nova-tarefa">' + modelo.novaTarefaEm() + '</div>' : "";
  if(!tarefas.length)
    return '<h1>Tarefas</h1>' + nova + vazio("Nenhuma tarefa aberta.",
      "As tarefas criadas aqui e no desktop aparecem nesta lista.");

  const nome = id => {
    const p = (modelo.projetos || []).filter(x => x.id === id)[0];
    return p ? (p.name || p.folderRef) : null;
  };

  return '<h1>Tarefas</h1>'
    + '<p class="sub">' + tarefas.length + ' aberta(s)</p>'
    + nova
    + '<ul class="lista">' + tarefas.map(t => {
        const p = prazo(t.dueAt, modelo.now);
        const ed = modelo.prazoDaTarefa ? modelo.prazoDaTarefa(t) : "";
        return '<li' + (ed ? ' class="com-ed"' : '') + '><button type="button" class="linha" data-acao="concluir-tarefa"'
          + ' data-item="' + esc(t.id) + '">'
          + '<span class="titulo">' + esc(t.title || t.titulo || "tarefa") + '</span>'
          + '<span class="meta">' + esc(nome(t.projectId) || "sem projeto")
          + (t.pendente ? " · por sincronizar" : "") + '</span>'
          + (p ? '<span class="etiq ' + p.classe + '">' + esc(p.texto) + '</span>' : '')
          + '</button>' + ed + '</li>';
      }).join("") + '</ul>';
}
