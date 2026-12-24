{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
const STEPS = [['who', 'Who'], ['illness', 'Illness'], ['basics', 'Basics'], ['plans', 'Plans'], ['ask', 'Ask AI'], ['buy', 'Buy']];

// Prices: quotes seen on Policybazaar, 24 Dec 2026. Father, 50, Pune, diabetes on tablets, 10 lakh cover.
// accepts: the rule pb AI showed for this exact plan in that session. Not seen for the other two.
const PLANS = {
  care: { accepts: true, name: 'Ultimate Care (Direct)', short: 'Ultimate Care', by: 'Care', base: 10025, wait: 836, add: 3007, addName: 'Instant Cover', day: 31, page: 33,
    keep: 'You may be able to stop it after 3 years. Ask Care in writing.', stopLong: 'Ditto says Instant Cover can be dropped after 3 years. Care’s wording doesn’t confirm it, so ask Care in writing.' },
  niva: { name: 'ReAssure 3.0 Elite', short: 'ReAssure 3.0', by: 'Niva Bupa', base: 12426, add: 3728, addName: 'Day 1 cover', day: 1, page: 41,
    keep: 'You may have to pay it every year.', stopLong: 'The policy says a day 1 loading “continues even for all renewals” (page 42). Ask Niva Bupa if this extra is that loading.' },
  hdfc: { name: 'Optima Secure +', short: 'Optima Secure', by: 'HDFC ERGO', base: 20874, add: 6606, addName: 'ABCD Chronic Care', day: 31, page: 69,
    keep: 'You pay it every year. It can’t be removed later.', stopLong: 'HDFC ERGO’s website says this add-on can’t be removed once you take it.' }
};
const comp = () => ({ yes: only('other') ? 'Yes, this illness too' : ills().length > 3 ? 'Yes, for all of these too' : ills().length ? `Yes, ${names(ills())} too` : 'Yes', no: 'No', unsure: 'Not sure' });
const BUD = { 1000: 'Up to ₹1,000', 1200: 'Up to ₹1,200', 1500: 'Up to ₹1,500', 9999: 'More' };
const SINCE = ['Under 1 year', '1 to 5 years', '5 to 10 years', 'Over 10 years', 'Don’t know'];
const TREAT = ['Tablets', 'Insulin', 'Food and exercise', 'Don’t know'];
const HBA = ['8 or below', '8.1 to 10', 'Above 10', 'Don’t know'];
const PILLS = ['Yes', 'No', 'Don’t know'];
const plain = [['since', 'Since when?', SINCE], ['treat', 'Does he take tablets for it?', PILLS]];
const ILL = {
  diabetes: ['Diabetes', [['since', 'Since when?', SINCE], ['treat', 'How is it treated?', TREAT], ['hba', 'What was his last HbA1c?', HBA, 'It’s the 3-month sugar test. The number is on his lab report.']]],
  bp: ['Blood pressure', plain], heart: ['Heart disease', plain],
  surgery: ['Any surgery', [['since', 'When was it?', SINCE.map(s => s.replace('Under 1 year', 'In the last year').replace(' years', ' years ago'))], ['treat', 'Has he fully recovered?', PILLS]]],
  thyroid: ['Thyroid', plain], asthma: ['Asthma', plain], other: ['Other illness', plain]
};
// What each early-cover option lists. yes: named. ask: possible, but the insurer has to confirm. no: not listed.
// Care policy p.33, HDFC ERGO policy p.69, Niva Bupa policy p.41 and its rider page on Policybazaar (names diabetes and hypertension).
const LISTED = {
  care: { diabetes: 'yes', bp: 'yes', asthma: 'yes', thyroid: 'yes', heart: 'ask', other: 'ask' },
  niva: { diabetes: 'yes', bp: 'yes', asthma: 'ask', thyroid: 'ask', heart: 'ask', other: 'ask', surgery: 'ask' },
  hdfc: { diabetes: 'yes', bp: 'yes', asthma: 'yes', other: 'ask' }
};
const NAME = { diabetes: 'diabetes', bp: 'blood pressure', heart: 'heart disease', surgery: 'past surgery', thyroid: 'thyroid', asthma: 'asthma', other: 'illness' };
const ills = () => Object.keys(ILL).filter(k => S.ill[k]);
const names = l => { if (l.length > 3) return 'illnesses'; const t = l.map(k => k === 'other' && l.length > 1 ? 'other illness' : NAME[k]); return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t.at(-1) : t[0] || ''; };
const cap = t => t.replace(/^./, c => c.toUpperCase());
const is = l => l.length > 1 ? 'are' : 'is';
const only = k => ills().length === 1 && !!S.ill[k];
const cov = k => { const o = { yes: [], ask: [], no: [] }; for (const i of ills()) o[LISTED[k][i] || 'no'].push(i); return o; };
const START = () => ({ age: 50, city: 'Pune', budget: 1200, company: 'no', start: 'early', ill: {}, none: false, plan: 'care', buy: '' });
let S = { step: 'who', ...START() };
let POL = null, live = false, busy = false; // live: Gemini is connected

/* ---------- navigation ---------- */
function go(step, push = true) {
  if (!STEPS.some(s => s[0] === step)) step = 'who';
  S.step = step;
  for (const [k] of STEPS) $('s-' + k).hidden = k !== step;
  for (const b of $('nav').children) b.dataset.s === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
  if (push && location.hash !== '#' + step) location.hash = step;
  ({ who: drawWho, illness: drawIll, basics: drawBasics, plans: drawPlans, ask: drawExplain, buy: drawBuy })[step]();
  if (push) $('page').scrollTo(0, 0);
}
$('nav').append(...STEPS.map(([k, t], i) => { const b = el('button', { type: 'button', onclick: () => go(k) }, el('i', { style: 'font-style:normal', textContent: `${i + 1}. ` }), t); b.dataset.s = k; return b; }));
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => go(b.dataset.go);
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== S.step) go(h, false); });
const radios = (box, name, items, cur, pick) => box.replaceChildren(...items.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name, value: v, checked: String(cur) === String(v), onchange: () => pick(v) }), el('span', { textContent: t }))));

/* ---------- 1. who ---------- */
function drawWho() {
  radios($('whobox'), 'who', ['Father', 'Mother', 'Myself', 'Spouse', 'Child'].map(x => [x, x]), 'Father', v => {
    $('whonote').hidden = v === 'Father';
    if (v !== 'Father') { drawWho(); $('whonote').hidden = false; $('whonote').textContent = `${v} would work the same way. This demo only has real prices for a father, so it follows him.`; }
  });
  if (!$('age').options.length) $('age').append(...Array.from({ length: 41 }, (_, i) => el('option', { value: 40 + i, textContent: 40 + i })));
  $('age').value = S.age;
}
$('age').onchange = e => { S.age = +e.target.value; };

