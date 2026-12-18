/* Between Tides — story and calculator UI. Everything stays in page memory. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var H = BT.STORY_HOMES, byId = { A: H[0], B: H[1], C: H[2] };
  var NAMES = ['The rent increase', 'A promising alternative', 'Discovering Between Tides', 'Beyond the station', 'The hidden cost', 'An informed choice'];
  var PRESETS = [12, 16, 20, 22];
  var REVEAL_ORDER = { A: [1, 0, 3], B: [3, 2, 1, 0, 5] };
  var REVEAL_MAX = 5;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ICON = {
    walk: '<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="8" cy="2.2" r="1.6" fill="currentColor"/><path d="M7.5 4.5 6 8.5l2 2 .5 3M6.2 6.5 4 8m3.8-2.6 2.4 2M6 8.5l-1.6 4.8" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    wait: '<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 3.6V7l2.4 1.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>',
    train: '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="3" y="1.5" width="8" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 6.5h8M4.5 13l1.5-2.5M9.5 13 8 10.5" stroke="currentColor" stroke-width="1.5"/></svg>',
    metro: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1.5 12V3l5.5 5 5.5-5v9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    bus: '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1.5" width="10" height="9.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2 6.5h10M4.5 11v2M9.5 11v2" stroke="currentColor" stroke-width="1.5"/></svg>',
    change: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 4.5h9l-2.5-2.5M12 9.5H3l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var MODE_NAME = { walk: 'Walk', wait: 'Wait', train: 'Train', metro: 'Metro', bus: 'Bus', change: 'Change' };

  var S;
  function fresh() {
    return { mode: 'story', scene: 0, maxScene: 0, noteOpen: false, phoneOpen: false, first: null,
      days: BT.DEFAULT_DAYS, late: false, reveal: 0, time: 0,
      limits: { cost: BT.DEFAULT_LIMITS.cost, trip: BT.DEFAULT_LIMITS.trip }, limitsOn: { cost: true, trip: true },
      final: null, reasons: [], note: '', ticketShown: false };
  }
  S = fresh();
  var present = false, playing = null;

  function totals(id) { return BT.storyTotals(byId[id], S.days, S.late); }
  function limitsNow() { return { cost: S.limitsOn.cost ? S.limits.cost : null, trip: S.limitsOn.trip ? S.limits.trip : null }; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- images ---------- */
  function loadImg(sec) {
    var img = $('img[data-src]', sec); if (!img) return;
    var b = img.getAttribute('data-src');
    img.srcset = b + '-720.jpg 720w, ' + b + '.jpg 1122w';
    img.sizes = sec.classList.contains('s4') ? '(max-width: 900px) 100vw, 300px' : '(max-width: 900px) 100vw, 48vw';
    img.src = b + '.jpg'; img.removeAttribute('data-src');
  }
  function preload(n) {
    var sec = $('.scene[data-scene="' + n + '"]'); if (!sec) return;
    var img = $('img[data-src]', sec); if (!img) return;
    var p = new Image(); p.src = img.getAttribute('data-src') + (window.innerWidth < 900 ? '-720.jpg' : '.jpg');
  }

  /* ---------- navigation ---------- */
  function renderRoute() {
    $('#routeStops').innerHTML = NAMES.map(function (n, i) {
      var cur = S.mode === 'story' && i === S.scene;
      return '<li><button type="button" aria-label="' + (i + 1) + '. ' + n + (cur ? ' (current)' : '') + '" ' + (cur ? 'aria-current="step"' : '') +
        ' class="' + (i < S.scene || (i <= S.maxScene && !cur) ? 'done' : '') + '" ' + (i > S.maxScene ? 'disabled' : '') + ' onclick="App.goStory(' + i + ')"></button></li>';
    }).join('');
  }
  function goStory(n) {
    if (S.mode !== 'story') setMode('story', true);
    if (n > S.maxScene + 1) n = S.maxScene + 1;
    if (n === 2 && !S.first) n = 1;
    stopPlay();
    S.scene = n; S.maxScene = Math.max(S.maxScene, n);
    $$('.scene').forEach(function (s) { s.hidden = +s.getAttribute('data-scene') !== n; });
    var sec = $('.scene[data-scene="' + n + '"]'); loadImg(sec); preload(n + 1);
    document.body.classList.toggle('opening', n === 0);
    renderAll();
    window.scrollTo(0, 0);
    var h = $('h1,h2', sec); if (h) h.focus({ preventScroll: true });
  }
  function back() { if (S.scene > 0) goStory(S.scene - 1); }
  function setMode(m, quiet) {
    S.mode = m;
    $('#modeStory').setAttribute('aria-pressed', m === 'story');
    $('#modeCalc').setAttribute('aria-pressed', m === 'calc');
    $('#calc').hidden = m !== 'calc';
    if (m === 'calc') {
      stopPlay();
      $$('.scene').forEach(function (s) { s.hidden = true; });
      document.body.classList.remove('opening');
      Calc.render(); window.scrollTo(0, 0);
      if (!quiet) $('#hc').focus({ preventScroll: true });
      renderRoute();
    } else if (!quiet) { goStory(S.scene); }
  }

  /* ---------- shared controls ---------- */
  function setDays(v) { S.days = v; renderAll(); }
  function renderDays() {
    $$('[data-days-presets]').forEach(function (box) {
      box.innerHTML = PRESETS.map(function (p) { return '<button type="button" aria-pressed="' + (S.days === p) + '" onclick="App.setDays(' + p + ')">' + p + '</button>'; }).join('');
    });
    $$('[data-days-input]').forEach(function (inp) { if (document.activeElement !== inp) inp.value = S.days; });
    $$('[data-returns]').forEach(function (el) {
      el.textContent = S.days === 0 ? 'No office days: no journeys to work this month.' :
        BT.plural(S.days, 'return journey', 'return journeys') + ' to the studio: ' + BT.plural(S.days * 2, 'trip', 'trips') + ' in all.';
    });
    $$('[data-late]').forEach(function (b) { b.setAttribute('aria-pressed', S.late); });
  }
  function onDaysInput(e) {
    var inp = e.target, err = $('[data-days-err]', inp.closest('fieldset')), raw = inp.value.trim();
    var bad = inp.validity && inp.validity.badInput;
    if (raw === '' && !bad) { err.textContent = 'Enter a whole number from 0 to 31.'; return; }
    var v = Number(raw);
    if (bad || !isFinite(v) || v !== Math.floor(v) || v < 0 || v > 31) { err.textContent = 'Enter a whole number from 0 to 31.'; return; }
    err.textContent = ''; S.days = v; renderAll();
  }
  function toggleLate() { S.late = !S.late; renderAll(); }

  function limitsHTML(prefix) {
    return '<div class="lim"><label class="lbl" for="' + prefix + 'Cost">Rent + commute, up to ₹</label><input type="number" min="0" step="100" inputmode="numeric" id="' + prefix + 'Cost" data-lim="cost">' +
      '<label class="nolim"><input type="checkbox" data-nolim="cost"> No limit</label><span class="err" data-limerr="cost" aria-live="polite"></span></div>' +
      '<div class="lim"><label class="lbl" for="' + prefix + 'Trip">Longest single trip, up to</label><input type="number" min="0" step="1" inputmode="numeric" id="' + prefix + 'Trip" data-lim="trip"> min' +
      '<label class="nolim"><input type="checkbox" data-nolim="trip"> No limit</label><span class="err" data-limerr="trip" aria-live="polite"></span></div>';
  }
  function renderLimitInputs() {
    $$('[data-limits]').forEach(function (box) {
      $$('[data-lim]', box).forEach(function (inp) {
        var k = inp.getAttribute('data-lim');
        if (document.activeElement !== inp) inp.value = S.limits[k];
        inp.disabled = !S.limitsOn[k];
      });
      $$('[data-nolim]', box).forEach(function (cb) { cb.checked = !S.limitsOn[cb.getAttribute('data-nolim')]; });
    });
  }
  function onLimit(e) {
    var t = e.target;
    if (t.hasAttribute('data-nolim')) { S.limitsOn[t.getAttribute('data-nolim')] = !t.checked; renderAll(); return; }
    if (!t.hasAttribute('data-lim')) return;
    var k = t.getAttribute('data-lim'), err = $('[data-limerr="' + k + '"]', t.closest('.lim')), raw = t.value.trim(), v = Number(raw);
    if (raw === '' || !isFinite(v) || v < 0 || (t.validity && t.validity.badInput)) { err.textContent = raw === '' ? 'Enter a limit, or tick No limit.' : 'Enter a number of 0 or more.'; return; }
    err.textContent = ''; S.limits[k] = Math.round(v); renderAll();
  }
  function limitReport(id) {
    var t = totals(id), L = limitsNow(), c = BT.checkLimits(t, L), out = [];
    if (L.cost !== null) out.push(c.cost ? '<span class="ok">Within ' + BT.rupees(L.cost) + '</span>' : '<span class="miss">Over ' + BT.rupees(L.cost) + ' by ' + BT.rupees(t.monthlyCost - L.cost) + '</span>');
    if (L.trip !== null) out.push(!c.tripApplies ? '<span>Trip limit doesn’t apply with no office days</span>' :
      c.trip ? '<span class="ok">Longest trip ' + BT.hm(t.longestTrip) + '</span>' : '<span class="miss">Longest trip ' + BT.hm(t.longestTrip) + ', over ' + L.trip + ' min</span>');
    if (L.cost === null && L.trip === null) out.push('<span>No limits set</span>');
    return { html: out.join(''), fits: c.fits, c: c, t: t };
  }

  /* ---------- scene 1 ---------- */
  function readNote() {
    S.noteOpen = true; renderScene1();
    $('#noteText').setAttribute('tabindex', '-1'); $('#noteText').focus({ preventScroll: true });
  }
  function renderScene1() {
    $('#noteBtn').setAttribute('aria-expanded', S.noteOpen);
    $('#noteText').hidden = !S.noteOpen; $('#evenings').hidden = !S.noteOpen;
  }

  /* ---------- scene 2 ---------- */
  function pickFirst(id) { S.first = id; renderAll(); }
  function renderScene2() {
    $$('[data-rent]').forEach(function (el) { el.textContent = BT.rupees(byId[el.getAttribute('data-rent')].rent); });
    $('#rentGap').textContent = BT.rupees(byId.A.rent - byId.B.rent);
    $$('.slip').forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-pick') === S.first); });
    $('#ack2').textContent = S.first === 'A' ? 'Home A: stay near the studio. We’ll keep that first instinct for the end.' :
      S.first === 'B' ? 'Home B: take the lower rent. We’ll keep that first instinct for the end.' : '';
    $('#go3').disabled = !S.first;
  }

  /* ---------- scene 3 ---------- */
  function openPhone() { S.phoneOpen = !S.phoneOpen; renderScene3(); }
  function renderScene3() {
    $('#phone').classList.toggle('open', S.phoneOpen);
    $('#phone').setAttribute('aria-hidden', !S.phoneOpen);
    $('#openPhone').setAttribute('aria-expanded', S.phoneOpen);
    $('#openPhone').textContent = S.phoneOpen ? 'Back to the illustration' : 'Open it on Aarya’s phone';
  }

  /* ---------- scene 4: the ticket ---------- */
  function legsFor(id) {
    var h = byId[id], late = S.late && id === 'B';
    return h.legs.map(function (l, i) {
      var m = l.min + (late && l.delayable ? BT.LATE_BUS_MIN : 0);
      var order = REVEAL_ORDER[id] ? REVEAL_ORDER[id].indexOf(i) : -1;
      return { mode: l.mode, label: l.label + (late && l.delayable ? ' (+10 late)' : ''), min: m, fare: l.fare, main: !!l.main, shown: l.main || order < S.reveal };
    });
  }
  function scaleMax() { return Math.max(totals('A').longestTrip, totals('B').longestTrip); }
  function legAt(legs, t) {
    var acc = 0;
    for (var i = 0; i < legs.length; i++) { if (t < acc + legs[i].min) return legs[i]; acc += legs[i].min; }
    return null;
  }
  function renderTicket() {
    var max = scaleMax(), full = S.reveal >= REVEAL_MAX;
    ['A', 'B'].forEach(function (id) {
      var row = $('.trip-row[data-row="' + id + '"]'), legs = legsFor(id), t = totals(id);
      var shownMin = legs.reduce(function (s, l) { return s + (l.shown ? l.min : 0); }, 0);
      var all = legs.every(function (l) { return l.shown; });
      var main = BT.mainLeg(byId[id]);
      var sum = all ? 'Door to desk: ' + BT.hm(t.longestTrip) + '<br>' + BT.rupees(t.oneWayFare) + ' one way' :
        S.reveal === 0 ? (main.mode === 'metro' ? 'Metro' : 'Train') + ' time only: ' + BT.hm(main.min) :
        '<span class="partial">Shown so far: ' + BT.hm(shownMin) + ', not the whole trip</span>';
      var html = '<div class="who"><b>Home ' + id + '</b><span class="sum">' + sum + '</span></div><div class="track"><div class="legs">';
      legs.forEach(function (l) {
        html += '<div class="leg m-' + l.mode + (l.shown ? ' shown' : ' hidden') + '" style="--w:' + (l.min / max * 100).toFixed(3) + '%;--m:' + l.min + '">' +
          '<i class="ln"></i><span class="vl">' + (l.shown ? ICON[l.mode] + '<b>' + esc(l.label) + '</b> · ' + l.min + ' min' + (l.fare ? ' · ' + BT.rupees(l.fare) : '') : 'Not revealed yet') + '</span></div>';
      });
      var m = Math.min(S.time, t.longestTrip);
      if (full) html += '<span class="marker" style="left:' + (m / max * 100).toFixed(2) + '%" aria-hidden="true"></span>';
      html += '</div><div class="leg-labels" aria-hidden="true">';
      legs.forEach(function (l) {
        var narrow = l.min / max < 0.085;
        html += '<span style="--w:' + (l.min / max * 100).toFixed(3) + '%" class="' + (l.shown ? '' : 'hid') + '" title="' + esc(l.label) + '"><b>' + ICON[l.mode] + (narrow ? '' : MODE_NAME[l.mode]) + '</b>' + l.min + (narrow ? '′' : ' min') + (l.fare ? '<br>' + BT.rupees(l.fare) : '') + '</span>';
      });
      html += '</div></div>';
      row.innerHTML = html;
      row.setAttribute('aria-label', 'Home ' + id + ': ' + legs.filter(function (l) { return l.shown; }).map(function (l) { return l.label + ' ' + l.min + ' minutes' + (l.fare ? ', ' + l.fare + ' rupees' : ''); }).join('; ') + (all ? '. Total ' + BT.hm(t.longestTrip) : '. More legs are still hidden.'));
      row.setAttribute('role', 'group');
    });
    $('#scaleMax').textContent = BT.hm(max);
    var rr = $('#revealRange'); rr.max = REVEAL_MAX; rr.value = S.reveal;
    rr.setAttribute('aria-valuetext', S.reveal === 0 ? 'Only the main ride' : full ? 'Every leg revealed' : S.reveal + ' of ' + REVEAL_MAX + ' extra legs revealed');
    $('#pullBtn').disabled = full;
    $('#punches').innerHTML = new Array(S.reveal + 1).join('<i></i>');
    $('#revealStatus').textContent = S.reveal === 0 ? 'Only the train and Metro rides are showing.' : full ? 'Every leg is showing, door to desk.' : 'Keep pulling: some legs are still folded away.';
    $('#playControls').classList.toggle('locked', !full);
    var tr = $('#timeRange'); tr.max = max; if (S.time > max) S.time = max; tr.value = S.time; tr.disabled = !full;
    $('#playBtn').disabled = !full;
    var la = legAt(legsFor('A'), S.time), lb = legAt(legsFor('B'), S.time);
    var desc = function (id, l) { return 'Home ' + id + ': ' + (l ? l.label.replace(/^[A-Z](?!etro)/, function (c) { return c.toLowerCase(); }) : 'at her desk'); };
    $('#timeOut').textContent = full ? 'Minute ' + S.time + '. ' + desc('A', la) + '. ' + desc('B', lb) + '.' : '';
    tr.setAttribute('aria-valuetext', $('#timeOut').textContent);
    // comparison
    var a = totals('A'), b = totals('B');
    $('#compare4').innerHTML = '<thead><tr><th></th><th class="a">Home A</th><th class="b">Home B</th></tr></thead><tbody>' +
      '<tr><th>One way, door to desk</th><td class="a">' + BT.hm(a.longestTrip) + '</td><td class="b">' + BT.hm(b.longestTrip) + '</td></tr>' +
      '<tr><th>One-way fare</th><td class="a">' + BT.rupees(a.oneWayFare) + '</td><td class="b">' + BT.rupees(b.oneWayFare) + '</td></tr>' +
      '<tr><th>Each office day, there and back</th><td class="a">' + BT.hm(a.dailyMin) + ' · ' + BT.rupees(a.dailyFare) + '</td><td class="b">' + BT.hm(b.dailyMin) + ' · ' + BT.rupees(b.dailyFare) + '</td></tr></tbody>';
    renderClock();
  }
  function renderClock() {
    var a = totals('A'), b = totals('B'), mx = Math.max(a.monthlyMin, b.monthlyMin, 1);
    function dial(t, col, id) {
      var f = t.monthlyMin / mx, r = 22, c = 2 * Math.PI * r;
      return '<div class="dial"><svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="' + r + '" fill="none" stroke="#EADFC6" stroke-width="7"/><circle cx="27" cy="27" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="7" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 27 27)"/></svg><span>Home ' + id + '<b>' + BT.hm(t.monthlyMin) + '</b>a month</span></div>';
    }
    $$('[data-clock]').forEach(function (el) {
      el.innerHTML = dial(a, '#003F49', 'A') + dial(b, '#BF482D', 'B');
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Monthly travel time: Home A ' + BT.hm(a.monthlyMin) + ', Home B ' + BT.hm(b.monthlyMin) + '.');
    });
  }
  function pull(n) { S.reveal = Math.max(0, Math.min(REVEAL_MAX, S.reveal + n)); renderAll(); }
  function revealAll() { S.reveal = REVEAL_MAX; renderAll(); }
  function stopPlay() { if (playing) { clearTimeout(playing); playing = null; var b = $('#playBtn'); if (b) b.textContent = 'Play door to desk'; } }
  function play() {
    if (playing) { stopPlay(); return; }
    var max = scaleMax();
    if (reduceMotion) { S.time = max; renderAll(); return; }
    if (S.time >= max) S.time = 0;
    $('#playBtn').textContent = 'Pause';
    var bounds = {};
    ['A', 'B'].forEach(function (id) { var acc = 0; legsFor(id).forEach(function (l) { acc += l.min; bounds[acc] = 1; }); });
    (function tick() {
      S.time += 1; renderTicket();
      if (S.time >= max) { playing = null; $('#playBtn').textContent = 'Play again'; return; }
      playing = setTimeout(tick, bounds[S.time] ? 420 : 55);
    })();
  }

  /* ---------- scene 5: the receipt ---------- */
  function renderReceipt() {
    var a = totals('A'), b = totals('B');
    var rentGap = a.rent - b.rent, extraFares = b.monthlyFare - a.monthlyFare, left = rentGap - extraFares;
    $('#gapLines').innerHTML =
      '<div><dt>Rent saved with Home B</dt><dd>' + BT.rupees(rentGap) + '</dd></div>' +
      '<div><dt>Extra fares with Home B, ' + BT.plural(S.days, 'day', 'days') + '</dt><dd>' + (extraFares >= 0 ? '− ' + BT.rupees(extraFares) : '+ ' + BT.rupees(-extraFares)) + '</dd></div>' +
      '<div class="total"><dt>' + (left >= 0 ? 'Left after fares' : 'Home B costs more by') + '</dt><dd>' + BT.rupees(Math.abs(left)) + '</dd></div>';
    $('#monthTable').innerHTML = '<thead><tr><th>Each month</th><th class="a">Home A</th><th class="b">Home B</th></tr></thead><tbody>' +
      '<tr><th>Rent</th><td class="a">' + BT.rupees(a.rent) + '</td><td class="b">' + BT.rupees(b.rent) + '</td></tr>' +
      '<tr><th>Travel spending</th><td class="a">' + BT.rupees(a.monthlyFare) + '</td><td class="b">' + BT.rupees(b.monthlyFare) + '</td></tr>' +
      '<tr><th>Rent + travel</th><td class="a"><b>' + BT.rupees(a.monthlyCost) + '</b></td><td class="b"><b>' + BT.rupees(b.monthlyCost) + '</b></td></tr>' +
      '<tr><th>Travel time</th><td class="a"><b>' + BT.hm(a.monthlyMin) + '</b></td><td class="b"><b>' + BT.hm(b.monthlyMin) + '</b></td></tr></tbody>';
    $('#verdict').textContent = BT.compareSentence(a, b, 'The cheaper flat');
    $('#fits5').innerHTML = ['A', 'B'].map(function (id) {
      var r = limitReport(id);
      return '<li><b>Home ' + id + '</b> · ' + (r.fits ? '<span class="ok">Meets both limits.</span> ' : '') + r.html.replace(/<\/span><span/g, '</span> · <span') + '</li>';
    }).join('');
  }

  /* ---------- scene 6 ---------- */
  var FINALS = [['A', 'Home A'], ['B', 'Home B'], ['C', 'Home C'], ['look', 'Keep looking']];
  var REASONS = [['cost', 'Lower monthly cost'], ['time', 'Less time travelling'], ['changes', 'Fewer changes'], ['note', 'Add a note']];
  function renderScene6() {
    var all = ['A', 'B', 'C'].map(function (id) { return { id: id, t: totals(id), r: limitReport(id) }; });
    var cMax = Math.max.apply(null, all.map(function (x) { return x.t.monthlyCost; })), mMax = Math.max.apply(null, all.map(function (x) { return x.t.monthlyMin; }).concat([1]));
    var col = { A: '#003F49', B: '#BF482D', C: '#EAA326' };
    $('#three').innerHTML = all.map(function (x) {
      var h = byId[x.id];
      return '<div class="home3 ' + x.id.toLowerCase() + (x.r.fits ? ' fit' : '') + '"><div class="nm"><b>Home ' + x.id + ' <span>' + h.title + '</span></b><div class="tags">' + (x.r.fits ? '<span class="ok">Meets both limits</span>' : '') + x.r.html + '</div></div>' +
        '<div class="bar">Rent + travel<div class="track2"><i style="width:' + (x.t.monthlyCost / cMax * 100).toFixed(1) + '%;background:' + col[x.id] + '"></i></div><span class="v">' + BT.rupees(x.t.monthlyCost) + '</span></div>' +
        '<div class="bar">Travel time a month<div class="track2"><i style="width:' + (x.t.monthlyMin / mMax * 100).toFixed(1) + '%;background:' + col[x.id] + '"></i></div><span class="v">' + BT.hm(x.t.monthlyMin) + '</span></div>' +
        '</div>';
    }).join('');
    var fit = all.filter(function (x) { return x.r.fits; }).map(function (x) { return 'Home ' + x.id; });
    var b = all[1].t, c = all[2].t, dc = c.monthlyCost - b.monthlyCost, dt = b.monthlyMin - c.monthlyMin;
    var cVsB = 'Against Home B, Home C ' + (dc > 0 ? 'costs ' + BT.rupees(dc) + ' more a month' : dc < 0 ? 'costs ' + BT.rupees(-dc) + ' less a month' : 'costs the same each month') +
      (S.days === 0 ? '.' : dt > 0 ? ' and gives back ' + BT.hoursWords(dt) + ' of travel.' : dt < 0 ? ' and adds ' + BT.hoursWords(-dt) + ' of travel.' : ' and takes the same time.');
    $('#fitNote').textContent = cVsB + ' ' + (fit.length === 0 ? 'No home meets both of your limits. Try changing what you’d protect.' :
      fit.length === 1 ? 'Only ' + fit[0] + ' meets both of your limits.' : fit.slice(0, -1).join(', ') + ' and ' + fit[fit.length - 1] + (fit.length === 2 ? ' both' : ' all') + ' meet your limits.');
    $('#finals').innerHTML = FINALS.map(function (f) { return '<button type="button" role="radio" aria-checked="' + (S.final === f[0]) + '" onclick="App.pickFinal(\'' + f[0] + '\')">' + f[1] + '</button>'; }).join('');
    $('#reasons').innerHTML = REASONS.map(function (r) { return '<button type="button" aria-pressed="' + (S.reasons.indexOf(r[0]) > -1) + '" onclick="App.toggleReason(\'' + r[0] + '\')">' + r[1] + '</button>'; }).join('');
    $('#makeTicket').disabled = !S.final;
    $('#noteWrap').hidden = S.reasons.indexOf('note') < 0;
    $('#choosePane').hidden = S.ticketShown; $('#ticketPane').hidden = !S.ticketShown;
    if (S.ticketShown) $('#finalTicket').innerHTML = ticketHTML();
  }
  function pickFinal(f) { S.final = f; renderAll(); }
  function toggleReason(r) { var i = S.reasons.indexOf(r); if (i > -1) S.reasons.splice(i, 1); else S.reasons.push(r); renderAll(); }
  function tradeOff(id) {
    var all = ['A', 'B', 'C'].map(function (x) { return { id: x, t: totals(x) }; }), me = totals(id), out = [];
    var cheap = all.slice().sort(function (p, q) { return p.t.monthlyCost - q.t.monthlyCost; })[0];
    var fast = all.slice().sort(function (p, q) { return p.t.monthlyMin - q.t.monthlyMin; })[0];
    if (me.monthlyCost > cheap.t.monthlyCost) out.push('Costs ' + BT.rupees(me.monthlyCost - cheap.t.monthlyCost) + ' a month more than Home ' + cheap.id + ', the lowest-cost option.');
    if (S.days > 0 && me.monthlyMin > fast.t.monthlyMin) out.push('Takes ' + BT.hoursWords(me.monthlyMin - fast.t.monthlyMin) + ' more travel a month than Home ' + fast.id + ', the quickest option.');
    if (!out.length) out.push('At these settings it is both the lowest-cost and the quickest option.');
    var r = BT.checkLimits(me, limitsNow());
    if (!r.cost) out.push('It is over your limit for rent + commute.');
    if (r.tripApplies && !r.trip) out.push('Its longest trip is over your limit.');
    return out;
  }
  function reasonText() {
    var r = S.reasons.filter(function (k) { return k !== 'note'; }).map(function (k) { return REASONS.filter(function (x) { return x[0] === k; })[0][1]; });
    var note = (S.reasons.indexOf('note') > -1 && $('#noteIn') && $('#noteIn').value.trim()) || '';
    S.note = note;
    return (r.length ? r.join(', ') : 'No reason picked') + (note ? '. Note: “' + note + '”' : '');
  }
  function ticketData() {
    var lines = [], firstTxt = S.first ? 'Home ' + S.first : 'Not chosen';
    lines.push(['First instinct, on rent alone', firstTxt]);
    lines.push(['Final choice', S.final === 'look' ? 'Keep looking' : 'Home ' + S.final + ': ' + byId[S.final].title]);
    lines.push(['Office days', S.days + (S.late ? ', with a late bus for Home B' : '')]);
    var trade;
    if (S.final === 'look') {
      var fits = ['A', 'B', 'C'].filter(function (id) { return BT.checkLimits(totals(id), limitsNow()).fits; });
      trade = [fits.length ? 'Home ' + fits.join(' and Home ') + (fits.length > 1 ? ' meet' : ' meets') + ' your limits, but you want to keep looking.' : 'None of the three homes meets both of your limits.',
        'Still to find: a home where ' + (limitsNow().cost === null ? 'rent and travel feel affordable' : 'rent and travel come to ' + BT.rupees(limitsNow().cost) + ' a month or less') + (limitsNow().trip === null ? '' : ', and no trip takes longer than ' + limitsNow().trip + ' min') + '.'];
    } else {
      var t = totals(S.final);
      lines.push(['Rent + travel', BT.rupees(t.monthlyCost) + ' a month']);
      lines.push(['Travel time', BT.hm(t.monthlyMin) + ' a month']);
      lines.push(['Longest trip', BT.hm(t.longestTrip)]);
      trade = tradeOff(S.final);
    }
    lines.push(['Why', reasonText()]);
    var changed = !S.first || S.final === 'look' ? '' : S.first === S.final ? 'You kept your first instinct.' : 'You changed your mind after seeing the whole journey.';
    return { lines: lines, trade: trade, changed: changed };
  }
  function ticketHTML() {
    var d = ticketData();
    return '<div class="stub">Between Tides</div><div class="body"><p class="eyebrow">My decision · fictional story</p><h2>' + esc(d.lines[1][1]) + '</h2>' +
      (d.changed ? '<p>' + d.changed + '</p>' : '') +
      '<dl>' + d.lines.map(function (l) { return '<dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd>'; }).join('') + '</dl>' +
      '<div class="trade"><b>' + (S.final === 'look' ? 'Still unresolved' : 'The trade-off') + '</b><br>' + d.trade.map(esc).join('<br>') + '</div>' +
      '<p class="small">Illustrative rents, fares and journey times. Nothing you chose has been sent anywhere. Anushka Jain · City of Experiences</p></div>';
  }
  function makeTicket() { reasonText(); S.ticketShown = true; renderAll(); $('#finalTicket').focus({ preventScroll: false }); }
  function changeChoice() { S.ticketShown = false; renderAll(); var f = $('#finals button'); if (f) f.focus(); }
  function printTicket() {
    $('#printArea').innerHTML = '<div class="final-ticket">' + ticketHTML() + '</div>';
    window.print();
  }
  function downloadTicket() {
    var d = ticketData();
    var txt = ['BETWEEN TIDES · MY DECISION', 'Fictional story · illustrative rents, fares and journey times', ''].concat(
      d.lines.map(function (l) { return l[0] + ': ' + l[1]; }), d.changed ? ['', d.changed] : [], ['', S.final === 'look' ? 'Still unresolved:' : 'The trade-off:'], d.trade.map(function (x) { return '- ' + x; }),
      ['', 'Which part of your day would you protect?', 'Anushka Jain · City of Experiences']).join('\n');
    save('Between-Tides-my-ticket.txt', txt);
  }
  function save(name, txt) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  /* ---------- drawer, present, reset ---------- */
  var opener = null;
  function openWhy() { opener = document.activeElement; $('#why').hidden = false; $('#whyScrim').hidden = false; $('#why').focus(); }
  function closeWhy() { $('#why').hidden = true; $('#whyScrim').hidden = true; if (opener && opener.focus) opener.focus(); }
  function togglePresent() {
    present = !present; document.body.classList.toggle('present', present);
    $('#presentBtn').setAttribute('aria-pressed', present); $('#presentBtn').textContent = present ? 'Exit present' : 'Present';
    try {
      if (present && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
      if (!present && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    } catch (e) {}
  }
  function restoreExample() {
    S.days = BT.DEFAULT_DAYS; S.late = false;
    S.limits = { cost: BT.DEFAULT_LIMITS.cost, trip: BT.DEFAULT_LIMITS.trip }; S.limitsOn = { cost: true, trip: true };
    $$('[data-days-err],[data-limerr]').forEach(function (e) { e.textContent = ''; });
    renderAll();
  }
  function startAgain() {
    stopPlay(); var m = S.mode; S = fresh(); if ($('#noteIn')) $('#noteIn').value = '';
    $$('[data-days-err],[data-limerr]').forEach(function (e) { e.textContent = ''; });
    S.mode = m; goStory(0);
  }

  function renderAll() {
    renderRoute(); renderDays(); renderLimitInputs();
    if (S.mode !== 'story') return;
    renderScene1(); renderScene2(); renderScene3(); renderTicket(); renderReceipt(); renderScene6();
  }

  /* ---------- wiring ---------- */
  function init() {
    $$('[data-limits]').forEach(function (box, i) { box.insertAdjacentHTML('beforeend', limitsHTML('l' + i)); box.addEventListener('input', onLimit); box.addEventListener('change', onLimit); });
    $$('[data-days-input]').forEach(function (inp) { inp.addEventListener('input', onDaysInput); });
    $('#revealRange').addEventListener('input', function (e) { S.reveal = +e.target.value; renderAll(); });
    $('#timeRange').addEventListener('input', function (e) { stopPlay(); S.time = +e.target.value; renderTicket(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#why').hidden) { closeWhy(); return; }
      var typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
      if (!typing && e.shiftKey && (e.key === 'R' || e.key === 'r')) { e.preventDefault(); restoreExample(); }
    });
    $('#why').addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = $$('a,button', $('#why')), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && present) togglePresent(); });
    window.addEventListener('afterprint', function () { $('#printArea').innerHTML = ''; });
    goStory(0);
    var h = $('#h1'); if (h) h.blur();
  }

  window.App = { goStory: goStory, back: back, setMode: setMode, setDays: setDays, toggleLate: toggleLate, readNote: readNote, pickFirst: pickFirst,
    openPhone: openPhone, pull: pull, revealAll: revealAll, play: play, pickFinal: pickFinal, toggleReason: toggleReason, makeTicket: makeTicket,
    changeChoice: changeChoice, printTicket: printTicket, downloadTicket: downloadTicket, openWhy: openWhy, closeWhy: closeWhy,
    togglePresent: togglePresent, restoreExample: restoreExample, startAgain: startAgain, save: save, _state: function () { return S; } };

  /* ================= Try my numbers ================= */
  var Calc = (function () {
    var C = { days: 20, daysErr: '', limits: { cost: '', trip: '' }, homes: [] }, nextId = 1;
    function blank() { return { id: nextId++, name: '', rent: '', access: '', ride: '', fareType: 'trip', fare: '', pass: '', feeder: '' }; }
    function sample() {
      // Aarya's Home A and Home B, condensed: walks and waits together, rides together.
      return [
        { id: nextId++, name: 'Renew near the studio', rent: '27000', access: '17', ride: '13', fareType: 'trip', fare: '40', pass: '', feeder: '' },
        { id: nextId++, name: 'Move farther out', rent: '22000', access: '35', ride: '49', fareType: 'trip', fare: '105', pass: '', feeder: '' }];
    }
    C.homes = sample();
    var FIELDS = { rent: ['Monthly rent', '₹', 'rupees'], access: ['Walking and waiting, one way', 'min', 'minutes'], ride: ['Time on board, one way', 'min', 'minutes'],
      fare: ['Fare, one way', '₹', 'rupees'], pass: ['Monthly pass', '₹', 'rupees'], feeder: ['Feeder fare, one way (optional)', '₹', 'rupees'] };
    function parse(raw, unit) {
      var s = String(raw).trim();
      if (s === '') return { v: null, err: '' };
      var v = Number(s.replace(/,/g, ''));
      if (!isFinite(v)) return { v: null, err: 'Enter a number.' };
      if (v < 0) return { v: null, err: 'Can’t be negative.' };
      if (v !== Math.floor(v)) return { v: null, err: unit === 'minutes' ? 'Use whole minutes.' : 'Use whole rupees.' };
      if (v > 10000000) return { v: null, err: 'That looks too large.' };
      return { v: v, err: '' };
    }
    function fieldHTML(h, k, i) {
      var f = FIELDS[k], id = 'c' + h.id + k;
      return '<label class="field" for="' + id + '"><span>' + f[0] + '</span><input class="' + (k === 'rent' ? 'wide' : '') + '" id="' + id + '" type="text" inputmode="numeric" autocomplete="off" data-h="' + i + '" data-k="' + k + '" value="' + esc(h[k]) + '" aria-describedby="' + id + 'e"><span class="ferr" id="' + id + 'e" aria-live="polite"></span></label>';
    }
    function homesHTML() {
      return C.homes.map(function (h, i) {
        return '<div class="chome"><h3>Home ' + (i + 1) + (i === 2 ? '<button type="button" class="link" onclick="Calc.removeHome(2)">Remove</button>' : '') + '</h3>' +
          '<label class="field" for="c' + h.id + 'name"><span>Nickname (optional)</span><input class="wide" id="c' + h.id + 'name" type="text" maxlength="40" autocomplete="off" data-h="' + i + '" data-k="name" value="' + esc(h.name) + '"></label>' +
          fieldHTML(h, 'rent', i) + fieldHTML(h, 'access', i) + fieldHTML(h, 'ride', i) +
          '<fieldset class="fare-type"><legend>How do you pay for travel?</legend>' +
          '<label><input type="radio" name="ft' + h.id + '" value="trip" data-h="' + i + '" data-k="fareType" ' + (h.fareType === 'trip' ? 'checked' : '') + '> Per trip</label>' +
          '<label><input type="radio" name="ft' + h.id + '" value="pass" data-h="' + i + '" data-k="fareType" ' + (h.fareType === 'pass' ? 'checked' : '') + '> Monthly pass</label></fieldset>' +
          (h.fareType === 'trip' ? fieldHTML(h, 'fare', i) : fieldHTML(h, 'pass', i) + fieldHTML(h, 'feeder', i) + '<p class="c-note">The pass replaces per-trip fares, so they aren’t counted twice. It counts as a committed monthly cost even in a month with no office days.</p>') +
          '</div>';
      }).join('');
    }
    function render() {
      $('#cPresets').innerHTML = PRESETS.map(function (p) { return '<button type="button" aria-pressed="' + (C.days === p) + '" onclick="Calc.setDays(' + p + ')">' + p + '</button>'; }).join('');
      if (document.activeElement !== $('#cDays')) $('#cDays').value = C.days;
      $('#cDaysErr').textContent = C.daysErr;
      if (!$('#cLimits [data-climit]')) $('#cLimits').insertAdjacentHTML('beforeend',
        '<div class="lim"><label class="lbl" for="clc">Rent + commute, up to ₹</label><input type="text" inputmode="numeric" id="clc" data-climit="cost" placeholder="No limit"></div>' +
        '<div class="lim"><label class="lbl" for="clt">Longest single trip, up to</label><input type="text" inputmode="numeric" id="clt" data-climit="trip" placeholder="No limit"> min</div><span class="err" id="climErr" aria-live="polite"></span>');
      $('#clc').value = C.limits.cost; $('#clt').value = C.limits.trip;
      $('#cHomes').innerHTML = homesHTML();
      $('#cAdd').hidden = C.homes.length >= 3;
      validateAll(); results();
    }
    function validateAll() {
      C.homes.forEach(function (h, i) {
        ['rent', 'access', 'ride', 'fare', 'pass', 'feeder'].forEach(function (k) {
          var inp = $('#c' + h.id + k); if (!inp) return;
          var p = parse(h[k], FIELDS[k][2]); inp.classList.toggle('bad', !!p.err); $('#c' + h.id + k + 'e').textContent = p.err;
          inp.setAttribute('aria-invalid', !!p.err);
        });
      });
    }
    function totalsFor(h) {
      var g = function (k) { return parse(h[k], FIELDS[k] ? FIELDS[k][2] : '').v; };
      return BT.calcTotals({ id: h.id, rent: g('rent'), access: g('access'), ride: g('ride'), fareType: h.fareType, fare: g('fare'), pass: g('pass'), feeder: g('feeder') }, C.days);
    }
    function nm(h, i) { return h.name.trim() ? 'Home ' + (i + 1) + ' (' + h.name.trim() + ')' : 'Home ' + (i + 1); }
    function lims() {
      var c = parse(C.limits.cost, 'rupees'), t = parse(C.limits.trip, 'minutes');
      $('#climErr') && ($('#climErr').textContent = c.err || t.err);
      return { cost: c.v, trip: t.v };
    }
    function rows() {
      var L = lims();
      return C.homes.map(function (h, i) { var t = totalsFor(h); return { h: h, i: i, t: t, l: t.complete ? BT.checkLimits(t, L) : null, name: nm(h, i) }; });
    }
    function results() {
      var R = rows(), L = lims(), anyLimit = L.cost !== null || L.trip !== null;
      var head = '<tr><th>Each month</th>' + R.map(function (r) { return '<th>' + esc(r.name) + '</th>'; }).join('') + '</tr>';
      var row = function (label, f) { return '<tr><th>' + label + '</th>' + R.map(function (r) { return '<td>' + f(r.t) + '</td>'; }).join('') + '</tr>'; };
      var html = '<h3>Your comparison</h3><table><thead>' + head + '</thead><tbody>' +
        row('Rent', function (t) { return BT.rupees(t.rent); }) + row('Travel spending', function (t) { return BT.rupees(t.monthlyFare); }) +
        row('<b>Rent + travel</b>', function (t) { return '<b>' + BT.rupees(t.monthlyCost) + '</b>'; }) + row('One-way trip', function (t) { return BT.hm(t.oneWayMin); }) +
        row('<b>Travel time</b>', function (t) { return '<b>' + BT.hm(t.monthlyMin) + '</b>'; });
      if (anyLimit) html += '<tr><th>Your limits</th>' + R.map(function (r) {
        if (!r.l) return '<td>—</td>';
        var bits = []; if (L.cost !== null) bits.push(r.l.cost ? '<span class="ok">Cost OK</span>' : '<span class="miss">Over budget</span>');
        if (L.trip !== null) bits.push(!r.l.tripApplies ? 'Trip limit n/a' : r.l.trip ? '<span class="ok">Trip OK</span>' : '<span class="miss">Trip too long</span>');
        return '<td>' + bits.join('<br>') + '</td>';
      }).join('') + '</tr>';
      html += '</tbody></table>';
      var missing = R.filter(function (r) { return !r.t.complete; });
      if (missing.length) html += '<p class="c-note">Still unknown: ' + missing.map(function (r) { return r.name + ' needs ' + r.t.missing.join(', '); }).join('. ') + '. Blank boxes are treated as unknown, not free.</p>';
      var base = R[0];
      R.slice(1).forEach(function (r) { if (base.t.complete && r.t.complete) html += '<p class="c-sent">' + esc(BT.compareSentence(base.t, r.t, r.name).replace('It also', 'Compared with ' + base.name + ', it also')) + '</p>'; });
      if (R.some(function (r) { return r.t.passAtZero; })) html += '<p class="c-note">With no office days, a monthly pass still counts as a cost you’ve committed to.</p>';
      if (C.days === 0) html += '<p class="c-note">With no office days, travel time is zero and the trip limit doesn’t apply.</p>';
      $('#cResults').innerHTML = html;
    }
    function onInput(e) {
      var t = e.target, i = t.getAttribute('data-h'), k = t.getAttribute('data-k');
      if (t.id === 'cDays') {
        var p = parse(t.value, 'days');
        if (t.value.trim() === '' || p.err || p.v > 31) { C.daysErr = 'Enter a whole number from 0 to 31.'; $('#cDaysErr').textContent = C.daysErr; return; }
        C.daysErr = ''; C.days = p.v; $('#cDaysErr').textContent = '';
        $$('#cPresets button').forEach(function (b) { b.setAttribute('aria-pressed', +b.textContent === C.days); });
        results(); return;
      }
      if (t.hasAttribute('data-climit')) { C.limits[t.getAttribute('data-climit')] = t.value; results(); return; }
      if (i === null || !k) return;
      C.homes[+i][k] = t.value;
      if (k === 'fareType') { render(); var r = $('input[name="ft' + C.homes[+i].id + '"][value="' + t.value + '"]'); if (r) r.focus(); return; }
      validateAll(); results();
    }
    function textOut() {
      var R = rows(), L = lims(), out = ['BETWEEN TIDES · MY COMPARISON', 'Office days a month: ' + C.days, 'Limits: ' + (L.cost === null ? 'no cost limit' : 'rent + commute up to ' + BT.rupees(L.cost)) + ', ' + (L.trip === null ? 'no trip limit' : 'trips up to ' + L.trip + ' min'), ''];
      R.forEach(function (r) {
        out.push(r.name, '  Rent: ' + BT.rupees(r.t.rent), '  Travel spending: ' + BT.rupees(r.t.monthlyFare), '  Rent + travel: ' + BT.rupees(r.t.monthlyCost),
          '  One-way trip: ' + BT.hm(r.t.oneWayMin), '  Travel time a month: ' + BT.hm(r.t.monthlyMin) + (r.t.complete ? '' : '  (missing: ' + r.t.missing.join(', ') + ')'), '');
      });
      out.push('Assumes the trip home matches the trip in. Not included: deposits, brokerage, utilities, maintenance. Made with Between Tides; nothing was sent anywhere.');
      return out.join('\n');
    }
    return {
      render: render,
      setDays: function (d) { C.days = d; C.daysErr = ''; render(); },
      addHome: function () { if (C.homes.length < 3) { C.homes.push(blank()); render(); var f = $('#c' + C.homes[2].id + 'name'); if (f) f.focus(); } },
      removeHome: function (i) { C.homes.splice(i, 1); render(); $('#cAdd').focus(); },
      loadSample: function () { C.homes = sample(); C.days = 20; C.daysErr = ''; C.limits = { cost: '', trip: '' }; render(); },
      clearAll: function () { C.homes = [blank(), blank()]; C.days = 20; C.daysErr = ''; C.limits = { cost: '', trip: '' }; render(); var f = $('#c' + C.homes[0].id + 'name'); if (f) f.focus(); },
      print: function () { $('#printArea').innerHTML = '<div class="calc">' + $('#cResults').innerHTML + '<p class="c-note">Office days: ' + C.days + '. Made with Between Tides.</p></div>'; window.print(); },
      download: function () { save('Between-Tides-my-comparison.txt', textOut()); },
      _init: function () { $('#calc').addEventListener('input', onInput); $('#calc').addEventListener('change', function (e) { if (e.target.getAttribute('data-k') === 'fareType') onInput(e); }); },
      _rows: rows
    };
  })();
  window.Calc = Calc;
  Calc._init();
  init();
})();
