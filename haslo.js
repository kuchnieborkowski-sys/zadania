/* Haslo Zadan (v17, 2026-12-25, wlasciciel): wpisywane albo skanowane raz na urzadzeniu, zapisane tylko w nim.
   W kodzie i w repozytorium hasla NIE ma - prawdziwe jest w Google (Wlasciwosci skryptu, HASLO). */
const Haslo=(function(){
const K='zadania_haslo',daj=()=>{try{return localStorage.getItem(K)||'';}catch(e){return '';}};
/* kod QR z kartki = adres aplikacji + #h=<haslo> (dziala: aparat w oknie hasla, zwykly aparat telefonu, czytnik Zebra) */
const wyc=t=>{t=String(t).trim();const m=/#h=(.+)$/.exec(t);try{return m?decodeURIComponent(m[1]):t;}catch(e){return t;}};
let pozniej=0;
/* sprawdza haslo na serwerze; '' = dobre i zapisane, inaczej tekst bledu */
async function sprawdz(h){try{const d=await (await fetch(ADRES_ODBIORU+'?klucz='+encodeURIComponent(h),{cache:'no-store'})).json();
 if(d.blad==='klucz')return 'To nie to hasło.';
 if(!Array.isArray(d.zrealizowane))return 'Serwer nie odpowiedział poprawnie. Spróbuj za chwilę.';
 localStorage.setItem(K,h);return '';}catch(x){return 'Brak połączenia. Spróbuj za chwilę.';}}
/* aplikacja otwarta z kodu QR zwyklym aparatem: haslo od razu znika z adresu i historii */
if(/^#h=./.test(location.hash)){const h=wyc(location.hash);history.replaceState(null,'',location.pathname+location.search);
 const go=async()=>{const b=await sprawdz(h);if(!b)location.reload();else{pozniej=0;okno(b);}};
 addEventListener('load',go);}
function okno(blad){
 const juz=document.querySelector('#hasloO [role=alert]');if(juz){if(blad)juz.textContent=blad;return;}
 if(Date.now()<pozniej||!document.body)return;
 const d=document.createElement('div');d.id='hasloO';
 d.style.cssText='position:fixed;inset:0;z-index:9990;background:rgba(40,30,20,.55);display:flex;align-items:center;justify-content:center;padding:16px;font:16px Segoe UI,Roboto,Arial,sans-serif;color:#2e2419';
 d.innerHTML='<form style="background:#fff;border-radius:14px;padding:20px;width:100%;max-width:340px;box-sizing:border-box;box-shadow:0 6px 24px rgba(0,0,0,.3)">'
  +'<b style="font-size:19px">Hasło Zadań</b><p style="margin:8px 0 12px;line-height:1.4">Wpisz je raz na tym urządzeniu. Zadania, które czekają, wyślą się potem same.</p>'
  +'<input type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" aria-label="Hasło" style="width:100%;box-sizing:border-box;font-size:18px;padding:11px;border:1px solid #c4b5a2;border-radius:8px;background:#fff;color:#2e2419">'
  +'<button type="button" style="display:none;width:100%;font-size:16px;font-weight:700;padding:12px;margin-top:10px;border-radius:8px;border:1px solid #8a5a2b;background:#f1e6d8;color:#6e4520">Skanuj kod QR aparatem</button><video playsinline muted style="display:none;width:100%;border-radius:8px;margin-top:10px;background:#000"></video>'
  +'<label style="display:block;margin:10px 0;font-size:14px"><input type="checkbox" style="display:inline-block;width:auto;margin:0 4px 0 0;vertical-align:middle"> pokaż hasło</label>'
  +'<div role="alert" style="min-height:20px;color:#8c1d1d;font-weight:600;font-size:14px"></div>'
  +'<div style="display:flex;gap:8px;margin-top:8px"><button type="button" style="flex:1;font-size:16px;padding:11px;border-radius:8px;border:1px solid #c4b5a2;background:#fff;color:#2e2419">Później</button>'
  +'<button type="submit" style="flex:1;font-size:16px;font-weight:700;padding:11px;border-radius:8px;border:0;background:#8a5a2b;color:#fff">Zapisz</button></div></form>';
 const f=d.querySelector('form'),[i,c]=f.querySelectorAll('input'),[q,p,z]=f.querySelectorAll('button'),v=f.querySelector('video'),b=f.querySelector('[role=alert]');
 ['click','keydown','keyup','pointerdown','touchstart','wheel'].forEach(e=>d.addEventListener(e,x=>x.stopPropagation()));
 c.onchange=()=>{i.type=c.checked?'text':'password';};
 let str=null;const stop=()=>{if(str)str.getTracks().forEach(x=>x.stop());str=null;v.style.display='none';q.textContent='Skanuj kod QR aparatem';};
 if(blad)b.textContent=blad;
 if(window.BarcodeDetector&&navigator.mediaDevices)BarcodeDetector.getSupportedFormats().then(L=>{if(L.includes('qr_code'))q.style.display='block';}).catch(()=>{});
 q.onclick=async()=>{if(str)return stop();b.textContent='';
  try{str=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});}catch(x){b.textContent='Nie ma zgody na aparat. Zezwól na aparat albo wpisz hasło.';return;}
  if(!d.isConnected)return stop();
  v.srcObject=str;v.style.display='block';q.textContent='Zatrzymaj aparat';try{await v.play();}catch(x){}
  const det=new BarcodeDetector({formats:['qr_code']});
  while(str){try{const k=await det.detect(v);if(str&&k.length){stop();i.value=wyc(k[0].rawValue);if(navigator.vibrate)navigator.vibrate(60);f.requestSubmit();return;}}catch(x){}await new Promise(r=>setTimeout(r,250));}};
 p.onclick=()=>{stop();pozniej=Date.now()+300000;d.remove();};
 f.onsubmit=async e=>{e.preventDefault();const h=wyc(i.value);if(!h||z.disabled)return;z.disabled=true;b.textContent='Sprawdzam…';
  const w=await sprawdz(h);if(!w){stop();location.reload();return;}
  b.textContent=w;z.disabled=false;};
 document.body.appendChild(d);}
return {daj:daj,okno:okno};
})();
