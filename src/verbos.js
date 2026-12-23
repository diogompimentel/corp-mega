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

/* A mesma regra do núcleo (NUC.esperaSemRepetir): «A aguardar Câmara» por
   baixo de «Aguardar parecer da RAN» era a mesma espera dita duas vezes. */
export function esperaSemRepetir(razao, titulo){
  const m = String(razao || "").match(/^A aguardar (.+)$/);
  if(!m) return String(razao || "");
  if(/^\s*aguardar\b/i.test(String(titulo || ""))) return "";
  if(String(titulo || "").toLowerCase().indexOf(m[1].toLowerCase()) >= 0) return "";
  return m[1].charAt(0).toUpperCase() + m[1].slice(1);
}

/* No Hoje o verbo vem em destaque: é ele que diz o que fazer, e se a bola
   está do nosso lado (Diogo, 2026-12-23). O travessão que separa os dois
   na frase guardada não se mostra — o destaque já os separa. */
export function comVerbo(texto){
  const s = separar(texto);
  if(!s.verbo) return esc(texto);
  /* «projeto de execução» em minúscula, logo a seguir à etiqueta, lia-se
     como o resto de uma frase cortada: começa por maiúscula (Diogo,
     2026-12-23). Só no ecrã — o que está guardado não muda. */
  const oque = s.oque ? s.oque.charAt(0).toUpperCase() + s.oque.slice(1) : "";
  return '<b class="verbo" data-verbo="' + esc(s.verbo.toLowerCase()) + '">' + esc(s.verbo) + '</b>' + (oque ? ' ' + esc(oque) : '');
}
