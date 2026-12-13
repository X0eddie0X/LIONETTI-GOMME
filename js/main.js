(function () {
  'use strict';

  // Indirizzo che riceve le prenotazioni (POST, JSON). Finché è vuoto il modulo
  // non finge l'invio: avvisa il cliente di telefonare.
  var BOOKING_ENDPOINT = '';

  var LOAD = { 82: 475, 84: 500, 86: 530, 88: 560, 91: 615, 94: 670, 97: 730, 100: 800 }; // kg
  var SPEED = { T: 190, H: 210, V: 240, W: 270, Y: 300 }; // km/h
  var SERVICES = ['Cambio gomme stagionale', 'Gomme nuove', 'Riparazione foratura', 'Convergenza e assetto', 'Tagliando', 'Freni', 'Altro'];
  var VEHICLES = ['Auto', 'SUV', 'Furgone', 'Moto'];
  var HALVES = ['Mattina', 'Pomeriggio'];

  function $(id) { return document.getElementById(id); }
  function all(selector, root) { return Array.from((root || document).querySelectorAll(selector)); }

  var now = new Date();
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  $('year').textContent = now.getFullYear();

  /* ---------- Stagione ---------- */

  (function () {
    var y = today.getFullYear();
    var april = new Date(y, 3, 15);
    var november = new Date(y, 10, 15);
    var winter = today < april || today >= november;
    var target = !winter ? november : today < april ? april : new Date(y + 1, 3, 15);
    var days = Math.round((target - today) / 86400000);
    var unit = days === 1 ? 'giorno' : 'giorni';

    $('season-days').textContent = days;
    $('season-title').textContent = unit + (winter
      ? ' al 15 aprile, quando si torna alle estive'
      : ' al 15 novembre, quando partono le invernali');
    $('season-text').textContent = winter
      ? 'Fino ad allora, sulle strade con ordinanza servono gomme invernali o catene a bordo.'
      : 'Prenota il cambio con anticipo ed eviti la coda di novembre.';
  })();

  /* ---------- Schede dei servizi ---------- */

  var tabs = all('[role="tab"]');

  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      var target = tabs[(next + tabs.length) % tabs.length];
      selectTab(target);
      target.focus();
    });
  });

  /* ---------- Domande frequenti (una aperta alla volta) ---------- */

  var questions = all('.faq__item button');
  questions.forEach(function (button) {
    button.addEventListener('click', function () {
      var open = button.getAttribute('aria-expanded') !== 'true';
      questions.forEach(function (q) {
        var on = q === button && open;
        q.setAttribute('aria-expanded', on);
        $(q.getAttribute('aria-controls')).hidden = !on;
      });
    });
  });

  /* ---------- Stato condiviso tra misura e prenotazione ---------- */

  var size = { w: 205, r: 55, d: 16, li: 91, sr: 'V' };
  var part = 'w';
  var booking = { step: 1, services: [], vehicle: 'Auto', useSize: true, day: 0, half: 'Mattina' };

  function tireCode() {
    return size.w + '/' + size.r + ' R' + size.d + ' ' + size.li + size.sr;
  }

  /* ---------- Lettore della misura ---------- */

  function range(from, to, step) {
    var out = [];
    for (var v = from; v <= to; v += step) out.push(v);
    return out;
  }

  var OPTIONS = {
    w: range(155, 275, 10),
    r: range(35, 70, 5),
    d: range(13, 21, 1),
    li: Object.keys(LOAD).map(Number),
    sr: Object.keys(SPEED)
  };

  function renderSize() {
    var side = Math.round(size.w * size.r / 100);
    var rim = Math.round(size.d * 25.4);
    var diameter = rim + 2 * side;
    var scale = 112 / 465; // unità del disegno per mm
    var rimRadius = rim / 2 * scale;

    var code = { w: size.w, r: '/' + size.r, d: 'R' + size.d, li: size.li, sr: size.sr };
    all('[data-part]').forEach(function (b) {
      b.textContent = code[b.dataset.part];
      b.setAttribute('aria-pressed', b.dataset.part === part);
    });

    var info = {
      w: ['Larghezza', size.w + ' mm, misurata da un fianco all’altro della gomma.'],
      r: ['Spalla', 'Il ' + size.r + '% della larghezza: la gomma è alta ' + side + ' mm dal cerchio al battistrada.'],
      d: ['Cerchio', size.d + ' pollici, cioè ' + rim + ' mm. La R indica la struttura radiale, quella di quasi tutte le auto.'],
      li: ['Indice di carico', size.li + ': ogni gomma regge fino a ' + LOAD[size.li] + ' kg.'],
      sr: ['Codice di velocità', size.sr + ': la gomma è omologata fino a ' + SPEED[size.sr] + ' km/h.']
    }[part];
    $('info-label').textContent = info[0];
    $('info-text').textContent = info[1];

    $('tire').setAttribute('aria-label', 'Sezione della gomma ' + tireCode() + ' in scala: diametro ' + diameter + ' mm');
    $('tire-outer').setAttribute('r', (diameter / 2 * scale).toFixed(1));
    $('tire-outer').setAttribute('stroke', part === 'w' || part === 'r' ? '#E07A45' : '#3A322C');
    $('tire-rim').setAttribute('r', rimRadius.toFixed(1));
    $('tire-rim').setAttribute('fill', part === 'd' ? '#E07A45' : '#BFB3A5');
    $('tire-rim-inner').setAttribute('r', Math.max(rimRadius - 8, 18).toFixed(1));

    $('spec-dia').textContent = diameter + ' mm';
    $('spec-side').textContent = side + ' mm';
    $('spec-rim').textContent = rim + ' mm';
    $('spec-load').textContent = LOAD[size.li] + ' kg';
    $('spec-speed').textContent = SPEED[size.sr] + ' km/h';
  }

  all('[data-part]').forEach(function (b) {
    b.addEventListener('click', function () { part = b.dataset.part; renderSize(); });
  });

  all('[data-size]').forEach(function (select) {
    var key = select.dataset.size;
    OPTIONS[key].forEach(function (v) {
      select.add(new Option(v, v, v === size[key], v === size[key]));
    });
    select.addEventListener('change', function () {
      size[key] = key === 'sr' ? select.value : Number(select.value);
      part = key;
      renderSize();
      renderBooking();
    });
  });

  /* ---------- Prenotazione ---------- */

  var form = $('booking-form');
  var nameField = $('field-name');
  var phoneField = $('field-phone');
  var sending = false;

  // I prossimi sei giorni, domeniche escluse.
  var days = [];
  for (var d = new Date(today); days.length < 6;) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) days.push(new Date(d));
  }

  function formatDate(date, options) {
    return date.toLocaleDateString('it-IT', options).replace('.', '');
  }

  // Crea un gruppo di pulsanti e restituisce la funzione che ne aggiorna lo stato.
  function chipGroup(id, items, fill, isOn, pick) {
    var buttons = items.map(function (item, i) {
      var b = document.createElement('button');
      b.type = 'button';
      fill(b, item);
      b.addEventListener('click', function () { pick(item, i); renderBooking(); });
      $(id).append(b);
      return b;
    });
    return function () {
      buttons.forEach(function (b, i) { b.setAttribute('aria-pressed', isOn(items[i], i)); });
    };
  }

  function text(b, label) { b.textContent = label; }

  function toggleService(name) {
    var i = booking.services.indexOf(name);
    if (i < 0) booking.services.push(name); else booking.services.splice(i, 1);
  }

  var chipGroups = [
    chipGroup('chips-services', SERVICES, text,
      function (s) { return booking.services.includes(s); },
      toggleService),
    chipGroup('chips-vehicle', VEHICLES, text,
      function (v) { return booking.vehicle === v; },
      function (v) { booking.vehicle = v; }),
    chipGroup('chips-size', [true, false], function () {},
      function (v) { return booking.useSize === v; },
      function (v) { booking.useSize = v; }),
    chipGroup('chips-day', days, function (b, day) {
      [['wd', { weekday: 'short' }], ['num', { day: 'numeric' }], ['mon', { month: 'short' }]].forEach(function (p) {
        var span = document.createElement('span');
        span.className = 'days__' + p[0];
        span.textContent = formatDate(day, p[1]);
        b.append(span);
      });
    },
      function (_, i) { return booking.day === i; },
      function (_, i) { booking.day = i; }),
    chipGroup('chips-half', HALVES, text,
      function (h) { return booking.half === h; },
      function (h) { booking.half = h; })
  ];
  var sizeChips = $('chips-size').children;
  var halfChips = $('chips-half').children;

  function dayText() {
    return days[booking.day].toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function halfText() { return booking.half === 'Mattina' ? 'in mattinata' : 'nel pomeriggio'; }
  function sizeText() { return booking.useSize ? tireCode() : 'da verificare in officina'; }
  function contactsOk() {
    return nameField.value.trim().length >= 2 && phoneField.value.replace(/\D/g, '').length >= 6;
  }

  function renderBooking() {
    // Il sabato l'officina chiude alle 13.
    var saturday = days[booking.day].getDay() === 6;
    if (saturday) booking.half = 'Mattina';
    halfChips[1].disabled = saturday;

    chipGroups.forEach(function (update) { update(); });
    sizeChips[0].textContent = 'Uso ' + tireCode();
    sizeChips[1].textContent = 'Non la so';

    all('.step', form).forEach(function (s) { s.hidden = Number(s.dataset.step) !== booking.step; });
    all('li', $('steps')).forEach(function (li, i) {
      li.classList.toggle('is-done', booking.step > i + 1);
      if (booking.step === i + 1) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });

    $('next-1').disabled = booking.services.length === 0;
    $('submit').disabled = sending || !contactsOk();
    $('submit').textContent = sending ? 'Invio…' : 'Invia richiesta';

    $('sum-services').textContent = booking.services.join(', ');
    $('sum-vehicle').textContent = booking.vehicle;
    $('sum-size').textContent = sizeText();
    $('sum-when').textContent = dayText() + ', ' + halfText();
  }

  function showError(message) {
    $('form-error').textContent = message;
    $('form-error').hidden = !message;
  }

  function goTo(step) {
    booking.step = step;
    showError('');
    renderBooking();
    form.querySelector('[data-step="' + step + '"] h3').focus({ preventScroll: true });
  }

  all('[data-go]', form).forEach(function (b) {
    b.addEventListener('click', function () { if (!sending) goTo(Number(b.dataset.go)); });
  });

  // Link "Prenota…" sparsi nella pagina: preselezionano il servizio.
  all('[data-book]').forEach(function (a) {
    a.addEventListener('click', function () {
      if (sending) return;
      if (!booking.services.includes(a.dataset.book)) booking.services.push(a.dataset.book);
      booking.step = 1;
      renderBooking();
    });
  });

  $('use-size').addEventListener('click', function () { booking.useSize = true; renderBooking(); });

  [nameField, phoneField].forEach(function (f) { f.addEventListener('input', renderBooking); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (booking.step !== 4 || sending || !contactsOk()) return;

    if (!BOOKING_ENDPOINT) {
      showError('La prenotazione online non è ancora attiva: la richiesta non è stata inviata. Chiamaci allo 06 5818213.');
      return;
    }

    var name = nameField.value.trim();
    var phone = phoneField.value.trim();
    var when = dayText() + ' ' + halfText();
    sending = true;
    showError('');
    renderBooking();

    fetch(BOOKING_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        nome: name,
        telefono: phone,
        servizi: booking.services.join(', '),
        veicolo: booking.vehicle,
        misura: sizeText(),
        quando: when
      })
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      sending = false;
      $('done-text').textContent = 'Grazie ' + name + '. Ti richiamiamo al ' + phone + ' per confermare l’orario di ' + when + '.';
      goTo(5);
    }).catch(function () {
      sending = false;
      renderBooking();
      showError('Non siamo riusciti a inviare la richiesta. Riprova tra poco oppure chiamaci allo 06 5818213.');
    });
  });

  $('reset').addEventListener('click', function () {
    booking.services = [];
    nameField.value = '';
    phoneField.value = '';
    goTo(1);
  });

  renderSize();
  renderBooking();
})();
