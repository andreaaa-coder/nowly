// Script de la animación de entrada. Va en un módulo normal (no "use client")
// porque lo usa el layout del servidor para incrustarlo en <head>.

export const INTRO_EVENT = "nowly:intro";
const SESSION_KEY = "nowly.intro";
const STORAGE_KEY = "nowly.es.v1";

/** Se ejecuta en <head>, antes de que se pinte nada. */
export const INTRO_SCRIPT = `(function(){var d=document.documentElement;try{var m="animated";if(sessionStorage.getItem("${SESSION_KEY}")){m="skip"}else{var s=null;try{s=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"null")}catch(e){}var st=(s&&s.settings)||{};var p=st.intro||"auto";if(p==="none"){m="skip"}else if(p==="static"){m="static"}else if(p!=="animated"){var r=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;if(st.motion==="off"||r){m="static"}}sessionStorage.setItem("${SESSION_KEY}","1")}d.setAttribute("data-intro",m)}catch(e){d.setAttribute("data-intro","skip")}})();`;
