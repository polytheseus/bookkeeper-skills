// node test-bill-email.js : checks the builder against gov.uk's worked examples and the seller site's pao.js
const { build } = require("./bill-email.js");
let pao = null; try { pao = require("../../../venture/products/sidehustle-tax/pao.js").payOnAccount; } catch (e) {}
let fails = 0, n = 0;
function eq(a, b, m) { n++; if (a !== b) { fails++; console.log("FAIL", m, a, "!=", b); } }
function has(s, t, m) { n++; if (!s.includes(t)) { fails++; console.log("FAIL", m, "missing:", t); } }
function not(s, t, m) { n++; if (s.includes(t)) { fails++; console.log("FAIL", m, "has:", t); } }
// gov.uk example 1: bill £3,000, POAs £900 x2 made -> £1,200 + £1,500 = £2,700, July £1,500
let r = build({ bill: 3000, poaMade: 1800, name: "Sam" });
eq(r.jan, 2700, "gov ex1 jan"); eq(r.july, 1500, "gov ex1 july"); eq(r.firstYear, false, "ex1 not first");
has(r.email, "£1,200.00: the rest of your 2025 to 2026", "ex1 balance line"); has(r.email, "£1,500.00: your first payment on account", "ex1 poa line");
// gov.uk example 2: first year £3,000 -> £4,500
r = build({ bill: 3000 });
eq(r.jan, 4500, "gov ex2 jan"); eq(r.firstYear, true, "ex2 first"); has(r.email, "Why January is more", "ex2 explainer");
has(r.subject, "£4,500.00", "ex2 subject"); has(r.email, "[client name]", "placeholder name");
// under £1,000: no POA
r = build({ bill: 999.99 }); eq(r.poa, 0, "under 1000"); eq(r.jan, 999.99, "under jan"); has(r.email, "under £1,000", "under text"); not(r.email, "31 July", "no july");
// mostly at source: 9,000 PAYE + 1,500 SA -> 85.7% at source
r = build({ bill: 1500, atSource: 9000 }); eq(r.poa, 0, "80% rule"); has(r.email, "PAYE", "80% text");
r = build({ bill: 2000, atSource: 8000 }); eq(r.poa, 1000, "exactly 80% still pays");
// extras in January only
r = build({ bill: 4000, poaMade: 3000, studentLoan: 812, cgt: 300, class2: 182 });
eq(r.poa, 2000, "extras not in poa"); eq(r.jan, 1000 + 812 + 300 + 182 + 2000, "extras jan");
has(r.email, "student loan repayments", "sl line"); has(r.email, "Capital Gains Tax for", "cgt line"); has(r.email, "voluntary Class 2", "c2 line");
// overpaid on account
r = build({ bill: 2400, poaMade: 3000 }); eq(r.overpaid, 600, "overpaid"); eq(r.jan, 600, "1200 poa less 600"); has(r.email, "−£600.00: less what you overpaid", "overpaid line");
r = build({ bill: 1000, poaMade: 3000 }); eq(r.jan, 0, "credit covers"); eq(r.refund, 1500, "refund 2000-500"); has(r.subject, "nothing to pay", "nothing subject"); has(r.email, "claim that back", "refund text");
r = build({ bill: 800, poaMade: 1000 }); eq(r.jan, 0, "under1000 overpaid"); eq(r.refund, 200, "refund 200");
// odd pence rounds down
r = build({ bill: 3001.01 }); eq(r.poa, 1500.5, "half rounded down");
// reduction offer
r = build({ bill: 6000, poaMade: 5000, expectedNext: 4000 }); eq(r.reducedPoa, 2000, "reduced"); has(r.email, "cut each payment on account to £2,000.00 (from £3,000.00)", "reduce text");
r = build({ bill: 6000, expectedNext: 7000 }); eq(r.reducedPoa, null, "no reduce when higher"); not(r.email, "cut each payment", "no reduce text");
// UTR + dates + ttp
r = build({ bill: 3000, utr: "12345 67890", ttp: true });
has(r.email, "1234567890K", "utr"); has(r.email, "Friday 29 January 2027", "jan early"); has(r.email, "Friday 30 July 2027", "jul early"); has(r.email, "monthly payment plan", "ttp");
r = build({ bill: 3000, utr: "123" }); not(r.email, "123K", "bad utr dropped"); eq(r.warnings.some(w => w.includes("10 digits")), true, "utr warning");
r = build({ bill: 0 }); eq(!!r.error, true, "empty error");
r = build({ bill: "£3,000" }); eq(r.jan, 4500, "parses £ and commas");
// weekday facts
eq(new Date(Date.UTC(2027, 0, 31)).getUTCDay(), 0, "31 Jan 2027 Sunday"); eq(new Date(Date.UTC(2027, 6, 31)).getUTCDay(), 6, "31 Jul 2027 Saturday");
// cross-check against the seller site's engine
if (pao) {
  for (const c of [[3000, 0, 1800, 0], [3000, 0, 0, 0], [999, 0, 0, 0], [1500, 9000, 0, 0], [4000, 0, 3000, 1294], [2400, 0, 3000, 0], [12345.67, 2000, 9000, 50]]) {
    const a = build({ bill: c[0], atSource: c[1], poaMade: c[2], studentLoan: c[3] }), b = pao({ bill: c[0], atSource: c[1], poaMade: c[2], extras: c[3] });
    eq(a.poa, b.poa, "pao poa " + c); eq(a.jan, b.janAfterCredit, "pao jan " + c);
  }
} else console.log("(pao.js not found: cross-check skipped)");
console.log(fails ? fails + " of " + n + " checks FAILED" : n + " checks pass");
process.exit(fails ? 1 : 0);
