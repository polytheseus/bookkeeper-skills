/* Client tax bill email builder (runs in the browser; nothing is sent anywhere).
 * Rules from gov.uk/understand-self-assessment-bill/payments-on-account and
 * gov.uk/pay-self-assessment-tax-bill (checked 2026-12-22):
 * - each payment on account is half of last year's Income Tax + Class 4 NI owed through Self Assessment,
 *   due 31 January and 31 July
 * - none are due if that was under £1,000, or if more than 80% of the year's tax was collected at source
 * - student loan, Capital Gains Tax and voluntary Class 2 go in the balancing payment, not in payments on account
 * - 31 January 2027 is a Sunday and 31 July 2027 a Saturday: Faster Payments and card can go on the day,
 *   anything else must reach HMRC on the last working day before
 * Same payment-on-account maths as sellertaxcalculator.co.uk's pao.js. Tests: node test-bill-email.js */
(function () {
  "use strict";
  var YEAR = "2025 to 2026", NEXT = "2026 to 2027";
  var JAN = "Sunday 31 January 2027", JAN_EARLY = "Friday 29 January 2027";
  var JUL = "Saturday 31 July 2027", JUL_EARLY = "Friday 30 July 2027";

  function num(v) { var n = Number(String(v == null ? "" : v).replace(/[£,\s]/g, "")); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function half(x) { return Math.floor(Math.round(x * 100) / 2) / 100; } // rounded down to the penny
  function gbp(n) { return "£" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  function build(input) {
    var bill = num(input.bill), source = num(input.atSource), made = num(input.poaMade);
    var sl = num(input.studentLoan), cgt = num(input.cgt), c2 = num(input.class2);
    var lowerRaw = input.expectedNext, lower = (lowerRaw === "" || lowerRaw == null) ? null : num(lowerRaw);
    var name = String(input.name || "").trim() || "[client name]";
    var utr = String(input.utr || "").replace(/\D/g, "");
    var sender = String(input.sender || "").trim() || "[your name]";
    var practice = String(input.practice || "").trim();
    var res = { warnings: [], notes: [] };
    if (!bill && !sl && !cgt && !c2) { res.error = "Enter the Income Tax and Class 4 figure from the tax calculation (or a student loan, CGT or Class 2 amount)."; return res; }
    if (utr && utr.length !== 10) res.warnings.push("A UTR has 10 digits; this one has " + utr.length + ". The payment reference line is left out.");
    if (utr.length !== 10) utr = "";

    var under = bill < 1000, mostly = source > 0 && source > 0.8 * (bill + source);
    var needed = !under && !mostly;
    var poa = needed ? half(bill) : 0;
    var extras = r2(sl + cgt + c2);
    var balance = r2(bill - made);           // Income Tax + Class 4 left after payments on account (negative = overpaid)
    var overpaid = balance < 0 ? -balance : 0;
    var janBefore = r2(Math.max(0, balance) + extras + poa);
    var jan = r2(Math.max(0, janBefore - overpaid));
    var refund = r2(Math.max(0, overpaid - (extras + poa)));
    var first = made === 0;
    var reduced = (needed && lower !== null && lower < bill) ? half(lower) : null;

    res.needed = needed; res.reason = under ? "under1000" : (mostly ? "mostlyAtSource" : "due");
    res.poa = poa; res.jan = jan; res.july = poa; res.balance = balance; res.overpaid = overpaid; res.refund = refund;
    res.firstYear = first && needed; res.reducedPoa = reduced;

    if (first && needed) res.warnings.push("First year of payments on account: the January bill is the whole " + YEAR + " bill plus half of it again. This is the email clients ring about, so the explainer paragraph is in.");
    if (!first && made > bill && bill > 0) res.notes.push("Payments on account (" + gbp(made) + ") were more than the " + YEAR + " Income Tax and Class 4 (" + gbp(bill) + "): the " + gbp(overpaid) + " difference comes off the January bill.");
    if (mostly) res.notes.push("More than 80% of the tax was collected at source, so no payments on account for " + NEXT + ".");
    if (under && bill > 0) res.notes.push("The Self Assessment Income Tax and Class 4 is under £1,000, so no payments on account for " + NEXT + ".");
    if (lower !== null && needed && lower >= bill) res.notes.push("The expected " + NEXT + " figure isn't lower than " + YEAR + "'s, so the email doesn't offer a reduction.");
    if (sl || cgt || c2) res.notes.push("Student loan, Capital Gains Tax and voluntary Class 2 are in the January payment only: they never go into payments on account.");

    // Lines that make up the January payment
    var parts = [];
    if (balance > 0) parts.push([first ? "your " + YEAR + " Income Tax and National Insurance" : "the rest of your " + YEAR + " Income Tax and National Insurance (" + gbp(bill) + " less the " + gbp(made) + " you've already paid on account)", balance]);
    if (sl) parts.push(["student loan repayments for " + YEAR, sl]);
    if (cgt) parts.push(["Capital Gains Tax for " + YEAR, cgt]);
    if (c2) parts.push(["voluntary Class 2 National Insurance for " + YEAR, c2]);
    if (poa) parts.push(["your first payment on account towards " + NEXT + " (half of " + gbp(bill) + ")", poa]);
    if (overpaid) parts.push(["less what you overpaid on account for " + YEAR, -overpaid]);
    res.parts = parts;

    res.subject = jan > 0 ? "Your " + YEAR + " tax bill: " + gbp(jan) + " to pay by 31 January" : "Your " + YEAR + " tax return: nothing to pay in January";
    var L = [];
    L.push("Hi " + name + ",");
    L.push("");
    L.push("Your " + YEAR + " tax return is ready. Here's what you need to pay and when.");
    L.push("");
    if (jan > 0) {
      L.push("By " + JAN + ": " + gbp(jan));
      if (parts.length > 1) parts.forEach(function (p) { L.push("- " + (p[1] < 0 ? "−" + gbp(-p[1]) : gbp(p[1])) + ": " + p[0]); });
      else L.push("This is " + parts[0][0] + ".");
    } else {
      L.push("There's nothing to pay in January: the payments on account you've made cover your " + YEAR + " bill" + (poa ? " and the first payment towards " + NEXT : "") + ".");
      if (refund > 0) L.push("You've paid " + gbp(refund) + " more than you owe. You can claim that back from HMRC, and we can do it for you once the return is filed.");
    }
    if (poa) {
      L.push("");
      L.push("By " + JUL + ": " + gbp(poa) + ", your second payment on account towards " + NEXT + ".");
    }
    if (first && needed) {
      L.push("");
      L.push("Why January is more than your " + YEAR + " bill: once your tax through Self Assessment is £1,000 or more, HMRC asks for advance payments towards the next year, called payments on account. Each one is half of this year's bill, paid in January and July. This first year feels like paying twice, but it doesn't keep happening: from next year, January is just any balance left over plus the next advance payment.");
    } else if (poa) {
      L.push("");
      L.push("The two payments on account are advance payments towards your " + NEXT + " bill, each half of this year's. When we do next year's return, we'll take them off.");
    } else if (bill > 0 && !needed) {
      L.push("");
      L.push(under ? "Because your tax through Self Assessment is under £1,000, you don't need to make advance payments (payments on account) towards " + NEXT + "."
        : "Because most of your tax is already taken through PAYE, you don't need to make advance payments (payments on account) towards " + NEXT + ".");
    }
    if (reduced !== null) {
      L.push("");
      L.push("You mentioned " + NEXT + " is likely to be lower. If your tax for that year will be around " + gbp(lower) + ", we can ask HMRC to cut each payment on account to " + gbp(reduced) + " (from " + gbp(poa) + "). If it turns out higher, HMRC charges interest on the shortfall, so let's only do it if you're fairly sure. Let me know and I'll sort it.");
    }
    if (jan > 0) {
      L.push("");
      L.push("How to pay: 31 January is a Sunday. Online or telephone banking (Faster Payments) and debit card payments can still be made that day; anything else (Bacs, CHAPS or a cheque) must reach HMRC by " + JAN_EARLY + "." +
        (poa ? " The same goes for July: " + JUL + ", so by " + JUL_EARLY + " unless you pay by Faster Payments or card." : ""));
      L.push(utr ? "Your payment reference is " + utr + "K (your tax reference with a K on the end)." : "Your payment reference is your 10-digit tax reference (UTR) with a K on the end.");
      if (input.ttp) L.push("If you can't pay it all by the deadline, tell me before 31 January: HMRC can often agree a monthly payment plan, but interest still runs on anything paid late.");
    }
    L.push("");
    L.push("Any questions, just reply to this email.");
    L.push("");
    L.push(sender);
    if (practice) L.push(practice);
    res.email = L.join("\n");
    res.text = "Subject: " + res.subject + "\n\n" + res.email;
    return res;
  }

  var api = { build: build, half: half };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function read() {
    return {
      name: $("be-name").value, bill: $("be-bill").value, atSource: $("be-source").value, poaMade: $("be-made").value,
      studentLoan: $("be-sl").value, cgt: $("be-cgt").value, class2: $("be-c2").value, expectedNext: $("be-next").value,
      utr: $("be-utr").value, ttp: $("be-ttp").checked, sender: $("be-sender").value, practice: $("be-practice").value
    };
  }
  function run() {
    var res = build(read()), out = $("be-out");
    if (res.error) { out.innerHTML = "<p class=\"qb-warn\">" + esc(res.error) + "</p>"; return; }
    var h = "<p class=\"qb-due\"><strong>" + (res.jan > 0 ? gbp(res.jan) + " by 31 January 2027" : "Nothing to pay in January") +
      (res.july ? ", then " + gbp(res.july) + " by 31 July 2027" : "") + ".</strong></p>";
    res.warnings.forEach(function (w) { h += "<p class=\"qb-warn\">" + esc(w) + "</p>"; });
    if (res.notes.length) h += "<ul class=\"small\">" + res.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
    h += "<h3>The email</h3><p><strong>Subject:</strong> " + esc(res.subject) + "</p><pre class=\"email\">" + esc(res.email) + "</pre>";
    h += "<p><button type=\"button\" id=\"be-copy\">Copy the email</button> <button type=\"button\" id=\"be-print\" class=\"ghost\">Print</button> <span id=\"be-msg\" aria-live=\"polite\"></span></p>";
    h += "<p class=\"small\">Check every figure against the client's tax calculation (SA302 or your software's summary) and their HMRC statement before you send.</p>";
    out.innerHTML = h;
    $("be-copy").onclick = function () {
      var msg = $("be-msg");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(res.text).then(function () { msg.textContent = "Copied."; }, function () { msg.textContent = "Select the text and copy it."; });
      else msg.textContent = "Select the text and copy it.";
    };
    $("be-print").onclick = function () { window.print(); };
  }
  document.addEventListener("DOMContentLoaded", function () {
    if (!$("be-go")) return;
    $("be-go").addEventListener("click", run);
  });
})();