/* ---------- 2. illness, with the pop-up ---------- */
const illText = k => { const a = S.ill[k]; if (!a) return ''; return k === 'diabetes' ? [a.treat === 'Don’t know' ? 'Treatment not known' : a.treat, a.since === 'Don’t know' ? '' : a.since, a.hba === 'Don’t know' ? 'HbA1c not known' : 'HbA1c ' + a.hba.toLowerCase()].filter(Boolean).join(', ') : [k === 'surgery' ? { Yes: 'Recovered', No: 'Not fully recovered' }[a.treat] : { Yes: 'On tablets', No: 'No tablets' }[a.treat], a.since === 'Don’t know' ? '' : k === 'surgery' ? a.since.toLowerCase() : a.since].filter(Boolean).join(', ') || 'Details not known'; };
function drawIll() {
  const keys = Object.keys(ILL), any = Object.keys(S.ill).length;
  const card = (t, on, sub, fn) => { const b = el('button', { type: 'button', onclick: fn }, t, sub ? el('small', { textContent: sub }) : null); b.setAttribute('aria-pressed', on); return b; };
  $('ills').replaceChildren(...keys.map(k => card(ILL[k][0], !!S.ill[k], illText(k), () => openIll(k))), card('None of these', S.none === true, '', () => { S.ill = {}; S.none = true; drawIll(); }));
  $('illnext').disabled = !any && !S.none;
  $('say').hidden = !live; $('tap').textContent = live ? 'Or tap what he has. We’ll ask two or three quick questions.' : 'Tap one and we’ll ask two or three quick questions about it.';
}
/* the buyer describes him, Gemini fills the form, the buyer checks it */
const fromAI = { since: ['under 1 year', '1 to 5 years', '5 to 10 years', 'over 10 years'], hba1c: ['8 or below', '8.1 to 10', 'above 10'] };
$('saygo').onclick = async () => {
  const words = $('saybox').value.trim(); if (!words || busy) return $('saybox').focus();
  const note = t => { $('saynote').textContent = t; };
  busy = true; $('saygo').disabled = true; note('Reading what you wrote…');
  const { form: f, problem } = await askServer({ kind: 'fill', plan: null, words });
  busy = false; $('saygo').disabled = false;
  if (problem) return note(problem);
  const done = [], dk = 'Don’t know', pick = (list, i) => list[i] ?? dk;
  if (f.age >= 40 && f.age <= 80) { S.age = f.age; done.push('age ' + f.age); }
  if (f.city) { S.city = String(f.city).slice(0, 40); done.push(S.city); }
  if (f.companyCover === 'yes' || f.companyCover === 'no') { S.company = f.companyCover; done.push(f.companyCover === 'yes' ? 'has company cover' : 'no company cover'); }
  const list = (f.illnesses || []).filter(x => ILL[x.id]);
  for (const x of list) {
    const a = { since: pick(ILL[x.id][1][0][2], fromAI.since.indexOf(x.since)) }, t = x.treatment;
    if (x.id === 'diabetes') Object.assign(a, { treat: { tablets: 'Tablets', insulin: 'Insulin', 'food and exercise': 'Food and exercise' }[t] || dk, hba: pick(HBA, fromAI.hba1c.indexOf(x.hba1c)) });
    else a.treat = ({ tablets: 'Yes', recovered: 'Yes', 'no tablets': 'No', 'food and exercise': 'No', 'not recovered': 'No' })[t] || dk;
    S.ill[x.id] = a; done.push(x.id === 'other' && x.otherName ? String(x.otherName).slice(0, 40) : NAME[x.id]);
  }
  if (list.length) S.none = false; else if (f.saysNoIllness) { S.ill = {}; S.none = true; done.push('no illness'); }
  drawIll();
  note(done.length ? `Filled in: ${done.join(', ')}. Check it below, and tap an illness to correct it.` : 'I couldn’t find any details in that. Tap what he has below.');
};

function openIll(k) {
  const [name, qs] = ILL[k], a = { ...(S.ill[k] || {}) };
  $('ilh').textContent = k === 'surgery' ? 'About his surgery' : k === 'other' ? 'About this illness' : `About his ${name.toLowerCase()}`;
  $('ilp').textContent = k === 'diabetes' ? 'These answers decide which plans will accept him. Hiding something can cancel the policy.' : 'Not sure? Pick “Don’t know”. Hiding something can cancel the policy.';
  $('ilq').replaceChildren(...qs.map(([id, t, opts, help]) => { const box = el('div', { className: 'opt' }); radios(box, id, opts.map(o => [o, o]), a[id], v => { a[id] = v; }); return el('fieldset', {}, el('legend', { textContent: t }), box, help ? el('p', { className: 'hint', textContent: help }) : null); }));
  $('ilx').textContent = S.ill[k] ? 'Remove' : 'Cancel';
  $('ilx').onclick = () => { delete S.ill[k]; $('ild').close(); drawIll(); };
  $('ilf').onsubmit = () => { for (const [id] of qs) a[id] ||= 'Don’t know'; S.ill[k] = a; S.none = false; setTimeout(drawIll); };
  $('ild').showModal();
}

/* ---------- 3. basics ---------- */
function drawBasics() {
  $('city').value = S.city;
  radios($('budget'), 'budget', Object.entries(BUD), S.budget, v => { S.budget = +v; });
  radios($('company'), 'company', Object.entries(comp()), S.company, v => { S.company = v; });
}
$('city').oninput = e => { S.city = e.target.value.trim() || 'Pune'; };

