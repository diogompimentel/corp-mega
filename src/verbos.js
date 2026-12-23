/* Os verbos da próxima ação, os mesmos do núcleo (nucleo/estado.js,
   NUC.VERBOS_DA_ACAO — um teste garante que não se separam). Vivem também
   aqui porque as vistas são puras e não leem o «window». */
import {esc} from "./formato.js";

export const VERBOS = ["Entregar", "Enviar", "Pedir", "Aguardar", "Reunir", "Visitar", "Rever", "Faturar"];

const achatar = v => String(v == null ? "" : v).toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function separar(texto){
  const t = String(texto == null ? "" : texto).trim();
  const baixo = achatar(t);
  for(const v of VERBOS){
    const vb = achatar(v);
    if(baixo === vb) return {verbo:v, oque:""};
    if(baixo.indexOf(vb + " ") === 0) return {verbo:v, oque:t.slice(v.length).replace(/^\s*[—–:-]?\s*/, "")};
  }
  return {verbo:"", oque:t};
}

/* No Hoje o verbo vem em destaque: é ele que diz o que fazer, e se a bola
   está do nosso lado (Diogo, 2026-12-23). O travessão que separa os dois
   na frase guardada não se mostra — o destaque já os separa. */
export function comVerbo(texto){
  const s = separar(texto);
  if(!s.verbo) return esc(texto);
  return '<b class="verbo" data-verbo="' + esc(s.verbo.toLowerCase()) + '">' + esc(s.verbo) + '</b>' + (s.oque ? ' ' + esc(s.oque) : '');
}
