// Packlisten: Oberfläche. Logik in logik.js. Eine Liste öffnet sich über #<id>.
(function () {
  'use strict';
  const P = window.PackLogik;
  const KEY = P.KEY;
  const FAMILIE = ['Matthias', 'Maike', 'Benno', 'Tilda'];

  const $ = sel => document.querySelector(sel);
  const el = (tag, attrs = {}, ...kinder) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    kinder.flat().forEach(c => c != null && e.append(c));
    return e;
  };
  const HAKEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 12.5 4.2 4.2 8.8-9.4"/></svg>';

  let daten = Familie.laden(KEY, null);
  if (!P.gueltig(daten)) { daten = P.neu(); Familie.speichern(KEY, daten); }
  let bearbeiten = false;
  let werNeu = '';

  const speichern = () => Familie.speichern(KEY, daten);
  const aktuelleId = () => decodeURIComponent(location.hash.slice(1));
  const aktuelle = () => daten.listen.find(l => l.id === aktuelleId()) || null;

  // Namen aus den Einstellungen, sonst die Familie. Dazu jeder Name, der in einer Liste vorkommt.
  function personen() {
    const namen = (Familie.personen() || []).map(p => p.name).filter(Boolean);
    const basis = namen.length ? namen : FAMILIE;
    const extra = daten.listen.flatMap(l => [l.fuer, ...l.punkte.map(p => p.wer)]).filter(w => w && !basis.includes(w));
    return [...new Set(basis.concat(extra))];
  }

  function standText(s) {
    if (!s.gesamt) return 'Noch leer';
    if (s.fertig) return 'Alles gepackt ✓';
    return s.angefangen ? `${s.gepackt} von ${s.gesamt} gepackt` : `${s.gesamt} Sachen`;
  }

  // ---------- Übersicht ----------
  function zeigeUebersicht() {
    document.title = 'Packlisten · Familie';
    $('#titel').textContent = 'Packlisten';
    $('#zurueck').href = '../index.html';
    $('#zurueck').setAttribute('aria-label', 'Zur Startseite');
    $('#bearbeiten').hidden = true;
    $('#uebersicht').hidden = false;
    $('#liste').hidden = true;
    const karten = daten.listen.map(l => {
      const s = P.stand(l);
      return el('button', {
        class: 'karte liste-karte' + (s.fertig ? ' fertig' : ''), type: 'button',
        'aria-label': `${l.name}${l.fuer ? ' für ' + l.fuer : ''}: ${standText(s)}`,
        onclick: () => { location.hash = encodeURIComponent(l.id); }
      },
        el('span', { class: 'ik', 'aria-hidden': 'true', text: s.fertig ? '✓' : (l.name.trim()[0] || '?').toUpperCase() }),
        el('span', { class: 'mitte' },
          el('strong', { text: l.name }),
          el('small', { text: (l.fuer ? l.fuer + ' · ' : '') + standText(s) }),
          s.angefangen ? el('span', { class: 'balken' }, el('span', { style: `width:${Math.round(100 * s.gepackt / s.gesamt)}%` })) : null),
        el('span', { class: 'pfeil', 'aria-hidden': 'true', text: '›' }));
    });
    $('#listen').replaceChildren(...(karten.length ? karten : [el('p', { class: 'karte leise', text: 'Noch keine Packliste. Leg unten eine an.' })]));
  }

  // ---------- Eine Liste ----------
  function zeigeListe(l) {
    document.title = l.name + ' · Packlisten';
    $('#titel').textContent = l.name;
    $('#zurueck').href = '#';
    $('#zurueck').setAttribute('aria-label', 'Zu allen Packlisten');
    $('#bearbeiten').hidden = false;
    $('#bearbeiten').textContent = bearbeiten ? 'Fertig' : 'Bearbeiten';
    $('#bearbeiten').setAttribute('aria-pressed', String(bearbeiten));
    $('#uebersicht').hidden = true;
    $('#liste').hidden = false;
    $('#liste').classList.toggle('bearbeiten', bearbeiten);

    const s = P.stand(l);
    $('.stand-karte').classList.toggle('fertig', s.fertig);
    $('#stand-text').textContent = standText(s);
    $('#balken').style.width = s.gesamt ? Math.round(100 * s.gepackt / s.gesamt) + '%' : '0';
    $('#fuer-chip').hidden = !l.fuer;
    $('#fuer-chip').textContent = l.fuer ? 'für ' + l.fuer : '';
    $('#zuruecksetzen').disabled = !s.angefangen;
    $('.stand-knoepfe').hidden = bearbeiten;

    const gruppen = P.gruppen(l, personen());
    const mehrere = gruppen.length > 1 || (gruppen[0] && gruppen[0].wer);
    const karten = gruppen.map(g => el('div', { class: 'karte gruppe' },
      mehrere ? el('h3', { text: g.wer || 'Für alle' }) : null,
      g.punkte.map(p => {
        const an = P.istGepackt(l, p.id);
        const info = an && l.gepackt[p.id].wer && l.gepackt[p.id].wer !== Familie.ich() ? l.gepackt[p.id].wer : '';
        if (bearbeiten) {
          return el('div', { class: 'punkt' },
            el('span', { class: 'text', text: p.text }),
            el('button', { class: 'weg', type: 'button', 'aria-label': p.text + ' entfernen', text: '✕', onclick: () => { P.punktEntfernen(l, p.id); speichern(); zeige(); } }));
        }
        return el('button', {
          class: 'punkt' + (an ? ' gepackt' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(an),
          onclick: () => { P.umschalten(l, p.id, Familie.ich()); speichern(); zeige(); if (P.stand(l).fertig) hinweis('Alles gepackt. Gute Fahrt!'); }
        },
          el('span', { class: 'haken', html: HAKEN }),
          el('span', { class: 'text', text: p.text }),
          info ? el('small', { text: info }) : null);
      })));
    $('#gruppen').replaceChildren(...(karten.length ? karten
      : [el('div', { class: 'karte leer', text: bearbeiten ? 'Noch nichts drauf. Unten eintragen.' : 'Noch nichts drauf. Tipp oben auf „Bearbeiten“.' })]));

    // Bearbeiten: neue Sachen, Name, für wen
    $('#punkt-form').hidden = !bearbeiten;
    $('#liste-einstellungen').hidden = !bearbeiten;
    if (bearbeiten) {
      const namen = [''].concat(personen());
      if (!namen.includes(werNeu)) werNeu = '';
      $('#punkt-wer').replaceChildren(...namen.map(n => el('button', {
        class: 'wer', type: 'button', role: 'radio', 'aria-checked': String(n === werNeu), text: n || 'Für alle',
        onclick: () => { werNeu = n; zeige(); }
      })));
      if (document.activeElement !== $('#liste-name')) $('#liste-name').value = l.name;
      fuerAuswahl($('#liste-fuer'), l.fuer);
    }
  }

  function fuerAuswahl(select, wert) {
    select.replaceChildren(...[''].concat(personen()).map(n => el('option', { value: n, text: n || 'Familie (alle)', selected: n === (wert || '') })));
  }

  function zeige() {
    const l = aktuelle();
    if (location.hash.length > 1 && !l) { history.replaceState(null, '', location.pathname); }
    if (l) zeigeListe(l); else { bearbeiten = false; zeigeUebersicht(); }
  }

  // ---------- Aktionen ----------
  $('#bearbeiten').addEventListener('click', () => { bearbeiten = !bearbeiten; zeige(); if (bearbeiten) $('#punkt-form').text.focus({ preventScroll: true }); });
  $('#zurueck').addEventListener('click', e => {
    if (!aktuelle()) return;
    e.preventDefault();
    bearbeiten = false;
    history.replaceState(null, '', location.pathname);
    zeige();
    window.scrollTo(0, 0);
  });

  $('#zuruecksetzen').addEventListener('click', () => {
    const l = aktuelle(); if (!l) return;
    const vorher = P.zuruecksetzen(l);
    speichern(); zeige();
    hinweis('Alles wieder offen', 'Rückgängig', () => {
      const x = daten.listen.find(y => y.id === l.id); if (!x) return;
      x.gepackt = Object.assign({}, vorher, x.gepackt); speichern(); zeige();
    });
  });

  $('#teilen').addEventListener('click', async () => {
    const l = aktuelle(); if (!l) return;
    const text = P.alsText(l, personen());
    try {
      if (navigator.share) { await navigator.share({ title: l.name, text }); return; }
      await navigator.clipboard.writeText(text); hinweis('Offene Sachen kopiert');
    } catch (e) { /* abgebrochen */ }
  });

  $('#punkt-form').addEventListener('submit', e => {
    e.preventDefault();
    const l = aktuelle(); if (!l) return;
    const feld = e.target.text;
    // Mehrere auf einmal: "Brille, Buch, Ladekabel"
    feld.value.split(/[,\n]/).forEach(t => P.punktHinzufuegen(l, t, werNeu, 'p-' + Familie.id()));
    feld.value = '';
    speichern(); zeige();
    feld.focus({ preventScroll: true });
  });

  $('#liste-name').addEventListener('change', e => {
    const l = aktuelle(); if (!l || !e.target.value.trim()) return;
    l.name = e.target.value.trim(); speichern(); zeige();
  });
  $('#liste-fuer').addEventListener('change', e => { const l = aktuelle(); if (!l) return; l.fuer = e.target.value; speichern(); zeige(); });

  $('#liste-loeschen').addEventListener('click', () => {
    const l = aktuelle(); if (!l) return;
    if (!confirm(`Packliste „${l.name}“ löschen? Auch auf den anderen Handys.`)) return;
    daten.listen = daten.listen.filter(x => x.id !== l.id);
    speichern();
    bearbeiten = false;
    history.replaceState(null, '', location.pathname);
    zeige();
  });

  // Neue Liste (leer oder als Kopie)
  const form = $('#neu-form');
  function neuOeffnen(vorlage) {
    form.reset();
    if (vorlage) form.name.value = vorlage.name + ' (Kopie)';
    fuerAuswahl(form.fuer, vorlage ? vorlage.fuer : '');
    form.vorlage.replaceChildren(el('option', { value: '', text: 'Leer' }),
      ...daten.listen.map(l => el('option', { value: l.id, text: 'Kopie von ' + l.name, selected: vorlage && vorlage.id === l.id })));
    $('#neu-dialog').showModal();
  }
  $('#neu').addEventListener('click', () => neuOeffnen(null));
  $('#kopie').addEventListener('click', () => neuOeffnen(aktuelle()));
  $('#neu-dialog').addEventListener('close', () => {
    if ($('#neu-dialog').returnValue !== 'anlegen' || !form.name.value.trim()) return;
    const vorlage = daten.listen.find(l => l.id === form.vorlage.value) || null;
    const l = P.neueListe(form.name.value, form.fuer.value, vorlage, () => 'p-' + Familie.id());
    daten.listen.push(l);
    speichern();
    bearbeiten = !l.punkte.length;
    location.hash = encodeURIComponent(l.id);
  });

  window.addEventListener('hashchange', () => { zeige(); window.scrollTo(0, 0); });
  // Neue Daten von einem anderen Handy: neu zeichnen (nicht mitten im Tippen).
  window.addEventListener('familie:aktualisiert', e => {
    const key = e.detail && e.detail.key;
    if (key && key !== KEY) return;
    const neu = Familie.laden(KEY, null);
    if (P.gueltig(neu)) daten = neu;
    if (!$('#neu-dialog').open && !(bearbeiten && document.activeElement && document.activeElement.matches('input, select'))) zeige();
  });
  window.addEventListener('pageshow', () => zeige());

  let hinweisZeit;
  function hinweis(text, knopf, aktion) {
    document.querySelectorAll('.hinweis').forEach(h => h.remove());
    clearTimeout(hinweisZeit);
    const h = el('div', { class: 'hinweis', role: 'status' }, el('span', { text }),
      knopf ? el('button', { type: 'button', text: knopf, onclick: () => { h.remove(); aktion(); } }) : null);
    document.body.append(h);
    hinweisZeit = setTimeout(() => h.remove(), knopf ? 6000 : 2500);
  }

  zeige();
})();
