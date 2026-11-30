export type Theme='light'|'dark';
export const THEME_STORAGE_KEY='vpi-theme-v2';
export function readSavedTheme(storage:Pick<Storage,'getItem'>):Theme{
 try{return storage.getItem(THEME_STORAGE_KEY)==='dark'?'dark':'light';}catch{return 'light';}
}
export function saveTheme(theme:Theme,storage:Pick<Storage,'setItem'>){
 try{storage.setItem(THEME_STORAGE_KEY,theme);}catch{/* Theme switching also works without persistent storage. */}
}
// Runs before paint. Preserve explicit dark preference, otherwise use fresh maritime light.
export const THEME_BOOTSTRAP=`(function(){var dark=false;try{dark=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==='dark'}catch(e){}document.documentElement.classList.toggle('dark',dark)})();`;