/* ---------- 4. plans. Plain rules, no AI. ---------- */
const dia = () => S.ill.diabetes;
const early = () => !!ills().length && S.start === 'early';
const canEarly = k => { const c = cov(k); return c.yes.length + c.ask.length > 0; };
const yearly = (p, e) => p.base + (e ? p.add : 0);
const month = (p, e) => !e && p.wait ? p.wait : yearly(p, e) / 12;
const fitsRule = () => !dia() || (['Tablets', 'Food and exercise'].includes(dia().treat) && dia().hba === '8 or below');
const breaksRule = () => !!dia() && (dia().treat === 'Insulin' || ['8.1 to 10', 'Above 10'].includes(dia().hba));
function rank() {
  const e = early();
  return Object.entries(PLANS).map(([k, p]) => { const on = e && canEarly(k), m = month(p, on), over = m > S.budget, miss = e ? cov(k).no.length / ills().length : 0; return { k, p, m, over, on, miss, score: miss * 1e6 + (over ? 1e5 : 0) + m }; }).sort((a, b) => a.score - b.score);
}
function why(r, i) {
  const money = r.over ? `It’s ${rs(r.m - S.budget)} a month over your budget.` : 'It fits your budget.', c = cov(r.k), l = c.yes.length ? c.yes : c.ask, sure = !!c.yes.length;
  if (!early()) return (i ? '' : 'The lowest price of the three. ') + money;
  if (!r.on) return `${r.p.addName} doesn’t list ${names(ills())}, so he would wait 3 years. ` + money;
  if (r.k === 'niva') return `The only one of the three that ${sure ? 'covers' : 'may cover'} his ${names(l)} from the first day. ` + money;
  if (!sure) return `It may cover his ${names(l)} after a month, if ${r.p.by} agrees. ` + money;
  if (r.k === 'care') return `The lowest price with his ${names(l)} covered. ` + money + ' He only waits one month.';
  return `${cap(names(l))} ${is(l)} covered after a month, but at twice the price of Ultimate Care. ` + money;
}
function accepts(k, p) {
  if (!ills().length) return null;
  const rest = ills().filter(x => x !== 'diabetes');
  if (!p.accepts || !dia()) return 'The insurer will check his reports before saying yes.';
  return (breaksRule() ? 'May not accept him. This plan takes diabetes on tablets with HbA1c 8 or below.' : fitsRule() ? `Accepts diabetes on tablets with HbA1c 8 or below${rest.length ? '.' : ', so he fits.'}` : 'Needs HbA1c 8 or below. Do the test before you apply.') + (rest.length ? ` For his ${names(rest)}, the insurer will check his reports.` : '');
}
function checkLine(k, p) { // what the early-cover option leaves open
  const c = cov(k), t = [];
  if (k === 'care' && S.ill.thyroid) t.push('Instant Cover lists an underactive thyroid only.');
  if (k === 'care' && S.ill.heart) t.push('For the heart, Instant Cover lists coronary artery disease only, with a condition.');
  if (c.ask.length) t.push(`Ask ${p.by} to confirm early cover for his ${names(c.ask)}.`);
  return t.join(' ');
}
function whenLine(r) {
  const c = cov(r.k), d = `from day ${r.p.day}`, t = [];
  if (!r.on) return `${cap(names(ills()))} covered after 3 years`;
  if (c.yes.length) t.push(`${names(c.yes)} covered ${d}`);
  if (c.ask.length) t.push(`${names(c.ask)} may be covered ${d}`);
  if (c.no.length) t.push(`${names(c.no)} after 3 years`);
  return cap(t.join(', '));
}
function drawPlans() {
  const R = rank(), e = early(), I = ills(), d = !!I.length, n = [];
  $('mh').textContent = 'Three plans for your father';
  $('you').textContent = [`Father, ${S.age}`, ...(d ? I.map(k => (k === 'other' ? 'other illness' : NAME[k]) + ', ' + illText(k).replace(/^./, c => c.toLowerCase())) : ['no illness']), S.city, S.budget > 5000 ? 'above ₹1,500 a month' : rs(S.budget) + ' a month'].join(' · ');
  $('sw').hidden = !d; $('claims').hidden = !d;
  $('swl').textContent = `When should his ${names(I)} be covered?`;
  if (d) { const x = names(I), late = !canEarly('care'); $('cpaid').textContent = (only('diabetes') ? 'Father, 58, diabetes on tablets. ' : `Father, 58. His ${x} ${I.length > 1 ? 'were' : 'was'} on the form. `) + `${late ? 'Claimed after the 3-year wait.' : 'Took day 31 cover. In hospital in month five.'}`; $('cno').textContent = `Mother, 61. Her ${x} ${I.length > 1 ? 'were' : 'was'} left out of the form. The insurer found ${I.length > 1 ? 'them' : 'it'} in old prescriptions.`; }
  radios($('start'), 'start', [['early', 'As early as possible'], ['wait', 'He can wait 3 years']], S.start, v => { S.start = v; drawPlans(); });
  if (breaksRule()) n.push('These prices are for diabetes on tablets with HbA1c 8 or below. With his answers, an insurer may ask for tests, charge more or say no.');
  if (d && S.company === 'yes' && e) n.push(`His company policy already covers his ${names(I)}. If he’ll keep that job for 3 years, you could skip early cover and pay less.`);
  if (d && S.company === 'unsure') n.push(`Check his company policy first. If it covers his ${names(I)}, you may not need early cover.`);
  if (S.age !== 50 || !/pune/i.test(S.city) || !only('diabetes')) n.push('These prices come from a real quote for a 50-year-old in Pune with diabetes. His real price will differ.');
  $('mnote').replaceChildren(...n.map(t => el('p', { className: 'note', textContent: t })));
  $('allnote').hidden = true;
  $('planbox').replaceChildren(...R.map((r, i) => {
    const p = r.p, best = !i && !r.over && !(p.accepts && breaksRule()) && r.miss < 1 && (!e || cov(r.k).yes.length > 0);
    return el('article', { className: 'plan' + (best ? ' best' : '') },
      el('div', {}, best ? el('span', { className: 'tag', textContent: 'Best for him' }) : null, el('h3', { textContent: p.name }), el('p', { className: 'by', textContent: p.by }),
        d ? el('p', { className: 'when', textContent: whenLine(r) }) : null),
      el('div', { className: 'price' }, el('div', { className: 'num' }, rs(r.m), el('small', { textContent: ' a month' })),
        d && canEarly(r.k) ? el('p', { className: 'low', textContent: e ? `${rs(month(p, false))} if he can wait 3 years` : `${rs(month(p, true))} to cover it from day ${p.day}` }) : null),
      el('p', { className: 'why' }, el('b', { textContent: 'Why this plan? ' }), why(r, i)),
      el('ul', {}, ...[accepts(r.k, p), r.on ? checkLine(r.k, p) : null, r.on ? `${rs(p.add)} a year of this price is for early ${I.length === 1 && I[0] !== 'other' ? names(I) + ' ' : ''}cover. ${p.keep}` : null].filter(Boolean).map(t => el('li', { textContent: t }))),
      el('div', { className: 'row' }, el('button', { className: 'btn' + (best ? ' go' : ''), type: 'button', textContent: 'Buy this plan', onclick: () => { S.buy = r.k; go('buy'); } }), el('button', { className: 'btn', type: 'button', textContent: 'Ask AI about it', onclick: () => { S.plan = r.k; go('ask'); } }),
        pdfButton(r.k)));
  }));
  if (!S.doc || !docPicked) S.doc = R[0].k;
  drawSide();
}
$('all').onclick = () => { $('allnote').hidden = false; };

/* ---------- policy lines ---------- */
const EARLYQ = { care: 'coverage shall start from the 31st day of Policy start date', niva: 'you get Day 1 coverage for those diseases', hdfc: 'Covers hospitalization expenses for Asthma, Blood pressure, Cholesterol and Diabetes just after 30 days of waiting period' };
const LISTQ = 'waive off the applicable PED waiting period on Diabetes/ Hypertension/ Hyperlipidemia/ Asthma / Obesity/ Hypothyroidism/ Coronary Artery Disease';
const earlyQ = k => k === 'care' && !only('diabetes') ? LISTQ : EARLYQ[k];
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function checkQuote(k, page, text) { // is the line really in the policy?
  const n = norm(text || ''); if (n.length < 12 || !POL?.[k]) return null;
  const P = POL[k].pages, has = i => P[i - 1] && norm(P[i - 1]).includes(n);
  if (has(page)) return page;
  for (let i = 1; i <= P.length; i++) if (has(i)) return i;
  for (let i = 1; i < P.length; i++) if (norm(P[i - 1] + P[i]).includes(n)) return i;
  return null;
}
function openPage(k, page, quote) { // the line with a little text around it. The PDF is one tap away.
  if (!POL?.[k]) return;
  const t = POL[k].pages[page - 1] || '', box = $('pgt'), all = $('pgall');
  const parts = (quote || '').match(/[\p{L}\p{N}]+/gu), m = parts && t.match(new RegExp(parts.join('[^\\p{L}\\p{N}]*') + '%?', 'iu'));
  const draw = near => {
    if (!m) return void (box.textContent = t);
    const end = m.index + m[0].length, from = near ? t.lastIndexOf(' ', Math.max(0, m.index - 220)) + 1 : 0, cut = near ? t.indexOf(' ', Math.min(t.length, end + 220)) : -1, to = cut < 0 ? t.length : cut;
    const tidy = x => x.replace(/\s+/g, ' ');
    box.replaceChildren((from ? '… ' : '') + tidy(t.slice(from, m.index)), el('mark', { textContent: tidy(m[0]) }), tidy(t.slice(end, to)) + (to < t.length ? ' …' : ''));
  };
  $('pgh').textContent = `${label(k)}, page ${page}`;
  popUp(false);
  all.onclick = () => { popUp(true, k); bigPdf.show(k, page, quote); };
  draw(!!m); $('dlg').showModal(); $('dlg').scrollTop = 0;
}
function popUp(pdf, k) { // the pop-up shows either a few lines of text or the PDF
  $('dlg').classList.toggle('big', pdf); if (pdf) $('pgh').textContent = `${label(k)} policy`; $('pgv').hidden = !pdf; $('pgt').hidden = $('pgall').hidden = pdf;
}
$('cl').onclick = () => $('dlg').close();
const label = k => k === 'all' ? 'All three plans' : PLANS[k]?.short || POL?.[k]?.name || k;

