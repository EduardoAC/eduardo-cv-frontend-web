import { DARK_THEME_COLOR, LIGHT_THEME_COLOR, THEME_ATTRIBUTE, THEME_STORAGE_KEY } from './theme';

// Runs inline in <head>, before first paint, so an explicit light or dark
// preference never flashes the system theme. Inline, it costs no request and
// blocks no parsing. React also serializes it into every page's RSC payload,
// so it is kept compact: the logic matches applyThemePreference in ./theme.
const text = (value: string) => JSON.stringify(value);

export const THEME_INIT_SCRIPT = [
  '(function(){var r=document.documentElement,k=' + text(THEME_STORAGE_KEY) + ',p=null;',
  'try{p=localStorage.getItem(k)}catch(e){return}',
  'if(p==="system"){try{localStorage.removeItem(k)}catch(e){}return}',
  'if(p!=="dark"&&p!=="light")return;',
  'r.setAttribute(' + text(THEME_ATTRIBUTE) + ',p);',
  'r.classList.toggle("dark-theme",p==="dark");r.classList.toggle("light-theme",p==="light");',
  'r.style.colorScheme=p;',
  'var h=document.head,m=h.querySelector(\'meta[name="theme-color"][data-explicit-theme-color]\');',
  'if(!m){m=document.createElement("meta");h.appendChild(m)}',
  'm.setAttribute("name","theme-color");',
  'm.setAttribute("content",p==="dark"?' + text(DARK_THEME_COLOR) + ':' + text(LIGHT_THEME_COLOR) + ');',
  'm.setAttribute("data-explicit-theme-color","true")})()',
].join('');
