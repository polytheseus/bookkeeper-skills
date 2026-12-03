// node tests/test-christmas-closure.js
var cc = require("../docs/guides/christmas-closure.js");
var pass = 0, fail = 0;
function eq(name, got, want) {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}
function ok(name, cond) { eq(name, !!cond, true); }
function inc(s, sub) { return s.indexOf(sub) >= 0; }
var ALL = { sa: true, payroll: true, vat: true, ltd: true, cis: true };

// Christmas 2026, England and Wales: open to Wed 23 Dec, back Mon 4 Jan 2027.
var r = cc.build({ nation: "ew", lastOpen: "2026-12-23", reopen: "2027-01-04", cutoffDays: 5, services: ALL, saBy: "2027-01-15", practice: "Brook Books", sender: "Sam" });
eq("no error", r.error, undefined);
eq("days closed", r.daysClosed, 11);
eq("bank holidays", r.bankHolidays, ["Friday 25 December 2026", "Monday 28 December 2026", "Friday 1 January 2027"]);
eq("working days lost", r.workingDaysLost, 4);
eq("cutoff 5 wd", r.cutoff, "2026-12-16");
eq("no warnings", r.warnings, []);
eq("subject", r.subject, "Christmas opening times: closed Thursday 24 December, back Monday 4 January");
ok("close line", inc(r.email, "We close at the end of Wednesday 23 December 2026 and we're back on Monday 4 January 2027."));
ok("send by", inc(r.email, "please send it by Wednesday 16 December 2026"));
ok("sa sunday", inc(r.email, "due by Sunday 31 January 2027. That's a Sunday, so if you pay by Faster Payments or card it can still go on the 31st, but any other way must reach HMRC by Friday 29 January."));
ok("sa year", inc(r.email, "your 2025 to 2026 tax return"));
ok("sa records date", inc(r.email, "please send us everything by Friday 15 January 2027."));
ok("paye", inc(r.email, "due to HMRC by Friday 22 January 2027"));
ok("cis", inc(r.email, "due by Tuesday 19 January 2027"));
ok("vat", inc(r.email, "by Thursday 7 January 2027. Please send your November records by Wednesday 16 December."));
ok("payroll by", inc(r.email, "tell us any changes by Wednesday 16 December so"));
ok("no above", !inc(r.email, "above"));
ok("one paragraph", inc(r.email, "Monday 4 January 2027. We won't be checking"));
ok("ch", inc(r.email, "Companies House: accounts for companies with a 31 March 2026 year end must be filed by Thursday 31 December 2026."));
ok("ct bank holiday", inc(r.email, "Corporation Tax: for a 31 March 2026 year end it's due by Friday 1 January 2027. That's a bank holiday, so unless you pay by Faster Payments it must reach HMRC by Thursday 31 December 2026."));
ok("placeholders", inc(r.email, "Hi [client name],") && inc(r.email, "\nSam\nBrook Books"));
// Email lists deadlines in date order: CH 31 Dec before CT 1 Jan before VAT 7 Jan before SA 31 Jan.
var order = ["Companies House", "Corporation Tax", "VAT:", "CIS:", "Payroll:", "Self Assessment:"].map(function (k) { return r.email.indexOf(k); });
ok("date order", order.every(function (v, i) { return v > 0 && (i === 0 || v > order[i - 1]); }));
ok("tax code date never in email", !inc(r.email, "30 December"));
// Checks for the bookkeeper.
ok("check sa-code in break", r.checks.some(function (c) { return inc(c, "Falls while you're closed: Self Assessment: last day to file online"); }));
ok("check ch in break", r.checks.some(function (c) { return inc(c, "Falls while you're closed: Companies House"); }));
ok("check ct in break", r.checks.some(function (c) { return inc(c, "Falls while you're closed: Corporation Tax for 31 March 2026 year ends is due Friday 1 January 2027 (money must reach HMRC by Thursday 31 December 2026 unless paid by Faster Payments)."); }));
ok("vat soon after", r.checks.some(function (c) { return c.indexOf("Due within a week of reopening: VAT: November quarter") === 0; }));
eq("checks count", r.checks.length, 6);
ok("payroll check", r.checks.some(function (c) { return inc(c, "Full Payment Submission on or before its pay day"); }));
ok("out of office", inc(r.checks[r.checks.length - 1], "out-of-office"));
eq("deadline flags", r.deadlines.filter(function (x) { return x.inBreak; }).map(function (x) { return x.key; }), ["sa-code", "ch", "ct"]);
ok("text has subject", r.text.indexOf("Subject: Christmas opening") === 0);