/* ---------- the policy PDF ----------
   PDF.js draws the insurer's own file, and we mark the line that matters on top of it.
   On a wide screen it sits beside the plans. On a phone it opens in the pop-up. */
const wide = matchMedia('(min-width:1000px)');
let docPicked = false, pdfjs = null;
const docs = {};
function openPdf(k) {
  pdfjs ||= import('./pdf/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.mjs', document.baseURI).href; return m; });
  docs[k] ||= pdfjs.then(m => m.getDocument({ url: `pdf/${k}.pdf`, standardFontDataUrl: new URL('pdf/fonts/', document.baseURI).href, isEvalSupported: false }).promise);
  return docs[k].catch(e => { delete docs[k]; pdfjs = null; throw e; });
}
const TRIM = { care: [.06, .02], niva: [.055, .055], hdfc: [.05, .05] }; // blank side margin to cut from upright pages, so the text is bigger
const crop = (k, z) => z.width > z.height ? [0, 0] : TRIM[k];
function lineBoxes(m, items, view, quote) { // where the quoted line sits on the page
  let all = '', at = -1, want = norm(quote || '');
  const from = [];
  items.forEach((it, i) => { [...it.str].forEach((ch, j) => { for (const c of norm(ch)) { all += c; from.push([i, j]); } }); });
  while (want.length > 11 && (at = all.indexOf(want)) < 0) want = want.slice(0, -8); // the line may run on to the next page
  if (at < 0) return [];
  const span = new Map();
  for (const [i, j] of from.slice(at, at + want.length)) { const r = span.get(i); r ? r[1] = j + 1 : span.set(i, [j, j + 1]); }
  return [...span].map(([i, [a, b]]) => {
    if (items[i].str[b] === '%') b++;
    const it = items[i], t = m.Util.transform(view.transform, it.transform), h = Math.hypot(t[2], t[3]), w = it.width * view.scale, n = it.str.length;
    return { x: t[4] + w * a / n - 1, y: t[5] - h * .92, w: w * (b - a) / n + 2, h: h * 1.22 };
  });
}
function pdfView(box, more) {
  let k, doc, m, zoom = 1, leaves = [], target = {}, turn = 0, seen;
  const no = el('span', { className: 'pno' }), title = el('h3'), pages = el('div', { className: 'pages', tabIndex: 0 }), jump = el('div', { className: 'jump' });
  const sq = (t, name, fn) => { const b = el('button', { type: 'button', className: 'sq', textContent: t, onclick: fn }); b.setAttribute('aria-label', name); return b; };
  pages.setAttribute('role', 'region');
  box.replaceChildren(el('div', { className: 'pdfbar' }, title, el('div', { className: 'row' }, sq('‹', 'Previous page', () => turnTo(now() - 1)), no, sq('›', 'Next page', () => turnTo(now() + 1)), sq('−', 'Smaller', () => resize(zoom / 1.25)), sq('+', 'Bigger', () => resize(zoom * 1.25)), more || null)), jump, pages);
  const now = () => { const y = pages.scrollTop + pages.clientHeight * .35; let i = leaves.findIndex(l => l.offsetTop + l.offsetHeight > y); return (i < 0 ? leaves.length - 1 : i) + 1; };
  const count = () => { if (leaves.length) no.textContent = `${now()} of ${leaves.length}`; };
  const turnTo = n => { const l = leaves[Math.min(Math.max(n, 1), leaves.length) - 1]; if (l) pages.scrollTop = l.offsetTop; };
  const resize = z => { zoom = Math.min(3, Math.max(.6, z)); const n = now(), part = leaves[n - 1] ? (pages.scrollTop - leaves[n - 1].offsetTop) / leaves[n - 1].offsetHeight : 0; layout(); pages.scrollTop = leaves[n - 1].offsetTop + part * leaves[n - 1].offsetHeight; };
  pages.addEventListener('scroll', count, { passive: true });
  function layout() { // an empty sheet for every page. Only the ones in sight are drawn.
    const id = ++turn, w = pages.clientWidth * zoom, scales = pdfView.sizes[k].map(z => w / (z.width * (1 - crop(k, z)[0] - crop(k, z)[1])));
    seen?.disconnect();
    leaves = pdfView.sizes[k].map((z, i) => el('div', { className: 'leaf', style: `width:${w}px;height:${z.height * scales[i]}px` }));
    pages.replaceChildren(...leaves);
    seen = new IntersectionObserver(list => { for (const e of list) e.isIntersecting ? draw(e.target) : e.target.replaceChildren(); }, { root: pages, rootMargin: '600px 0px' });
    leaves.forEach(l => seen.observe(l));
    async function draw(leaf) {
      if (leaf.firstChild) return;
      const n = leaves.indexOf(leaf) + 1, page = await doc.getPage(n), view = page.getViewport({ scale: scales[n - 1] }), cut = crop(k, view)[0] * view.width, sharp = Math.min(devicePixelRatio || 1, 2);
      if (id !== turn || leaf.firstChild) return;
      const c = el('canvas', { width: view.width * sharp, height: view.height * sharp, style: `width:${view.width}px;height:${view.height}px;left:${-cut}px` });
      leaf.append(c);
      if (n === target.page) for (const b of target.boxes(view)) leaf.append(el('i', { style: `left:${b.x - cut}px;top:${b.y}px;width:${b.w}px;height:${b.h}px` }));
      await page.render({ canvasContext: c.getContext('2d'), viewport: view, transform: [sharp, 0, 0, sharp, 0, 0] }).promise.catch(() => {});
    }
    count();
    return scales;
  }
  async function show(plan, page, quote) {
    const id = ++turn;
    title.textContent = `${label(plan)} policy`; pages.setAttribute('aria-label', `${label(plan)} policy PDF`);
    const spots = pdfSpots(plan);
    jump.replaceChildren(...spots.map(([t, n, q]) => { const b = el('button', { type: 'button', textContent: t, onclick: () => show(plan, n, q) }); b.setAttribute('aria-pressed', n === page && q === quote); return b; }));
    if (plan !== k || !doc) { no.textContent = ''; pages.replaceChildren(el('p', { className: 'hint', textContent: 'Opening the PDF…' })); }
    try {
      const d = await openPdf(plan), sheet = await d.getPage(page), words = (await sheet.getTextContent()).items.filter(i => i.str);
      m = await pdfjs; pdfView.sizes[plan] ||= await Promise.all(Array.from({ length: d.numPages }, async (_, i) => (await d.getPage(i + 1)).getViewport({ scale: 1 })));
      if (id !== turn) return;
      if (plan !== k) zoom = wide.matches ? 1 : plan === 'care' ? 1.2 : 1.6;
      k = plan; doc = d; target = { page, boxes: view => lineBoxes(m, words, view, quote) };
      const scale = layout()[page - 1], view = sheet.getViewport({ scale }), b = target.boxes(view), leaf = leaves[page - 1], cut = crop(k, view)[0] * view.width;
      pages.scrollTop = leaf.offsetTop + (b.length ? Math.max(0, Math.min(...b.map(x => x.y)) - pages.clientHeight * .3) : 0);
      pages.scrollLeft = b.length ? Math.min(...b.map(x => x.x)) - cut - 12 : 0;
      count();
    } catch (e) {
      if (id !== turn) return;
      k = null; console.warn('PDF:', e);
      pages.replaceChildren(el('p', { className: 'hint' }, 'The PDF didn’t open. ', el('button', { className: 'link', type: 'button', textContent: 'Try again', onclick: () => show(plan, page, quote) })));
    }
  }
  return { show, get at() { return target; } };
}
pdfView.sizes = {};
function pdfSpots(k) { // the lines worth reading before buying: [button, page, line]
  const h = handAll()[k], p = PLANS[k], on = early() && canEarly(k), his = names(ills());
  return [on ? [`${cap(his)} from day ${p.day}`, p.page, earlyQ(k)] : null, ['3-year wait', ...WAITQ[k]], ['Deluxe room', ...h.room[3][0]], ['Hidden illness', ...h.hide[3][0]]].filter(Boolean);
}
const bigPdf = pdfView($('pgv'));
const sidePdf = pdfView($('side'), el('button', { type: 'button', className: 'sq', style: 'font-size:15px;padding:0 12px', textContent: 'Full screen', onclick: () => openFull(S.doc) }));
function openFull(k) { popUp(true, k); $('dlg').showModal(); bigPdf.show(k, ...pdfSpots(k)[0].slice(1)); }
function drawSide() { if (wide.matches && S.step === 'plans') { const [, page, line] = pdfSpots(S.doc)[0], sig = [S.doc, page, line].join(); if (sig !== drawSide.sig) { drawSide.sig = sig; sidePdf.show(S.doc, page, line); } } }
function pdfButton(k) {
  const b = el('button', { className: 'btn', type: 'button', textContent: 'Policy PDF', onclick: () => { if (!wide.matches) return openFull(k); docPicked = true; S.doc = k; drawSide.sig = ''; drawSide(); for (const x of document.querySelectorAll('.plan [data-doc]')) x.setAttribute('aria-pressed', x.dataset.doc === k); } });
  b.dataset.doc = k; if (wide.matches) b.setAttribute('aria-pressed', S.doc === k);
  return b;
}
wide.onchange = () => { drawSide.sig = ''; if (S.step === 'plans') drawPlans(); };

