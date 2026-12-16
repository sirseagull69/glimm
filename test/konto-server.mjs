// Kern des Glimm-Konto-Servers ohne Netz testen. Aufruf: node test/konto-server.mjs
import { erstelleKonto } from '../bruecke/supabase/functions/glimm-konto/kern.mjs';
import { speicherImRAM } from './konto-ram.mjs';
const sp=speicherImRAM(); const {konten, ber}=sp._;
const a=erstelleKonto(sp);
const r=async(m,p,b,t)=>{const res=await a(new Request('http://x/functions/v1/glimm-konto'+p,{method:m,body:b?JSON.stringify(b):undefined,headers:t?{authorization:'Bearer '+t}:{}}));return [res.status,await res.json()]};
const h=(c)=>c.repeat(64), sch='A'.repeat(60);
console.log(await r('POST','/registrieren',{email:'Nils@X.de',login:h('a'),notfall:h('b'),schluessel:sch,notfall_schluessel:sch,geraet:'geraet1'}));
console.log(await r('POST','/registrieren',{email:'nils@x.de',login:h('a'),notfall:h('b'),schluessel:sch,notfall_schluessel:sch,geraet:'geraet1'}));
const [, an]=await r('POST','/anmelden',{email:'nils@x.de',login:h('a'),geraet:'geraet2'}); console.log(an);
console.log(await r('POST','/anmelden',{email:'nils@x.de',login:h('c'),geraet:'geraet2'}));
console.log(await r('PUT','/ablage',{daten:'QUJD'},an.token));
console.log(JSON.stringify(await r('GET','/ablage?seit=0',null,an.token)));
console.log(await r('POST','/notfall/holen',{email:'nils@x.de',notfall:h('b')}));
console.log(await r('POST','/absturz',{installation:'inst123',version:'0.2.1',berichte:[{art:'x',text:'y'}]}), ber);
console.log(await r('POST','/loeschen',{login:h('a')},an.token), konten.size);