// Scotland: 4 Jan 2027 is a bank holiday (2 Jan substitute), so back on the 4th is flagged.
var s = cc.build({ nation: "sc", lastOpen: "2026-12-23", reopen: "2027-01-04", cutoffDays: 3, services: {} });
ok("scot back warning", s.warnings.some(function (w) { return inc(w, "Monday 4 January 2027, is a weekend or bank holiday"); }));
var s2 = cc.build({ nation: "sc", lastOpen: "2026-12-23", reopen: "2027-01-05", cutoffDays: 3, services: {} });
eq("scot no warning", s2.warnings, []);
eq("scot bank holidays", s2.bankHolidays.length, 4);
eq("scot lost", s2.workingDaysLost, 4);
eq("scot cutoff", s2.cutoff, "2026-12-18");
ok("no services: no dates block", !inc(s2.email, "Dates that matter"));
ok("default names", inc(s2.email, "[your name]\n[practice name]"));
eq("no services: only out-of-office check", s2.checks.length, 1);

// Cutoff 0 = the last day open. Emergency line.
var z = cc.build({ nation: "ew", lastOpen: "2026-12-23", reopen: "2027-01-04", cutoffDays: 0, services: { sa: true }, emergency: "call Sam on 07700 900123." });
eq("cutoff 0", z.cutoff, "2026-12-23");
ok("emergency", inc(z.email, "If something really can't wait, call Sam on 07700 900123."));
ok("no sa records line without date", !inc(z.email, "send us everything by"));

// Cutoff skips Christmas bank holidays: open to Tue 29 Dec, 2 working days back = Wed 23 Dec (24 Thu is 1).
var c = cc.build({ nation: "ew", lastOpen: "2026-12-29", reopen: "2027-01-04", cutoffDays: 2, services: {} });
eq("cutoff over holidays", c.cutoff, "2026-12-23");

// Open into January (last day 30 Dec), back Tue 5 Jan: 30 Dec isn't in the break, 31 Dec and 1 Jan are.
var j = cc.build({ nation: "ew", lastOpen: "2026-12-30", reopen: "2027-01-05", cutoffDays: 2, services: ALL });
eq("30 dec not in break", j.deadlines.filter(function (x) { return x.inBreak; }).map(function (x) { return x.key; }), ["ch", "ct"]);
ok("sa-code check without prefix", j.checks.some(function (c) { return c.indexOf("Self Assessment: last day") === 0; }));

// Errors and warnings.
eq("missing dates", cc.build({ nation: "ew", lastOpen: "", reopen: "2027-01-04", services: {} }).error, "Enter the last day you're open and the day you're back.");
eq("reversed", cc.build({ nation: "ew", lastOpen: "2027-01-04", reopen: "2026-12-23", services: {} }).error, "The day you're back has to be after the last day you're open.");
eq("next day", cc.build({ nation: "ew", lastOpen: "2026-12-23", reopen: "2026-12-24", services: {} }).error, "There are no days closed between those dates.");
eq("bad date", cc.build({ nation: "ew", lastOpen: "2026-02-30", reopen: "2027-01-04", services: {} }).error, "Enter the last day you're open and the day you're back.");
ok("long break", cc.build({ nation: "ew", lastOpen: "2026-11-20", reopen: "2027-01-04", services: {} }).warnings.some(function (w) { return inc(w, "break of 44 days"); }));
ok("weekend last day", cc.build({ nation: "ew", lastOpen: "2026-12-19", reopen: "2027-01-04", services: {} }).warnings.some(function (w) { return inc(w, "Saturday 19 December 2026, is a weekend"); }));
ok("sa date in break", cc.build({ nation: "ew", lastOpen: "2026-12-23", reopen: "2027-01-04", services: { sa: true }, saBy: "2026-12-30" }).warnings.some(function (w) { return inc(w, "falls while you're closed"); }));
var late = cc.build({ nation: "ew", lastOpen: "2026-12-23", reopen: "2027-01-04", services: { sa: true }, saBy: "2027-02-02" });
ok("sa date after deadline", late.warnings.some(function (w) { return inc(w, "after 31 January"); }) && !inc(late.email, "send us everything"));
ok("out of range", cc.build({ nation: "ew", lastOpen: "2028-12-22", reopen: "2029-01-03", services: {} }).warnings.some(function (w) { return inc(w, "2026 to 2028 only"); }));

// Christmas 2027: 31 Jan 2028 is a Monday (no weekend line); 1 Jan 2028 is a Saturday, so CT must arrive by Fri 31 Dec 2027.
var n = cc.build({ nation: "ew", lastOpen: "2027-12-23", reopen: "2028-01-04", cutoffDays: 5, services: ALL });
ok("2027 sa monday", inc(n.email, "due by Monday 31 January 2028.") && !inc(n.email, "That's a Monday"));
ok("2027 sa year", inc(n.email, "your 2026 to 2027 tax return"));
ok("2027 ct", inc(n.email, "due by Saturday 1 January 2028. That's a Saturday, so unless you pay by Faster Payments it must reach HMRC by Friday 31 December 2027."));
eq("2027 bank holidays", n.bankHolidays, ["Monday 27 December 2027", "Tuesday 28 December 2027", "Monday 3 January 2028"]);
// Holiday lists match month-end.js.
var me = require("../docs/guides/month-end.js");
["ew", "sc", "ni"].forEach(function (k) { eq("holidays " + k, cc.HOLIDAYS[k], me.HOLIDAYS[k]); });

console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