/* ---------- 5. ask ---------- */
const linked = () => S.ill.diabetes ? 'diabetes' : S.ill.bp ? 'blood pressure' : '';
const hideQ = () => ['hide', ills().length ? `What if we don’t mention his ${names(ills())}?` : 'What if we leave out an old illness?'];
const qAll = () => [['best', 'Which plan is best for him, and why?'], ['hernia', 'Which plan pays for a hernia soonest?'], hideQ()];
const qOne = k => [ills().length ? ['when', `When ${is(ills())} his ${names(ills())} covered?`] : null, ['room', 'What do we pay if he takes a deluxe room?'], ['hernia', 'Is a hernia operation covered this year?'], hideQ(), linked() ? ['stroke', `If ${linked()} causes a stroke in year 1, will they pay?`] : null, PLANS[k] && canEarly(k) ? ['stop', 'Can we stop paying the extra later?'] : null].filter(Boolean);
const PED = 'Expenses related to the treatment of a pre-existing disease (PED) and its direct complications shall be excluded until the expiry of 36 months';
const VOID = 'policy shall be void and all premium paid thereon shall be forfeited', W24 = 'excluded until the expiry of 24 months of continuous coverage';
const handAll = () => { const L = linked(); return {
  all: {
    best: bestAnswer(),
    hernia: ['no', 'None of them pays early. All three make him wait 2 years for a hernia.', 'So hernia shouldn’t decide which plan you pick. Early cover doesn’t change it.', [['care', 71, 'All types of Hernia & Hydrocele'], ['niva', 32, 'Hernia of any site or type'], ['hdfc', 31, W24]]],
    hide: ['no', 'Don’t. All three can cancel the policy and keep the premium.', 'Old prescriptions and reports will show it at claim time.', [['care', 80, VOID], ['niva', 40, VOID], ['hdfc', 35, VOID]]],
  },
  care: {
    when: whenAnswer('care'),
    stroke: ['depends', `With Instant Cover, the 3-year wait on ${L} is removed from day 31. Without it, a stroke that is a direct complication of ${L} isn’t paid for in the first 3 years.`, 'This is the strongest reason to take early cover. The insurer still checks each claim.', [[70, PED], [33, earlyQ('care')]]],
    hernia: ['no', 'No. Hernia has its own 2-year wait, and early cover doesn’t change that.', 'If he already needs the operation, tell the insurer now and plan to pay for it yourself.', [[70, W24], [71, 'All types of Hernia & Hydrocele']]],
    hide: ['no', 'Don’t. The insurer can cancel the policy and keep the premium.', 'Old prescriptions and reports will show it at claim time.', [[80, VOID]]],
    stop: ['not_found', 'The policy doesn’t clearly say you can drop Instant Cover later.', 'Ditto says you can after 3 years. Ask Care to confirm it in writing before you buy.', [[33, 'on continues renewal without break in policy']]],
    room: ['depends', 'It depends on the room named in his policy schedule. If he picks a costlier one than that, you pay a share of the room and the linked hospital charges.', 'Before buying, ask Care which room this quote allows. The share grows with the price of the room.', [[39, 'Policyholder/Insured Person shall bear the ratable proportion of the total Associate Medical Expenses']]],
  },
  niva: {
    when: whenAnswer('niva'),
    stroke: ['depends', `With day 1 cover, there’s no 3-year wait on his declared ${L}. Without it, direct complications of ${L} aren’t paid for in the first 3 years.`, 'This is the strongest reason to take early cover. The insurer still checks each claim.', [[31, 'direct complications shall be excluded until the expiry of 36 months'], [41, EARLYQ.niva]]],
    hernia: ['no', 'No. Hernia of any type has a 2-year wait, and day 1 cover doesn’t change that.', 'If he already needs the operation, tell the insurer now and plan to pay for it yourself.', [[31, W24], [32, 'Hernia of any site or type']]],
    hide: ['no', 'Don’t. The insurer can cancel the policy and keep the premium.', 'Old prescriptions and reports will show it at claim time.', [[40, VOID]]],
    stop: ['no', 'Probably not. The policy says this kind of extra continues at every renewal.', 'Ask Niva Bupa if the ₹3,728 on the website is the same thing as this loading.', [[42, 'Once applied, Risk loading continues even for all renewals']]],
    room: ['depends', 'On the Elite variant you pay 20% of the claim if he picks a deluxe room or suite. Other rooms cost nothing extra.', 'On a ₹5 lakh bill, that’s ₹1 lakh from your pocket.', [[74, 'Elite: All Room Categories except deluxe and Suite 0%. Elite: All Room Categories 20%']]],
  },
  hdfc: {
    when: whenAnswer('hdfc'),
    stroke: ['depends', `With the ABCD add-on, ${L} is covered after 30 days. Without it, direct complications of ${L} aren’t paid for in the first 3 years.`, 'This is the strongest reason to take early cover. Check the add-on’s own wording for complications, because it isn’t in this document.', [[30, PED], [69, EARLYQ.hdfc]]],
    hernia: ['no', 'No. Hernia surgery has a 2-year wait, and the add-on doesn’t change that.', 'If he already needs the operation, tell the insurer now and plan to pay for it yourself.', [[31, W24]]],
    hide: ['no', 'Don’t. The insurer can cancel the policy and keep the premium.', 'Old prescriptions and reports will show it at claim time.', [[35, VOID]]],
    stop: ['not_found', 'This policy document doesn’t say.', 'HDFC ERGO’s website says the add-on can’t be removed once you take it, so plan to pay it every year.', []],
    room: ['depends', 'It depends on the room limit in his policy schedule. If the room goes over it, the insurer cuts the room charge and linked hospital charges in the same proportion.', 'Before buying, ask HDFC ERGO if this quote has a room limit.', [[12, 'In case the Insured Person is admitted in a room that exceeds the category/limit stipulated in the Policy Schedule']]],
  }
}; };
const WAITQ = { care: [70, PED], niva: [31, 'direct complications shall be excluded until the expiry of 36 months'], hdfc: [30, PED] };
function whenAnswer(k) {
  const p = PLANS[k], c = cov(k), early = [p.page, earlyQ(k)], from = k === 'niva' ? 'From day 1' : 'From day 31', cost = `₹${p.add.toLocaleString('en-IN')} a year`;
  if (only('diabetes')) return ['depends', `${from} if you add ${p.addName}. Without it, after 3 years.`, `${p.addName} costs ${cost} for him.`, [early, WAITQ[k]]];
  if (!canEarly(k)) return ['info', `After 3 years. ${p.addName} doesn’t list ${names(ills())}, so it can’t cover him earlier.`, 'That wait applies only to what you declare and the insurer accepts.', [early, WAITQ[k]]];
  const t = [c.yes.length ? `${from} for his ${names(c.yes)}, if you add ${p.addName}.` : `Maybe ${from.toLowerCase()} for his ${names(c.ask)}. ${p.by} has to confirm it.`];
  if (c.yes.length && c.ask.length) t.push(`Ask ${p.by} about his ${names(c.ask)}.`);
  t.push(c.no.length ? `His ${names(c.no)} would wait 3 years.` : 'Without the extra, after 3 years.');
  return ['depends', t.join(' '), `The extra was ${cost} in a real quote for diabetes, so his may differ.` + (k === 'care' && S.ill.thyroid ? ' The policy names an underactive thyroid only.' : ''), [early, WAITQ[k]]];
}
function bestAnswer() {
  const q = [['care', 33, earlyQ('care')], ['niva', 41, EARLYQ.niva], ['hdfc', 69, EARLYQ.hdfc]], c = cov('care'), all = ills();
  if (!all.length) return ['info', 'Ultimate Care costs the least of the three, at ₹836 a month.', 'ReAssure 3.0 is ₹1,036 and Optima Secure is ₹1,740. These come from a real quote for a father of 50 with diabetes, so his price will differ.', []];
  if (only('diabetes')) return ['depends', 'If a month’s wait for diabetes is fine, Care Ultimate Care. If he needs it from day one, ReAssure 3.0.', 'With early cover, Ultimate Care costs ₹1,086 a month from day 31, ReAssure ₹1,346 from day 1 and Optima Secure ₹2,290 from day 31. If company cover pays for his diabetes, you may not need the extra on any of them.', q];
  const price = 'With early cover, the three cost ₹1,086, ₹1,346 and ₹2,290 a month in a real quote for diabetes. His price may differ.', rest = [...c.ask, ...c.no];
  if (c.yes.length === all.length) return ['depends', `If a month’s wait is fine, Care Ultimate Care. If he needs his ${names(all)} covered from day one, ReAssure 3.0${cov('niva').ask.length ? ', once Niva Bupa confirms it' : ''}.`, price, q];
  if (c.yes.length) return ['depends', `Care Ultimate Care covers his ${names(c.yes)} from day 31. For his ${names(rest)}, ask Niva Bupa if ReAssure 3.0 will cover it from day 1.`, price, q];
  if (c.ask.length) return ['depends', `Ask Care and Niva Bupa first. Both may cover his ${names(all)} early, but the policy doesn’t promise it.`, price, q];
  return ['depends', `ReAssure 3.0, if Niva Bupa agrees to cover his ${names(all)} from day 1. The other two don’t list it for early cover.`, price, q];
}
const hand = (k, id) => handAll()[k]?.[id];
const VERD = { info: '', yes: 'Yes', no: 'No', depends: 'It depends', not_found: 'The policy doesn’t say' };

