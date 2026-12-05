'use strict';
// Zadania (telefon). Zadania zapisują się w pamięci telefonu. „Wyślij do komputera” zapisuje plik
// *.zadania.txt (JSON), który przez Dysk Google trafia do panelu na komputerze. Nic nie idzie do żadnego serwera.
const WERSJA_APLIKACJI = 'zadania-v5';
const KLUCZ = 'zadania_tel_v1';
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
let edytowane = null;       // id edytowanego (jeszcze niewysłanego) zadania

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

// ---------- formularz i lista ----------
function czysc() {
  edytowane = null; alarmy = [];
  $('#nazwa').value = ''; $('#tresc').value = ''; 
  $('#tytulFormularza').textContent = 'Nowe zadanie'; $('#btnZapisz').textContent = 'Dodaj zadanie'; $('#btnAnuluj').hidden = true;
  rysujAlarmy();
}
$('#btnZapisz').onclick = () => {
  const nazwa = $('#nazwa').value.trim();
  if (!nazwa) { $('#nazwa').focus(); return toast('Wpisz nazwę zadania.', true); }
  const rekord = { nazwa, tresc: $('#tresc').value, alarmy: alarmy.map(a => ({ ...a })), autor: kto };
  if (edytowane) Object.assign(lista.find(z => z.id === edytowane), rekord);
  else lista.unshift({ id: nowyId(), ...rekord, utworzono: new Date().toISOString(), wyslano: null });
  zapisz(); toast(edytowane ? 'Zapisano zmiany.' : 'Dodano zadanie.'); czysc(); rysujListe();
};
$('#btnAnuluj').onclick = czysc;

function rysujListe() {
  const dw = lista.filter(z => !z.wyslano && !z.autor).length, dp = lista.filter(z => !z.wyslano && z.autor).length;
  $('#btnWyslij').textContent = dw ? `Wyślij do komputera (${dw})` : 'Wyślij do komputera';
  $('#btnWyslij').disabled = !dw;
  $('#btnWyslijPrac').hidden = !dp;
  $('#btnWyslijPrac').textContent = `Wyślij zadania pracowników (${dp})`;  $('#pusto').hidden = lista.length > 0;
  $('#btnUsunWyslane').hidden = !lista.some(z => z.wyslano);
  $('#lista').innerHTML = lista.map(z => `
    <div class="karta zadanie" data-id="${z.id}">
      <div class="nazwa">${esc(z.nazwa)}</div>
      ${z.autor ? `<div class="autor">Wstawił: ${esc(z.autor)}</div>` : ''}
      ${z.tresc ? `<div class="tresc">${esc(z.tresc)}</div>` : ''}
      ${(z.alarmy || []).map(a => `<div class="alarm">⏰ ${esc(opisAlarmu(a))}</div>`).join('')}
      <div class="stan ${z.wyslano ? 'wys' : 'do'}">${z.wyslano ? 'wysłane ' + esc(plData(z.wyslano.slice(0, 10))) : 'do wysłania'}</div>
      <div class="przyciski">
        ${z.wyslano ? '' : '<button class="link" data-edytuj>Edytuj</button>'}
        <button class="link usun" data-usun>Usuń</button>
      </div>
    </div>`).join('');
}
$('#lista').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const z = lista.find(x => x.id === b.closest('.zadanie').dataset.id); if (!z) return;
  if (b.dataset.usun !== undefined) {
    if (!confirm(`Usunąć zadanie „${z.nazwa}”?${z.wyslano ? '\n\nW panelu na komputerze zostanie.' : '\n\nNie zostało jeszcze wysłane do komputera.'}`)) return;
    lista = lista.filter(x => x.id !== z.id); zapisz(); if (edytowane === z.id) czysc(); rysujListe();
  } else if (b.dataset.edytuj !== undefined) {
    edytowane = z.id; kto = z.autor || ''; rysujKto(); alarmy = (z.alarmy || []).map(a => ({ ...a })).sort(sortuj);
    $('#nazwa').value = z.nazwa; $('#tresc').value = z.tresc || '';
    $('#tytulFormularza').textContent = 'Edycja zadania'; $('#btnZapisz').textContent = 'Zapisz zmiany'; $('#btnAnuluj').hidden = false;
    rysujAlarmy(); window.scrollTo({ top: 0, behavior: 'smooth' }); $('#nazwa').focus();
  }
});
$('#btnUsunWyslane').onclick = () => {
  const n = lista.filter(z => z.wyslano).length;
  if (!confirm(`Usunąć z telefonu ${n} wysłanych zadań?\n\nW panelu na komputerze zostają.`)) return;
  lista = lista.filter(z => !z.wyslano); zapisz(); rysujListe();
};

