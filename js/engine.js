/* Between Tides: one calculation engine for the story and the calculator.
   Fictional teaching values. Leg data is stored once; every total is derived. */
(function (root) {
  'use strict';

  // One-way legs, door to desk. Minutes and INR. Walks and waits cost nothing.
  var STORY_HOMES = [
    { id: 'A', title: 'Renew near the studio', short: 'Stay and renew', rent: 27000, colour: 'petrol',
      legs: [
        { mode: 'walk', label: 'Walk to the station', min: 8, fare: 0 },
        { mode: 'wait', label: 'Wait on the platform', min: 4, fare: 0 },
        { mode: 'train', label: 'Direct train', min: 13, fare: 40, main: true },
        { mode: 'walk', label: 'Walk to the studio', min: 5, fare: 0 }
      ] },
    { id: 'B', title: 'Move farther out', short: 'Metro-connected flat', rent: 22000, colour: 'terracotta',
      legs: [
        { mode: 'walk', label: 'Walk to the bus stop', min: 9, fare: 0 },
        { mode: 'wait', label: 'Wait for the bus', min: 6, fare: 0, delayable: true },
        { mode: 'bus', label: 'Feeder bus', min: 15, fare: 30 },
        { mode: 'change', label: 'Interchange and wait', min: 10, fare: 0 },
        { mode: 'metro', label: 'Metro', min: 34, fare: 75, main: true },
        { mode: 'walk', label: 'Walk to the studio', min: 10, fare: 0 }
      ] },
    { id: 'C', title: 'A different direct line', short: 'Direct-train flat', rent: 24500, colour: 'saffron',
      legs: [
        { mode: 'walk', label: 'Walk to the station', min: 7, fare: 0 },
        { mode: 'wait', label: 'Wait on the platform', min: 5, fare: 0 },
        { mode: 'train', label: 'Direct train', min: 24, fare: 55, main: true },
        { mode: 'walk', label: 'Walk to the studio', min: 6, fare: 0 }
      ] }
  ];
  var LATE_BUS_MIN = 10;      // extra inbound wait per workday, Home B only
  var DEFAULT_DAYS = 20;
  var DEFAULT_LIMITS = { cost: 27000, trip: 45 };

  function sum(a, f) { var t = 0; for (var i = 0; i < a.length; i++) t += f(a[i]); return t; }
  function oneWayMin(h) { return sum(h.legs, function (l) { return l.min; }); }
  function oneWayFare(h) { return sum(h.legs, function (l) { return l.fare; }); }
  function mainLeg(h) { for (var i = 0; i < h.legs.length; i++) if (h.legs[i].main) return h.legs[i]; return h.legs[0]; }

  /* Story totals for one home.
     monthly fare = 2 x D x F; monthly minutes = D x (2M + inbound delay). */
  function storyTotals(h, days, lateBus) {
    var M = oneWayMin(h), F = oneWayFare(h), D = days;
    var delay = (lateBus && h.id === 'B') ? LATE_BUS_MIN : 0;
    var fares = 2 * D * F;
    return {
      id: h.id, rent: h.rent, oneWayMin: M, oneWayFare: F, delay: delay,
      dailyMin: D > 0 ? 2 * M + delay : 0, dailyFare: D > 0 ? 2 * F : 0,
      monthlyFare: fares, monthlyCost: h.rent + fares,
      monthlyMin: D * (2 * M + delay),
      longestTrip: M + delay, commutes: D > 0
    };
  }

  /* Calculator totals. Blank values are unknown (null), never free.
     fareType 'trip': one-way fare each way. 'pass': monthly pass plus optional one-way feeder fare.
     A pass is a committed monthly expense, so it still counts when office days are zero. */
  function calcTotals(home, days) {
    var D = days, issues = [];
    function need(v, label) { if (v === null || v === undefined || v === '' || isNaN(v)) { issues.push(label); return null; } return v; }
    var rent = need(home.rent, 'rent');
    var access = need(home.access, 'walking and waiting time');
    var ride = need(home.ride, 'ride time');
    var monthlyFare = null, perTripFare = null;
    if (home.fareType === 'pass') {
      var pass = need(home.pass, 'monthly pass');
      var feeder = (home.feeder === null || home.feeder === undefined || home.feeder === '') ? 0 : home.feeder;
      if (pass !== null) { monthlyFare = pass + 2 * D * feeder; perTripFare = feeder; }
    } else {
      var fare = need(home.fare, 'one-way fare');
      if (fare !== null) { monthlyFare = 2 * D * fare; perTripFare = fare; }
    }
    var M = (access !== null && ride !== null) ? access + ride : null;
    return {
      id: home.id, complete: issues.length === 0, missing: issues,
      rent: rent, oneWayMin: M, oneWayFare: perTripFare,
      monthlyFare: monthlyFare,
      monthlyCost: (rent !== null && monthlyFare !== null) ? rent + monthlyFare : null,
      monthlyMin: M !== null ? D * 2 * M : null,
      longestTrip: M, commutes: D > 0, passAtZero: home.fareType === 'pass' && D === 0
    };
  }

  /* Which limits a set of totals meets. A null limit means "no limit".
     With zero office days the trip limit does not apply. */
  function checkLimits(t, limits) {
    var costOk = (limits.cost === null || t.monthlyCost === null) ? null : t.monthlyCost <= limits.cost;
    if (limits.cost === null) costOk = true;
    var tripApplies = limits.trip !== null && t.commutes;
    var tripOk = !tripApplies ? true : (t.longestTrip === null ? null : t.longestTrip <= limits.trip);
    return { cost: costOk, trip: tripOk, tripApplies: tripApplies, fits: costOk === true && tripOk === true };
  }

  /* ---------- formatting ---------- */
  function rupees(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    var neg = n < 0, s = String(Math.round(Math.abs(n)));
    var last3 = s.slice(-3), rest = s.slice(0, -3);
    if (rest) rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',';
    return (neg ? '−' : '') + '₹' + rest + last3;
  }
  function hm(min) {
    if (min === null || min === undefined || isNaN(min)) return '—';
    min = Math.round(min);
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 0) return m + ' min';
    return m === 0 ? h + ' h' : h + ' h ' + m + ' min';
  }
  function hoursWords(min) {
    min = Math.round(Math.abs(min));
    var h = Math.floor(min / 60), m = min % 60;
    var hs = h === 1 ? '1 hour' : h + ' hours', ms = m === 1 ? '1 minute' : m + ' minutes';
    if (h === 0) return ms; if (m === 0) return hs; return hs + ' ' + ms;
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  /* Plain-language comparison of "other" against "base", e.g. B against A. */
  function compareSentence(baseT, otherT, otherName) {
    if (baseT.monthlyCost === null || otherT.monthlyCost === null) return '';
    var dc = otherT.monthlyCost - baseT.monthlyCost, dt = otherT.monthlyMin - baseT.monthlyMin;
    var money = dc < 0 ? otherName + ' saves ' + rupees(-dc) + ' a month after fares.'
      : dc > 0 ? otherName + ' costs ' + rupees(dc) + ' more a month after fares.'
      : otherName + ' costs the same each month after fares.';
    var time;
    if (!otherT.commutes) time = 'With no office days, neither home adds travel time.';
    else time = dt > 0 ? 'It also adds ' + hoursWords(dt) + ' of travel.'
      : dt < 0 ? 'It also saves ' + hoursWords(dt) + ' of travel.'
      : 'Travel time is the same.';
    return money + ' ' + time;
  }

  var api = { STORY_HOMES: STORY_HOMES, LATE_BUS_MIN: LATE_BUS_MIN, DEFAULT_DAYS: DEFAULT_DAYS, DEFAULT_LIMITS: DEFAULT_LIMITS,
    oneWayMin: oneWayMin, oneWayFare: oneWayFare, mainLeg: mainLeg, storyTotals: storyTotals, calcTotals: calcTotals,
    checkLimits: checkLimits, rupees: rupees, hm: hm, hoursWords: hoursWords, plural: plural, compareSentence: compareSentence };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BT = api;
})(this);
