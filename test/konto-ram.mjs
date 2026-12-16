// Speicher für den Glimm-Konto-Kern im Arbeitsspeicher (Tests, konto-lokal.mjs)
export function speicherImRAM() {
const konten=new Map(), sitz=new Map(), ablage=new Map(), ber=[];
const sp = {
 async kontoPerEmail(e){return [...konten.values()].find(k=>k.email===e)||null},
 async kontoAnlegen(k){const id='id'+konten.size; konten.set(id,{...k,id}); return id},
 async neueKontenHeute(){return 0},
 async versuch(id,ok,max){const k=konten.get(id); if(ok){k.f=0;k.gesperrt_bis=null}else{k.f=(k.f||0)+1; if(k.f>=max){k.f=0;k.gesperrt_bis=new Date(Date.now()+9e5)}}},
 async loginSetzen(id,h,s){Object.assign(konten.get(id),{login_hash:h,schluessel:s})},
 async kontoWeg(id){konten.delete(id)},
 async sitzungAnlegen(h,konto,geraet){sitz.set(h,{konto,geraet})},
 async sitzung(h){const s=sitz.get(h); if(!s||!konten.get(s.konto))return null; return {...s,email:konten.get(s.konto).email}},
 async sitzungWeg(h){sitz.delete(h)}, async sitzungenWeg(k){for(const [h,s] of sitz) if(s.konto===k) sitz.delete(h)},
 async ablageListe(k){return [...ablage.entries()].filter(e=>e[0].startsWith(k+'|')).map(e=>({geraet:e[0].split('|')[1],...e[1]}))},
 async ablageGeraete(k){return (await this.ablageListe(k)).map(x=>x.geraet)},
 async ablageSetzen(k,g,d){ablage.set(k+'|'+g,{daten:d,zeit:new Date()})},
 async geraetWeg(k,g){ablage.delete(k+'|'+g)},
 async berichteHeute(){return {eigene:ber.length,alle:ber.length}}, async berichteAnlegen(i,v,p,l){ber.push(...l)}, async aufraeumen(){}
};
  sp._ = { konten, sitz, ablage, ber };
  return sp;
}
