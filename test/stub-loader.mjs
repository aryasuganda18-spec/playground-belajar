// Mengganti dom.js dan api.js saat menguji kunci.js, supaya logika kunci bisa diuji tanpa peramban
const stub = {
  dom: "export const el=()=>({});export const ganti=()=>{};export const langkah=()=>({});export const toast=(...a)=>globalThis.__toast.push(a);",
  api: "export const panggil=(...a)=>globalThis.__panggil(...a);export const sesi={ambil:()=>globalThis.__sesiAda?{token:'sb',pengguna:{nama:'Andi'}}:null};"
};
export async function resolve(spec, ctx, next) {
  if (ctx.parentURL?.endsWith('/kunci.js') && (spec === './dom.js' || spec === './api.js')) {
    return { url: 'data:text/javascript,' + encodeURIComponent(stub[spec === './dom.js' ? 'dom' : 'api']), shortCircuit: true };
  }
  return next(spec, ctx);
}
