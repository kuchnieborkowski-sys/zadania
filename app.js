'use strict';
// Zadania (telefon). Zadania zapisują się w pamięci telefonu. „Wyślij do komputera” zapisuje plik
// *.zadania.txt (JSON), który przez Dysk Google trafia do panelu na komputerze. Nic nie idzie do żadnego serwera.
const WERSJA_APLIKACJI = 'zadania-v17';
const KLUCZ = 'zadania_tel_v1';
// adres odbiornika (Google Apps Script) i tajny ciąg – po ich wpisaniu „Wyślij” wysyła zadanie prosto na komputer
const ADRES_ODBIORU = 'https://script.google.com/macros/s/AKfycbyFdB81jy-kMpj9o5M3HKWncvkgL87MD2BFMMLCFLmZBzqdwfdRC6qfd5-4MEGmoWKAeQ/exec';
const KLUCZ_ODBIORU = 'kb7Q2xV9mT4pLc';
const $ = s => document.querySelector(s);

const DNI_TYGODNIA = ['', 'poniedziałek', 'wtorek', 'środę', 'czwartek', 'piątek', 'sobotę', 'niedzielę'];
const MIESIACE = ['', 'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const p2 = n => String(n).padStart(2, '0');
const dzisiaj = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const plData = s => s.split('-').reverse().join('.');
function plusMiesiecy(iso, n) {                       // 31 stycznia + 1 mies. = koniec lutego
  const [r, m, d] = iso.split('-').map(Number);
  const cel = new Date(r, m - 1 + n, 1);
  const ostatni = new Date(cel.getFullYear(), cel.getMonth() + 1, 0).getDate();
  return `${cel.getFullYear()}-${p2(cel.getMonth() + 1)}-${p2(Math.min(d, ostatni))}`;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nowyId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- dane ----------
function wczytaj() { try { return JSON.parse(localStorage.getItem(KLUCZ) || '[]'); } catch (e) { return []; } }
let lista = wczytaj();
function zapisz() {
  try { localStorage.setItem(KLUCZ, JSON.stringify(lista)); }
  catch (e) { toast('Nie można zapisać w pamięci telefonu: ' + e.message, true); }
}

// ---------- alarmy (ten sam format co w panelu) ----------
// jednorazowy {data} · okres {co, start} · miesiac {dzien} · tydzien {dzien 1-7} · rok {miesiac, dzien}
const cykliczny = a => !!a.typ && a.typ !== 'jednorazowy';
function opisAlarmu(a) {
  if (!cykliczny(a)) return plData(a.data);
  if (a.typ === 'dni') return `co ${a.co === 1 ? 'dzień' : a.co + ' dni'}, od ${plData(a.start)}`;
  if (a.typ === 'okres') return `co ${{ 1: 'miesiąc', 3: '3 mies.', 6: '6 mies.', 12: 'rok', 24: '2 lata' }[a.co] || a.co + ' mies.'}, od ${plData(a.start)}`;
  if (a.typ === 'miesiac') return `co miesiąc, ${a.dzien}. dnia`;
  if (a.typ === 'rok') return `co rok, ${a.dzien} ${MIESIACE[a.miesiac]}`;
  return `co tydzień, w ${DNI_TYGODNIA[a.dzien]}`;
}
const klucz = a => cykliczny(a) ? [a.typ, a.co || '', a.start || '', a.miesiac || '', a.dzien || ''].join('|') : 'j|' + a.data;
function sortuj(a, b) {
  return (cykliczny(a) - cykliczny(b)) || (cykliczny(a)
    ? a.typ.localeCompare(b.typ) || (a.miesiac || 0) - (b.miesiac || 0) || (a.dzien || 0) - (b.dzien || 0) || (a.co || 0) - (b.co || 0) || String(a.start || '').localeCompare(String(b.start || ''))
    : a.data.localeCompare(b.data));
}

let kto = localStorage.getItem(KLUCZ + '_kto') || '';   // zaznaczona osoba (pusto = szef)
let alarmy = [];            // alarmy zadania w formularzu
let rodzaj = '';            // Zamówić / Zrobić / Inne

function dodajAlarm(a) {
  if (alarmy.some(x => klucz(x) === klucz(a))) { toast('Taki alarm już jest.'); return; }
  alarmy.push(a); alarmy.sort(sortuj); rysujAlarmy();
}
function rysujAlarmy() {
  document.querySelectorAll('#szybkieDni button[data-dni]').forEach(b => b.classList.toggle('akt', alarmy.some(a => a.typ === 'dni' && a.co === +b.dataset.dni)));
  $('#alarmyLista').innerHTML = alarmy.map((a, i) =>
    `<span class="znacznik">${cykliczny(a) ? '↻ ' : ''}${esc(opisAlarmu(a))}<button type="button" data-x="${i}" aria-label="Usuń alarm">×</button></span>`).join('');
}
// alarm: tylko „co 1 dzień” albo „co 3 dni” (od dziś); drugi dotyk tego samego – usuwa
$('#szybkieDni').addEventListener('click', e => {
  const b = e.target.closest('button[data-dni]'); if (!b) return;
  const co = +b.dataset.dni;
  alarmy = (alarmy.length === 1 && alarmy[0].typ === 'dni' && alarmy[0].co === co) ? [] : [{ typ: 'dni', co, start: dzisiaj() }];
  rysujAlarmy();
});function rysujKto() { document.querySelectorAll('#osoby button').forEach(b => b.classList.toggle('akt', b.dataset.osoba === kto)); }
$('#osoby').addEventListener('click', e => {
  const b = e.target.closest('button[data-osoba]'); if (!b) return;
  kto = kto === b.dataset.osoba ? '' : b.dataset.osoba;
  localStorage.setItem(KLUCZ + '_kto', kto); rysujKto();
});
$('#alarmyLista').addEventListener('click', e => {
  const b = e.target.closest('[data-x]'); if (!b) return;
  alarmy.splice(+b.dataset.x, 1); rysujAlarmy();
});

// ---------- formularz: rodzaj + treść + alarm + kto → Wyślij ----------
function rysujRodzaj() { document.querySelectorAll('#rodzaje button').forEach(b => b.classList.toggle('akt', b.dataset.rodzaj === rodzaj)); }
$('#rodzaje').addEventListener('click', e => {
  const b = e.target.closest('button[data-rodzaj]'); if (!b) return;
  rodzaj = rodzaj === b.dataset.rodzaj ? '' : b.dataset.rodzaj; rysujRodzaj();
});
function czysc() {
  alarmy = []; rodzaj = ''; $('#tresc').value = '';
  rysujAlarmy(); rysujRodzaj(); sprawdzPodobne();
}
// nazwa zadania w panelu: „Zamówić – pierwsza linijka treści”
function zloz(r, tresc) {
  const pierwsza = tresc.split(/\r?\n/)[0].trim().slice(0, 60);
  return r === 'Inne' ? pierwsza : `${r} – ${pierwsza}`;
}
let wysyla = false;                   // blokada podwójnego dotknięcia + natychmiastowa informacja, że wysyłanie trwa
function wysylanie(wl, przycisk) {
  wysyla = wl;
  const b = przycisk || $('#btnZapisz');
  if (wl) { b.dataset.tekst = b.textContent; b.textContent = 'Wysyłam…'; b.disabled = true; toast('Wysyłam… (to może potrwać kilka sekund)', false, 60000); }
  else { b.textContent = b.dataset.tekst || b.textContent; b.disabled = false; }
}
$('#btnZapisz').onclick = async () => {
  if (wysyla) return;
  const tresc = $('#tresc').value.trim();
  if (!rodzaj) return toast('Wybierz: Zamówić, Zrobić albo Inne.', true);
  if (!tresc) { $('#tresc').focus(); return toast('Wpisz treść zadania.', true); }
  const z = { id: nowyId(), nazwa: zloz(rodzaj, tresc), tresc, alarmy: alarmy.map(a => ({ ...a })), autor: kto, utworzono: new Date().toISOString(), wyslano: null };
  wysylanie(true);
  let w; try { w = await wyslij(z); } finally { wysylanie(false); }          // true = wysłane, 'blad' = brak sieci (ląduje w Niewysłane), false = anulowano
  if (w) { lista.unshift(z); zapisz(); czysc(); rysujListe(); }
};

function kartaZadania(z) {
  return `
    <div class="karta zadanie" data-id="${z.id}">
      <div class="nazwa">${esc(z.nazwa)}</div>
      ${z.autor ? `<div class="autor">Wstawił: ${esc(z.autor)}</div>` : ''}
      ${z.tresc ? `<div class="tresc">${esc(z.tresc)}</div>` : ''}
      ${(z.alarmy || []).map(a => `<div class="alarm">⏰ ${esc(opisAlarmu(a))}</div>`).join('')}
      ${z.zrealizowano ? '<div class="zrobione">✔ Zrealizowane</div>' : ''}
      <div class="stan ${z.wyslano ? 'wys' : 'do'}">${z.wyslano ? 'wysłane ' + esc(plData(z.wyslano.slice(0, 10))) : 'niewysłane'}</div>
      ${z.wyslano ? '' : '<div class="przyciski"><button class="link usun" data-usun>Usuń</button><button class="link" data-wyslij>Wyślij</button></div>'}
    </div>`;
}
function rysujListe() {
  const wys = lista.filter(z => z.wyslano), nie = lista.filter(z => !z.wyslano);
  $('#naglWyslane').hidden = !wys.length; $('#pusto').hidden = true;                 // puste sekcje się nie pokazują
  $('#naglNiewyslane').hidden = !nie.length; $('#pustoNie').hidden = true;
  $('#btnUsunWyslane').hidden = !wys.length;
  $('#btnUsunZrobione').hidden = !wys.some(z => z.zrealizowano);
  $('#lista').innerHTML = wys.map(kartaZadania).join('');
  $('#listaNie').innerHTML = nie.map(kartaZadania).join('');
}document.addEventListener('click', async e => {
  const del = e.target.closest('button[data-usun]');
  if (del) {
    const zz = lista.find(x => x.id === del.closest('.zadanie').dataset.id);
    if (zz && !zz.wyslano && confirm('Usunąć niewysłane zadanie?\n\n' + zz.nazwa)) { lista = lista.filter(x => x.id !== zz.id); zapisz(); rysujListe(); }
    return;
  }
  const b =e.target.closest('button[data-wyslij]'); if (!b) return;
  const z = lista.find(x => x.id === b.closest('.zadanie').dataset.id);
  if (!z || wysyla) return;
  wysylanie(true, b);
  let w; try { w = await wyslij(z); } finally { wysylanie(false, b); }
  if (w === true) { zapisz(); rysujListe(); }
});
$('#btnStatusy').onclick = () => odswiezStatusy(true);
$('#btnUsunWyslane').onclick = () => {
  const n = lista.filter(z => z.wyslano).length;
  if (!confirm(`Usunąć z telefonu listę ${n} wysłanych zadań?\n\nW panelu na komputerze zostają.`)) return;
  zapiszUkryte([...wczytajUkryte(), ...lista.filter(z => z.wyslano).map(z => z.id)]);   // żeby synchronizacja ich nie przywróciła
  lista = lista.filter(z => !z.wyslano); zapisz(); rysujListe();
};
$('#btnUsunZrobione').onclick = () => {
  const zr = lista.filter(z => z.wyslano && z.zrealizowano);
  if (!zr.length || !confirm(`Usunąć z telefonu zrealizowane zadania (${zr.length})?\n\nNiezrealizowane zostają.`)) return;
  const ids = new Set(zr.map(z => z.id));
  zapiszUkryte([...wczytajUkryte(), ...ids]);
  lista = lista.filter(z => !ids.has(z.id)); zapisz(); rysujListe();
};
function wczytajUkryte() { try { return JSON.parse(localStorage.getItem(KLUCZ + '_ukryte') || '[]'); } catch (e) { return []; } }
function zapiszUkryte(a) { try { localStorage.setItem(KLUCZ + '_ukryte', JSON.stringify([...new Set(a)].slice(-1000))); } catch (e) {} }

// ---------- wysyłanie jednego zadania ----------
const PRYWATNE = ['Przemek'];
async function wyslij(z) {
  const teraz = new Date();
  const prywatne = PRYWATNE.includes(z.autor);           // bez autora -> nieudostępniany folder; panel nie daje ich do synchronizacji
  const dane = { typ: 'zadania_telefon', wersja: 1, wyslano: teraz.toISOString(),
    zadania: [{ id: z.id, autor: prywatne ? '' : (z.autor || ''), nazwa: (prywatne ? `[${z.autor}] ` : '') + z.nazwa, tresc: z.tresc, alarmy: z.alarmy || [], utworzono: z.utworzono }] };
  const nazwaPliku = `Zadania_${dzisiaj()}_${p2(teraz.getHours())}${p2(teraz.getMinutes())}${p2(teraz.getSeconds())}.zadania.txt`;
  const plik = new File([JSON.stringify(dane, null, 1)], nazwaPliku, { type: 'text/plain' });
  const gotowe = () => { z.wyslano = teraz.toISOString(); };
  const folder = z.autor && !prywatne ? 'Zadania_od_pracownikow' : 'Zadania_telefon';
  if (ADRES_ODBIORU) {                                       // automatycznie na Dysk Google szefa (panel sam importuje)
    try {
      // v17: odpowiedź serwera jest czytana – „wysłane” dopiero po „ok” (wcześniej także po odmowie)
      const odp = (await (await fetch(ADRES_ODBIORU, { method: 'POST', body: JSON.stringify({ ...dane, apka: 17, klucz: Haslo.daj() || KLUCZ_ODBIORU }) })).text()).trim();
      if (odp === 'zly klucz') { Haslo.okno(); toast('Potrzebne hasło. Zadanie czeka w Niewysłane.', true); return 'blad'; }
      if (odp !== 'ok') { toast('Serwer nie przyjął zadania. Czeka w Niewysłane.', true); return 'blad'; }
      gotowe(); toast('Wysłano. Na komputerze pojawi się w ciągu kilku minut.');
      return true;
    } catch (e) { toast('Nie udało się wysłać (brak internetu?). Zadanie czeka w Niewysłane.', true); return 'blad'; }
  }
  try {
    if (navigator.canShare && navigator.canShare({ files: [plik] })) {
      await navigator.share({ files: [plik], title: z.nazwa });
      gotowe(); toast(`Wysłano. Zapisz plik na Dysku Google w folderze „${folder}”.`);
      return true;
    }
  } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a');                    // bez udostępniania – zwykłe pobranie pliku
  a.href = URL.createObjectURL(plik); a.download = plik.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  gotowe(); toast('Zapisano plik ' + plik.name + ` (Pobrane). Przenieś go do folderu „${folder}” na Dysku Google.`);
  return true;
}

// ---------- statusy: co szef już zrealizował (panel zapisuje Statusy_zadan.json, skrypt Google go oddaje) ----------
async function odswiezStatusy(glosno) {
  if (!ADRES_ODBIORU || !navigator.onLine) return;
  try {
    const r = await fetch(`${ADRES_ODBIORU}?klucz=${encodeURIComponent(Haslo.daj() || KLUCZ_ODBIORU)}`, { cache: 'no-store' });
    const d = await r.json();
    if (d.blad === 'klucz') Haslo.okno();
    if (!Array.isArray(d.zrealizowane)) throw new Error('zła odpowiedź');
    const zrob = new Set(d.zrealizowane); let zmiana = 0;
    lista.forEach(z => { const w = zrob.has(z.id); if (!!z.zrealizowano !== w) { z.zrealizowano = w; zmiana++; } });
    // synchronizacja: zadania wysłane z innych urządzeń (panel publikuje listę w tym samym pliku)
    if (Array.isArray(d.zadania)) {
      const ukryte = new Set(wczytajUkryte()), mam = new Set(lista.map(z => z.id));
      d.zadania.forEach(r => {
        if (!r || !r.id || mam.has(r.id) || ukryte.has(r.id)) return;
        lista.push({ id: r.id, nazwa: String(r.nazwa || ''), tresc: String(r.tresc || ''), alarmy: Array.isArray(r.alarmy) ? r.alarmy : [],
          autor: r.autor || '', utworzono: '', wyslano: new Date().toISOString(), zrealizowano: r.status === 'zrealizowane', zdalne: true });
        zmiana++;
      });
    }
    if (zmiana) { zapisz(); rysujListe(); }
    if (glosno) toast(zmiana ? `Zaktualizowano statusy: ${zmiana}` : 'Statusy aktualne.');
  } catch (e) { if (glosno) toast('Nie udało się sprawdzić statusów.', true); }
}
// automatyczne wysyłanie zaległych (niewysłanych) zadań, gdy wróci internet
let wysylaZalegle = false;
async function wyslijZalegle() {
  if (wysylaZalegle || wysyla || !ADRES_ODBIORU || !navigator.onLine) return;
  const nie = lista.filter(z => !z.wyslano);
  if (!nie.length) return;
  wysylaZalegle = true;
  try {
    let n = 0;
    for (const z of nie) { if (await wyslij(z) !== true) break; n++; zapisz(); }
    if (n) { rysujListe(); toast(`Wysłano zaległe zadania: ${n}`); }
  } finally { wysylaZalegle = false; }
}
async function odswiez() { await wyslijZalegle(); await odswiezStatusy(false); }
window.addEventListener('online', odswiez);
document.addEventListener('visibilitychange', () => { if (!document.hidden) odswiez(); });
setInterval(() => { if (!document.hidden) odswiez(); }, 5 * 60000);

// ---------- ostrzeżenie o podobnych zadaniach ----------
const normalizuj = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/\s+/g, ' ').trim();
function sprawdzPodobne() {
  const n = normalizuj($('#tresc').value.split(/\r?\n/)[0]), el = $('#podobne');
  // podobne: jedna treść zawiera drugą albo mają wspólne słowo (min. 4 litery, po 5 pierwszych znakach)
  const slowa = s => s.split(/[^a-z0-9]+/).filter(w => w.length >= 4).map(w => w.slice(0, 5));
  const jest = (a, b) => a && b && a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a) || slowa(a).some(w => slowa(b).includes(w)));
  const znalezione = n.length < 4 ? [] : lista.filter(z => jest(n, normalizuj((z.tresc || '').split(/\r?\n/)[0]))).map(z => z.nazwa);
  el.hidden = !znalezione.length;
  el.textContent = znalezione.length ? 'Podobne zadanie już wysłano: ' + znalezione.slice(0, 3).join('; ') : '';
}
$('#tresc').addEventListener('input', sprawdzPodobne);
let zegarToast = null;
function toast(t, blad = false, ms = 0) {
  const el = $('#toast'); el.textContent = t; el.className = blad ? 'blad' : ''; el.hidden = false;
  clearTimeout(zegarToast); zegarToast = setTimeout(() => (el.hidden = true), ms || (blad ? 6000 : 3500));
}

// ---------- start ----------
rysujAlarmy(); rysujKto(); rysujRodzaj(); rysujListe(); odswiez();
$('#wersja').textContent = WERSJA_APLIKACJI;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