/* Two states. Start: pick a question or type one. Chat: one column of questions and answers.
   Each plan keeps its own chat. The policy page opens only when the buyer asks to see it. */
const READ = 'What could surprise us at claim time?';
const chats = {};
const chat = k => chats[k] ||= { log: el('div'), turns: [], asked: new Set() };
const pick = (text, onclick, small) => el('button', { type: 'button', className: small ? 'big' : '', onclick }, text, small ? el('small', { textContent: small }) : null);
const ready = k => (k === 'all' ? qAll() : qOne(k)).filter(([, t]) => !chat(k).asked.has(t));
function drawExplain() {
  const keys = (POL ? Object.keys(POL) : Object.keys(PLANS)).concat('all'), k = S.plan, sig = situation();
  if (sig !== drawExplain.sig) { for (const x in chats) delete chats[x]; drawExplain.sig = sig; } // the answers were for other details
  const c = chat(k), start = !c.log.children.length;
  $('s-ask').classList.toggle('start', start);
  radios($('which'), 'which', keys.map(x => [x, x === 'all' ? 'Compare all' : label(x)]), k, x => { S.plan = x; drawExplain(); });
  $('log').replaceChildren(c.log);
  $('askbuy').hidden = k === 'all'; $('askbuy').textContent = `Buy ${label(k)}`;
  $('asklead').textContent = k === 'all' ? 'Compare the three plans. Answers come from the policies.' : `Ask anything about ${label(k)}. Answers come from the policy.`;
  $('mode').classList.toggle('on', !live);
  $('mode').textContent = !POL ? 'Loading the policy documents…' : live ? 'English, Hindi or Hinglish. Please leave out names and phone numbers.' : 'Live AI isn’t connected right now, so only the questions below work.';
  const four = ready(k).slice(0, 4).map(([id, t]) => pick(t, () => ask(t, id)));
  if (live && k === 'all') four.push(pick('Which plan charges extra for a deluxe room?', () => ask('Which plan charges extra for a deluxe room?')));
  $('picks').replaceChildren(...(live && POL && k !== 'all' ? [pick(READ, () => ask(READ, null, 'read'), `AI reads all ${POL[k].pages.length} pages and picks four things to know`)] : []), ...four);
  drawChips(c.next);
}
function drawChips(next) { // three at most: the AI's own suggestions first, then questions not asked yet
  const k = S.plan, c = chat(k); c.next = next;
  const list = [...(live && next || []).filter(t => typeof t === 'string' && t.trim() && !c.asked.has(t)).map(t => [t, () => ask(t)]), ...(live && k !== 'all' && !c.asked.has(READ) ? [[READ, () => ask(READ, null, 'read')]] : []), ...ready(k).map(([id, t]) => [t, () => ask(t, id)])].slice(0, 3);
  $('chips').replaceChildren(...list.map(([t, go]) => pick(t, go)));
  $('chips').hidden = busy || !list.length;
}
$('askbuy').onclick = () => { S.buy = S.plan; go('buy'); };
$('again').onclick = () => { if (busy) return; delete chats[S.plan]; drawExplain(); $('page').scrollTo(0, 0); };

