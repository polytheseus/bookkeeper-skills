// Christmas closure email builder for UK bookkeeping and accounting
// practices: from the last day open, the day back, the nation and the
// services clients use, it writes the client email (closing dates, a
// send-it-by date, the deadlines over the break in plain words), lists the
// bank holidays and working days lost, and flags deadlines that fall while
// the office is shut. Runs in the browser and in node (module.exports) for
// tests. Nothing typed is sent anywhere.
//
// Sources (gov.uk content API, checked 3 December 2026):
//   bank holidays: gov.uk/bank-holidays.json (same lists as month-end.js)
//   Self Assessment: gov.uk/self-assessment-tax-returns/deadlines (31 January
//     online; 30 December to pay through a tax code); gov.uk/pay-self-
//     assessment-tax-bill (weekend or bank holiday: money must reach HMRC on
//     the last working day before, unless Faster Payments or card)
//   Corporation Tax: gov.uk/pay-corporation-tax (9 months and 1 day after the
//     accounting period; same weekend rule, Faster Payments excepted);
//     gov.uk/company-tax-returns (return 12 months after the period)
//   Companies House: gov.uk/prepare-file-annual-accounts-for-limited-company
//     (private company accounts 9 months after the financial year ends)
//   VAT: gov.uk/submit-vat-return (1 calendar month and 7 days; return and
//     payment by the deadline even on a weekend or bank holiday)
//   PAYE: 22nd electronic (19th by post); CIS return 19th (as month-end.js)
// Upkeep: add the next year's bank holidays each October with month-end.js.
(function () {
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var HOLIDAYS = {
    ew: ["2026-01-01", "2026-04-03", "2026-04-06", "2026-05-04", "2026-05-25", "2026-08-31", "2026-12-25", "2026-12-28",
      "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28",
      "2028-01-03", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-08-28", "2028-12-25", "2028-12-26"],
    sc: ["2026-01-01", "2026-01-02", "2026-04-03", "2026-05-04", "2026-05-25", "2026-06-15", "2026-08-03", "2026-11-30", "2026-12-25", "2026-12-28",
      "2027-01-01", "2027-01-04", "2027-03-26", "2027-05-03", "2027-05-31", "2027-08-02", "2027-11-30", "2027-12-27", "2027-12-28",
      "2028-01-03", "2028-01-04", "2028-04-14", "2028-05-01", "2028-05-29", "2028-08-07", "2028-11-30", "2028-12-25", "2028-12-26"],
    ni: ["2026-01-01", "2026-03-17", "2026-04-03", "2026-04-06", "2026-05-04", "2026-05-25", "2026-07-13", "2026-08-31", "2026-12-25", "2026-12-28",
      "2027-01-01", "2027-03-17", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-07-12", "2027-08-30", "2027-12-27", "2027-12-28",
      "2028-01-03", "2028-03-17", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-07-12", "2028-08-28", "2028-12-25", "2028-12-26"]
  };
  // HMRC's payment rules follow England and Wales bank holidays.
  var HMRC_HOL = HOLIDAYS.ew;
  var HOL_FROM = "2026-01-01", HOL_TO = "2028-12-31";

  function d(y, m, day) { return new Date(Date.UTC(y, m, day)); }
  function iso(dt) { return dt.toISOString().slice(0, 10); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); if (!m) return null; var dt = d(+m[1], +m[2] - 1, +m[3]); return iso(dt) === s ? dt : null; }
  function addDays(dt, n) { return new Date(dt.getTime() + n * 86400000); }
  function nice(dt) { return DAYS[dt.getUTCDay()] + " " + dt.getUTCDate() + " " + MONTHS[dt.getUTCMonth()]; }
  function niceY(dt) { return nice(dt) + " " + dt.getUTCFullYear(); }
  function isWorking(dt, hol) { var w = dt.getUTCDay(); return w !== 0 && w !== 6 && hol.indexOf(iso(dt)) < 0; }
  function prevWorking(dt, hol) { dt = addDays(dt, -1); while (!isWorking(dt, hol)) dt = addDays(dt, -1); return dt; }
  function workingBefore(dt, n, hol) { for (var i = 0; i < n; i++) dt = prevWorking(dt, hol); return dt; }

  // Deadlines around a Christmas break that starts in December of year y.
  // inBreak: falls on a day the office is shut (after lastOpen, before reopen).
  function deadlines(y, s, by) {
    var out = [];
    function add(key, dt, client, check) { out.push({ key: key, date: dt, client: client, check: check }); }
    if (s.sa) {
      add("sa-code", d(y, 11, 30), null,
        "Self Assessment: last day to file online and have a balance under £3,000 collected through the client's tax code, for clients who qualify (employed or on a pension). File those before you close.");
      var jan31 = d(y + 1, 0, 31), payBy = isWorking(jan31, HMRC_HOL) ? jan31 : prevWorking(jan31, HMRC_HOL);
      add("sa", jan31,
        "Self Assessment: your " + (y - 1) + " to " + y + " tax return and any tax you owe are due by " + niceY(jan31) + "." +
        (payBy.getTime() !== jan31.getTime() ? " That's a " + DAYS[jan31.getUTCDay()] + ", so if you pay by Faster Payments or card it can still go on the 31st, but any other way must reach HMRC by " + nice(payBy) + "." : ""),
        null);
    }
    if (s.payroll) {
      add("paye", d(y + 1, 0, 22),
        "Payroll: if you pay staff while we're closed, tell us any changes by " + by + " so we can run it before we close. PAYE and National Insurance for the tax month to 5 January are due to HMRC by " + niceY(d(y + 1, 0, 22)) + ".",
        "Payroll: run payrolls with a pay day in the break before you close, and send each Full Payment Submission on or before its pay day.");
    }
    if (s.cis) {
      add("cis", d(y + 1, 0, 19),
        "CIS: the monthly return for the month to 5 January is due by " + niceY(d(y + 1, 0, 19)) + ", and CIS deductions are paid to HMRC with PAYE by " + nice(d(y + 1, 0, 22)) + ".",
        null);
    }
    if (s.vat) {
      add("vat", d(y + 1, 0, 7),
        "VAT: returns for quarters ending 30 November are due, with the payment, by " + niceY(d(y + 1, 0, 7)) + ". Please send your November records by " + by + ".",
        "VAT: November quarter returns and payments must reach HMRC by " + niceY(d(y + 1, 0, 7)) + " (no extra time for weekends or bank holidays).");
    }
    if (s.ltd) {
      var dec31 = d(y, 11, 31), jan1 = d(y + 1, 0, 1), ctBy = isWorking(jan1, HMRC_HOL) ? jan1 : prevWorking(jan1, HMRC_HOL);
      add("ch", dec31,
        "Companies House: accounts for companies with a 31 March " + y + " year end must be filed by " + niceY(dec31) + ".",
        "Companies House: private company accounts for 31 March " + y + " year ends, and Company Tax Returns for 31 December " + (y - 1) + " year ends, are due " + niceY(dec31) + ". File them before you close.");
      add("ct", jan1,
        "Corporation Tax: for a 31 March " + y + " year end it's due by " + niceY(jan1) + "." +
        (ctBy.getTime() !== jan1.getTime() ? " That's " + (jan1.getUTCDay() % 6 === 0 ? "a " + DAYS[jan1.getUTCDay()] : "a bank holiday") + ", so unless you pay by Faster Payments it must reach HMRC by " + niceY(ctBy) + "." : ""),
        "Corporation Tax for 31 March " + y + " year ends is due " + niceY(jan1) + (ctBy.getTime() !== jan1.getTime() ? " (money must reach HMRC by " + niceY(ctBy) + " unless paid by Faster Payments)" : "") + ". Remind those clients to pay before you close.");
    }
    return out;
  }

  function build(o) {
    var res = { warnings: [], checks: [] };
    var hol = HOLIDAYS[o.nation] || HOLIDAYS.ew;
    var last = parse(o.lastOpen), back = parse(o.reopen);
    if (!last || !back) { res.error = "Enter the last day you're open and the day you're back."; return res; }
    if (back.getTime() <= last.getTime()) { res.error = "The day you're back has to be after the last day you're open."; return res; }
    var gap = Math.round((back - last) / 86400000) - 1;
    if (gap < 1) { res.error = "There are no days closed between those dates."; return res; }
    if (gap > 31) res.warnings.push("That's a break of " + gap + " days. Check the dates.");
    if (iso(last) < HOL_FROM || iso(back) > HOL_TO) res.warnings.push("This builder knows bank holidays for 2026 to 2028 only, so outside those years it counts weekends only.");
    if (!isWorking(back, hol)) res.warnings.push("The day you're back, " + niceY(back) + ", is a weekend or bank holiday. Check it.");
    if (!isWorking(last, hol)) res.warnings.push("The last day you're open, " + niceY(last) + ", is a weekend or bank holiday. Check it.");
    var y = last.getUTCMonth() === 0 ? last.getUTCFullYear() - 1 : last.getUTCFullYear();

    // The break: bank holidays inside it and working days lost.
    var hols = [], lost = 0;
    for (var t = addDays(last, 1); t < back; t = addDays(t, 1)) {
      if (hol.indexOf(iso(t)) >= 0) hols.push(t);
      else if (isWorking(t, hol)) lost++;
    }
    res.closedFrom = iso(addDays(last, 1)); res.daysClosed = gap; res.workingDaysLost = lost;
    res.bankHolidays = hols.map(niceY);

    var n = Math.max(0, Math.min(15, parseInt(o.cutoffDays, 10) || 0));
    var cutoff = n ? workingBefore(last, n, hol) : last;
    res.cutoff = iso(cutoff); res.cutoffLabel = niceY(cutoff);

    var s = o.services || {};
    var dl = deadlines(y, s, nice(cutoff));
    var inBreak = function (dt) { return dt > last && dt < back; };
    dl.forEach(function (x) {
      x.inBreak = inBreak(x.date);
      x.soonAfter = !x.inBreak && x.date >= back && (x.date - back) / 86400000 <= 7;
      var pre = x.inBreak ? "Falls while you're closed: " : x.soonAfter ? "Due within a week of reopening: " : "";
      if (x.check) res.checks.push(pre + x.check);
      else if (pre) res.checks.push(pre + x.client);
    });
    var sa = null;
    if (s.sa && o.saBy) {
      sa = parse(o.saBy);
      if (!sa) res.warnings.push("The Self Assessment records date isn't a real date, so it's left out.");
      else if (sa > d(y + 1, 0, 31)) { res.warnings.push("The Self Assessment records date is after 31 January, so it's left out."); sa = null; }
      else if (inBreak(sa)) res.warnings.push("The Self Assessment records date falls while you're closed. Clients can still send things, but you won't see them until " + niceY(back) + ".");
      else if (!isWorking(sa, hol)) res.warnings.push("The Self Assessment records date is a weekend or bank holiday.");
    }
    res.checks.push("Set an out-of-office reply that gives the day you're back and the emergency contact, if any.");
    res.deadlines = dl.map(function (x) { return { key: x.key, date: iso(x.date), label: niceY(x.date), inBreak: x.inBreak }; });

    // The email.
    var practice = (o.practice || "").trim() || "[practice name]";
    var sender = (o.sender || "").trim() || "[your name]";
    var L = [];
    res.subject = "Christmas opening times: closed " + nice(addDays(last, 1)) + ", back " + nice(back);
    L.push("Hi [client name],");
    L.push("");
    var em = (o.emergency || "").trim();
    L.push("A quick note on our Christmas opening times. We close at the end of " + niceY(last) + " and we're back on " + niceY(back) + ". " + (em ? "We won't be checking emails or answering calls while we're closed. If something really can't wait, " + em.replace(/\.$/, "") + "."
      : "We won't be checking emails or answering calls while we're closed, and we'll reply to everything that comes in when we're back."));
    L.push("");
    L.push("If you need anything from us before the break, please send it by " + niceY(cutoff) + ". Anything after that we'll pick up in the new year.");
    var lines = dl.filter(function (x) { return x.client; }).sort(function (a, b) { return a.date - b.date; });
    if (lines.length || sa) {
      L.push("");
      L.push("Dates that matter over the break:");
      lines.forEach(function (x) {
        var line = x.client;
        if (x.key === "sa" && sa) line += " To make sure we can file yours in time, please send us everything by " + niceY(sa) + ".";
        L.push("- " + line);
      });
    }
    L.push("");
    L.push("Thank you for working with us this year. Have a lovely Christmas and a happy new year.");
    L.push("");
    L.push(sender);
    L.push(practice);
    res.email = L.join("\n");
    res.text = "Subject: " + res.subject + "\n\n" + res.email;
    return res;
  }

  var api = { build: build, HOLIDAYS: HOLIDAYS };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function read() {
    var sv = {};
    Array.prototype.forEach.call(document.querySelectorAll("input[name=cc-svc]"), function (b) { sv[b.value] = b.checked; });
    return {
      nation: $("cc-nation").value, lastOpen: $("cc-last").value, reopen: $("cc-back").value, cutoffDays: $("cc-cutoff").value,
      services: sv, saBy: $("cc-saby").value, practice: $("cc-practice").value, sender: $("cc-sender").value, emergency: $("cc-emergency").value
    };
  }
  function run() {
    var res = build(read()), out = $("cc-out");
    if (res.error) { out.innerHTML = "<p class=\"qb-warn\">" + esc(res.error) + "</p>"; return; }
    var h = "<p class=\"qb-due\"><strong>Closed " + res.daysClosed + " days, " + res.workingDaysLost + " of them working days" +
      (res.bankHolidays.length ? " (plus " + res.bankHolidays.length + " bank holiday" + (res.bankHolidays.length > 1 ? "s" : "") + ")" : "") +
      ". Send-it-by date for clients: " + esc(res.cutoffLabel) + ".</strong></p>";
    res.warnings.forEach(function (w) { h += "<p class=\"qb-warn\">" + esc(w) + "</p>"; });
    if (res.bankHolidays.length) h += "<p class=\"small\">Bank holidays in the break: " + esc(res.bankHolidays.join(", ")) + ".</p>";
    h += "<h3>Before you close</h3><ul>" + res.checks.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>";
    h += "<h3>The email</h3><p><strong>Subject:</strong> " + esc(res.subject) + "</p><pre class=\"email\">" + esc(res.email) + "</pre>";
    h += "<p><button type=\"button\" id=\"cc-copy\">Copy the email</button> <button type=\"button\" id=\"cc-print\" class=\"ghost\">Print</button> <span id=\"cc-msg\" aria-live=\"polite\"></span></p>";
    h += "<p class=\"small\">Check the dates against your own diary and each client's year end before you send. Replace [client name], or send it as a mail merge.</p>";
    out.innerHTML = h;
    $("cc-copy").onclick = function () {
      var msg = $("cc-msg");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(res.text).then(function () { msg.textContent = "Copied."; }, function () { msg.textContent = "Select the text and copy it."; });
      else msg.textContent = "Select the text and copy it.";
    };
    $("cc-print").onclick = function () { window.print(); };
  }
  function syncSa() { $("cc-saby-row").hidden = !document.querySelector("input[name=cc-svc][value=sa]").checked; }
  document.addEventListener("DOMContentLoaded", function () {
    if (!$("cc-go")) return;
    $("cc-go").addEventListener("click", run);
    document.querySelector("input[name=cc-svc][value=sa]").addEventListener("change", syncSa);
    syncSa();
  });
})();