// ---------- wysyłanie ----------
async function wyslij(pracownicy) {
  const zadania = lista.filter(z => !z.wyslano && !!z.autor === pracownicy);
  if (!zadania.length) return;
  const teraz = new Date();
  const dane = { typ: 'zadania_telefon', wersja: 1, wyslano: teraz.toISOString(),
    zadania: zadania.map(z => ({ id: z.id, autor: z.autor || '', nazwa: z.nazwa, tresc: z.tresc, alarmy: z.alarmy || [], utworzono: z.utworzono })) };
  const nazwaPliku = `Zadania_${dzisiaj()}_${p2(teraz.getHours())}${p2(teraz.getMinutes())}${p2(teraz.getSeconds())}.zadania.txt`;
  const plik = new File([JSON.stringify(dane, null, 1)], nazwaPliku, { type: 'text/plain' });
  const oznacz = () => { const t = teraz.toISOString(); zadania.forEach(z => z.wyslano = t); zapisz(); rysujListe(); };
  try {
    if (navigator.canShare && navigator.canShare({ files: [plik] })) {
      await navigator.share({ files: [plik], title: 'Zadania (' + zadania.length + ')' });
      oznacz(); toast(`Wysłano. Zapisz plik w Dysku Google w folderze „${folderDocelowy(pracownicy)}”.`);
      return;
    }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');                    // bez udostępniania – zwykłe pobranie pliku
  a.href = URL.createObjectURL(plik); a.download = plik.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  oznacz(); toast('Zapisano plik ' + plik.name + ` (Pobrane). Przenieś go do folderu „${folderDocelowy(pracownicy)}” na Dysku Google.`);
}
const folderDocelowy = pracownicy => pracownicy ? 'Zadania_od_pracownikow' : 'Zadania_telefon';

// ---------- zadania zespołu (tylko na telefonie pracownika; plik robi panel w folderze udostępnionym pracownikom) ----------
const KLUCZ_ZESPOL = KLUCZ + '_zespol';
let zespol = (() => { try { return JSON.parse(localStorage.getItem(KLUCZ_ZESPOL) || 'null') || { wczytano: '', zadania: [] }; } catch (e) { return { wczytano: '', zadania: [] }; } })();
const normalizuj = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/\s+/g, ' ').trim();
function pokazZespol() {
  $('#zespolStan').textContent = zespol.wczytano ? `– wczytano ${plData(zespol.wczytano.slice(0, 10))}, zadań: ${zespol.zadania.length}` : '– jeszcze nie wczytano';
  $('#zespolLista').innerHTML = zespol.zadania.map(z =>
    `<div class="zadanie-zesp"><b>${esc(z.autor || '')}</b> ${esc(z.nazwa)}${z.tresc ? `<div class="tresc">${esc(z.tresc)}</div>` : ''}</div>`).join('')
    || (zespol.wczytano ? '<p class="info">Brak otwartych zadań zespołu.</p>' : '');
  sprawdzPodobne();
}
$('#btnZespol').onclick = () => $('#plikZespolu').click();
$('#plikZespolu').addEventListener('change', async e => {
  const plik = e.target.files[0]; e.target.value = ''; if (!plik) return;
  try {
    const d = JSON.parse(await plik.text());
    if (d.typ !== 'zadania_zespolu' || !Array.isArray(d.zadania)) throw new Error('to nie jest plik Zadania_zespolu.json');
    zespol = { wczytano: new Date().toISOString(), zadania: d.zadania.map(z => ({ autor: String(z.autor || ''), nazwa: String(z.nazwa || ''), tresc: String(z.tresc || '') })) };
    localStorage.setItem(KLUCZ_ZESPOL, JSON.stringify(zespol)); pokazZespol(); toast(`Wczytano zadań zespołu: ${zespol.zadania.length}`);
  } catch (err) { toast('Nie wczytano: ' + err.message, true); }
});
// ostrzeżenie o podobnym zadaniu (zespołu albo własnym), zanim się je doda
function sprawdzPodobne() {
  const n = normalizuj($('#nazwa').value), el = $('#podobne');
  // podobne: jedna nazwa zawiera drugą albo mają wspólne słowo (min. 4 litery, porównywane po 5 pierwszych znakach – „zawiasy”/„zawiasów”)
  const slowa = s => s.split(/[^a-z0-9]+/).filter(w => w.length >= 4).map(w => w.slice(0, 5));
  const jest = (a, b) => a && b && a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a) || slowa(a).some(w => slowa(b).includes(w)));
  const znalezione = n.length < 4 ? [] : [
    ...(zespol.zadania.filter(z => jest(n, normalizuj(z.nazwa))).map(z => `${z.autor ? '[' + z.autor + '] ' : ''}${z.nazwa}`)),
    ...lista.filter(z => z.id !== edytowane && jest(n, normalizuj(z.nazwa))).map(z => `${z.nazwa} (Twoje)`),
  ];
  el.hidden = !znalezione.length;
  el.textContent = znalezione.length ? 'Podobne zadanie już jest: ' + znalezione.slice(0, 3).join('; ') : '';
}
$('#nazwa').addEventListener('input', sprawdzPodobne);
$('#btnWyslij').onclick = () => wyslij(false);
$('#btnWyslijPrac').onclick = () => wyslij(true);

let zegarToast = null;
function toast(t, blad = false) {
  const el = $('#toast'); el.textContent = t; el.className = blad ? 'blad' : ''; el.hidden = false;
  clearTimeout(zegarToast); zegarToast = setTimeout(() => (el.hidden = true), blad ? 6000 : 3500);
}

// ---------- start ----------
rysujAlarmy(); rysujKto(); rysujListe(); pokazZespol();
$('#wersja').textContent = WERSJA_APLIKACJI;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