function proof(k, page, text, name) { // a link to the line, only if the policy really has it
  const at = checkQuote(k, +page, text);
  if (!at) return el('p', { className: 'bad', textContent: 'The AI quoted a line that isn’t in the policy, so we left it out. Don’t rely on this answer.' });
  const b = el('button', { className: 'link', type: 'button', textContent: `${name || 'Page'} ${at}`, onclick: () => openPage(k, at, text) });
  b.setAttribute('aria-label', `See the line on ${label(k)}, page ${at}`);
  return b;
}
function answerCard(k, a, steps) {
  const box = el('div', { className: 'a' }), many = k === 'all', v = VERD[a.status];
  box.append(el('h3', { textContent: String(a.answer || '') }));
  if (v && !['Yes', 'No'].some(w => String(a.answer || '').startsWith(w))) box.prepend(el('p', { className: 'verd', textContent: v }));
  if (a.forHim) box.append(el('p', { className: 'him', textContent: String(a.forHim) }));
  const lines = (Array.isArray(a.quotes) ? a.quotes : []).filter(q => q?.text).slice(0, 4).map(q => [many ? q.plan : k, q.page, String(q.text)]);
  const good = lines.filter(q => checkQuote(q[0], +q[1], q[2]));
  if (good.length) box.append(el('blockquote', {}, el('p', { textContent: `“${good[0][2]}”` }), el('footer', {}, 'See it in the policy: ', ...good.map(q => proof(...q, many && label(q[0]) + ', page')))));
  if (good.length < lines.length) box.append(proof(...lines.find(q => !good.includes(q))));
  if (a.status === 'not_found' || a.askPerson) box.append(el('p', { className: 'him', textContent: 'Ask the insurer this in writing before you pay.' }));
  if (steps?.length) box.append(el('p', { className: 'how', textContent: steps.join('. ') + '.' }));
  return box;
}
function reportCard(k, r, steps) {
  return el('div', { className: 'a' }, el('h3', { textContent: String(r.headline || '') }),
    el('ol', { className: 'points' }, ...(r.points || []).slice(0, 5).map(p => el('li', {}, el('b', { textContent: String(p.title || '') }), el('p', { textContent: String(p.detail || '') }), proof(k, p.page, String(p.text || ''), 'See page')))),
    el('p', { className: 'how', textContent: steps.join('. ') + '.' }));
}
function facts(k) {
  const p = PLANS[k];
  return `Known facts from outside the policy document (not quotable): for this father, ${p.name} costs ${p.base} rupees a year. These prices come from a quote for diabetes on tablets. The early cover option is "${p.addName}", ${p.add} rupees a year, cover from day ${p.day}. ${p.stopLong}` + (k === 'niva' ? ' The variant quoted is Elite.' : '');
}
async function ask(q, id, kind = 'ask') { // a ready question has an id and a hand-checked answer
  if (busy || !POL) return;
  const k = S.plan, c = chat(k), first = !c.log.children.length, m = el('div', { className: 'msg' }, el('p', { className: 'q', textContent: q }));
  c.log.append(m); c.asked.add(q); c.next = null;
  const here = () => S.step === 'ask' && S.plan === k && chats[k] === c; // still looking at this chat?
  const toQuestion = () => { if (here()) $('page').scrollTo({ top: first ? 0 : m.offsetTop - 16, behavior: first ? 'auto' : calm() }); };
  const show = (card, next) => { m.append(card); c.next = next; if (here()) { drawExplain(); toQuestion(); } };
  const found = hand(k, id);
  if (found) {
    const [status, answer, forHim, quotes] = found;
    c.turns.push({ q, a: answer });
    return show(answerCard(k, { status, answer, forHim, quotes: quotes.map(x => k === 'all' ? { plan: x[0], page: x[1], text: x[2] } : { page: x[0], text: x[1] }) }, ['Checked by hand against the policy']));
  }
  if (!live) return show(el('div', { className: 'a' }, el('p', { textContent: 'Live AI isn’t connected right now, so typed questions can’t be answered. The ready questions still work.' })));
  busy = true;
  const stop = {}, wait = el('div', { className: 'a' }, el('p', { textContent: k === 'all' ? 'Reading the three policies…' : `Reading all ${POL[k].pages.length} pages of ${label(k)}…` }), el('div', { className: 'wait' }), el('div', { className: 'wait', style: 'width:70%' }), el('button', { className: 'link', type: 'button', textContent: 'Stop', onclick: () => stop.now?.() }));
  m.append(wait); drawExplain(); toQuestion();
  const before = c.turns.slice(-3).map(t => `Question: ${t.q}\nAnswer: ${t.a}`).join('\n').slice(-1800);
  const reply = await askServer({ kind, plan: k, words: q.slice(0, 400), situation: situation(), facts: (k === 'all' ? Object.keys(PLANS) : [k]).map(j => `${label(j)}: ${facts(j)}`).join('\n'), before }, stop);
  wait.remove(); busy = false;
  if (reply.problem) { c.asked.delete(q); return show(el('div', { className: 'a' }, el('p', { textContent: reply.problem }), reply.stopped ? null : el('button', { className: 'link', type: 'button', textContent: 'Ask again', onclick: () => { m.remove(); ask(q, id, kind); } }))); }
  if (reply.report) { c.turns.push({ q, a: [reply.report.headline, ...reply.report.points.map(p => p.title + ': ' + p.detail)].join(' ') }); return show(reportCard(k, reply.report, reply.steps)); }
  c.turns.push({ q, a: reply.answer.answer });
  show(answerCard(k, reply.answer, reply.steps), reply.answer.next);
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
const situation = () => `Father, ${S.age} years old, ${S.city}. Illness: ${Object.keys(S.ill).map(k => ILL[k][0] + ' (' + illText(k) + ')').join(', ') || 'none declared'}. Company cover: ${comp()[S.company]}. Wants early cover: ${S.start === 'early' ? 'as early as possible' : 'can wait 3 years'}. Budget: ${S.budget > 5000 ? 'above 1500' : S.budget} rupees a month.`;
$('askf').onsubmit = e => { e.preventDefault(); const q = $('qbox').value.trim(); if (!q) return; if (busy) { $('mode').textContent = 'One moment. It’s still on your last question.'; $('mode').classList.add('on'); return; } $('qbox').value = ''; ask(q); };

/* ---------- 6. buy. Stops before payment, and saves nothing. ---------- */
const EXCL = { care: [72, 'within 30 days from the first policy commencement date shall be excluded except claims arising due to an accident'], niva: [32, 'within 30 days from the first Policy commencement date shall be excluded except claims arising due to an Accident'], hdfc: [32, 'within 30 days from the first Policy commencement date shall be excluded except claims arising due to an accident'] };
const TWOYEAR = { care: [71, 'All types of Hernia & Hydrocele'], niva: [32, 'Hernia of any site or type'], hdfc: [31, W24] };
const HIDE = { care: [80, VOID], niva: [40, VOID], hdfc: [35, VOID] };
const LOOK = 'free look period of thirty days from date of receipt of the policy document', FREELOOK = { care: [86, LOOK], niva: [35, LOOK], hdfc: [37, LOOK] };
const inDays = (days, years = 0) => { const d = new Date(); d.setFullYear(d.getFullYear() + years); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
function coverDates(k) { // [what, note, order, date, policy line]
  const p = PLANS[k], on = early() && canEarly(k), c = cov(k), his = l => { const t = l.map(x => x === 'other' && ills().length > 1 ? 'other illness' : NAME[x]); return 'His ' + (t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' : '') + t.at(-1); }, rows = [['Accidents', '', 0, inDays(0), EXCL[k]], ['Any new illness', 'After the first 30 days', 31, inDays(30), EXCL[k]], ['Hernia, cataract and other listed operations', 'After 2 years', 730, inDays(0, 2), TWOYEAR[k]]];
  if (ills().length) {
    const late = on ? c.no : ills();
    if (on && c.yes.length) rows.push([his(c.yes), `With ${p.addName}`, p.day, inDays(p.day - 1), [p.page, earlyQ(k)]]);
    if (on && c.ask.length) rows.push([his(c.ask), `Only if ${p.by} confirms it`, p.day + .5, inDays(p.day - 1), [p.page, earlyQ(k)]]);
    if (late.length) rows.push([his(late), 'After 3 years', 1095, inDays(0, 3), WAITQ[k]]);
  }
  return rows.sort((a, b) => a[2] - b[2]);
}
function drawBuy() {
  const best = rank()[0].k, k = S.buy ||= best, p = PLANS[k], on = early() && canEarly(k), can = ills().length && canEarly(k), I = ills();
  const line = q => el('button', { className: 'link', type: 'button', textContent: `Page ${q[0]}`, onclick: () => openPage(k, ...q) });
  const row = (t, note, right, extra) => el('li', {}, el('b', { textContent: t }), el('span', { className: 'd' }, right || ''), note ? el('span', { className: 'hint', textContent: note }) : el('span'), extra || null);
  radios($('bwhich'), 'bwhich', Object.keys(PLANS).map(x => [x, PLANS[x].short]), k, v => { S.buy = v; drawBuy(); });
  $('btoday').textContent = inDays(0);
  $('bdates').replaceChildren(...coverDates(k).map(([t, note, , d, q]) => row(t, note, d, line(q))));
  const change = (step, name) => { const b = el('button', { className: 'link', type: 'button', textContent: 'Change', onclick: () => go(step) }); b.setAttribute('aria-label', 'Change ' + name); return b; };
  $('bfacts').replaceChildren(row(`Father, ${S.age}, ${S.city}`, '', change('who', 'age')), ...(I.length ? I.map(x => row(cap(NAME[x]), illText(x), change('illness', NAME[x]))) : [row('No illness', '', change('illness', 'illness'))]));
  $('bknow').replaceChildren(row('Leave an illness out, and they can cancel the policy and keep the premium', '', line(HIDE[k])), row('Changed your mind? Return it within 30 days of getting the policy', '', line(FREELOOK[k])), ...(breaksRule() ? [row('With his answers, the insurer may ask for tests, charge more or say no')] : []));
  const pay = el('button', { className: 'btn go', type: 'button', textContent: 'Continue to payment', disabled: true, onclick: endDemo });
  const money = (t, v, c, b) => el('div', { className: c || '' }, el('dt', {}, t, b ? ' ' : '', b || ''), el('dd', { textContent: v }));
  const toggle = can ? el('button', { className: 'link', type: 'button', textContent: on ? 'Remove' : 'Add', onclick: () => { S.start = on ? 'wait' : 'early'; drawBuy(); } }) : null;
  if (toggle) toggle.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${p.addName}`);
  $('bpay').replaceChildren(el('h3', { textContent: p.name }), el('p', { className: 'by', textContent: `${p.by}, ₹10 lakh cover` }),
    el('dl', { className: 'sum' }, money('Plan', rs(p.base)), can ? money(p.addName, on ? rs(p.add) : `${rs(p.add)} extra`, '', toggle) : null, money('A year', rs(yearly(p, on)), 'tot')),
    el('p', { className: 'hint', style: 'margin:0', textContent: `That’s ${rs(month(p, on))} a month.` + (S.age !== 50 || !/pune/i.test(S.city) || !only('diabetes') ? ' This is a real quote for a 50-year-old in Pune with diabetes, so his price will differ.' : '') }),
    el('label', { className: 'tick' }, el('input', { type: 'checkbox', id: 'btrue', onchange: e => { pay.disabled = !e.target.checked; } }), el('span', { textContent: 'His details are correct and no illness is left out.' })), pay);
}
function endDemo() {
  $('bpay').replaceChildren(el('h3', { textContent: 'The demo stops here' }), el('p', { style: 'margin-top:8px', textContent: 'Nothing was bought, and no details were saved. On the real site, payment comes next.' }), el('button', { className: 'btn', type: 'button', textContent: 'Start again', onclick: () => { Object.assign(S, START(), { step: 'who' }); drawExplain.sig = ''; go('who'); } }));
  $('bpay').setAttribute('tabindex', '-1'); $('bpay').focus();
}

/* ---------- talk to app.py ----------
   Streamlit shows this page in a frame. A question goes up as the component's value;
   the answer comes back in the next render. */
const up = (type, more) => parent.postMessage({ isStreamlitMessage: true, type: 'streamlit:' + type, ...more }, '*');
const waiting = {};
function askServer(request, stop = {}) {
  const id = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  up('setComponentValue', { dataType: 'json', value: { id, ...request } });
  return new Promise(done => {
    waiting[id] = done; stop.now = () => done({ problem: 'Stopped.', stopped: true });
    setTimeout(() => done({ problem: 'The AI took too long. Please try again.' }), 90000);
  });
}
addEventListener('message', e => {
  if (e.source !== parent || e.data?.type !== 'streamlit:render') return;
  const { live: on, reply } = e.data.args || {};
  if (live !== !!on) { live = !!on; if (S.step === 'ask') drawExplain(); if (S.step === 'illness') drawIll(); }
  if (reply?.error) console.warn('AI request failed:', reply.error);
  if (reply && waiting[reply.id]) { waiting[reply.id](reply); delete waiting[reply.id]; }
});
up('componentReady', { apiVersion: 1 });

/* ---------- start ---------- */
go(location.hash.slice(1) || S.step, false);
fetch('policies.json').then(r => r.json()).then(j => { POL = j; if (S.step === 'ask') drawExplain(); }).catch(() => { $('mode').textContent = 'The policy documents didn’t load. Refresh the page to try again.'; });
}
