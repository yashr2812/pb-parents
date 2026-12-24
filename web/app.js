{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
const STEPS = [['who', 'Who'], ['illness', 'Illness'], ['basics', 'Basics'], ['plans', 'Plans'], ['ask', 'Ask']];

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
let S = { step: 'who', age: 50, city: 'Pune', budget: 1200, company: 'no', start: 'early', ill: {}, plan: 'care' };
let POL = null, live = false, busy = false; // live: Gemini is connected

/* ---------- navigation ---------- */
function go(step, push = true) {
  if (!STEPS.some(s => s[0] === step)) step = 'who';
  S.step = step;
  for (const [k] of STEPS) $('s-' + k).hidden = k !== step;
  for (const b of $('nav').children) b.dataset.s === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
  if (push && location.hash !== '#' + step) location.hash = step;
  ({ who: drawWho, illness: drawIll, basics: drawBasics, plans: drawPlans, ask: drawExplain })[step]();
  if (push) $('page').scrollTo(0, 0);
}
$('nav').append(...STEPS.map(([k, t], i) => { const b = el('button', { type: 'button', textContent: `${i + 1}. ${t}`, onclick: () => go(k) }); b.dataset.s = k; return b; }));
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
}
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
const RULE = { care: 70, niva: 31, hdfc: 30 };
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
    const p = r.p, best = !i && !r.over && !(p.accepts && breaksRule()) && r.miss < 1 && (!e || cov(r.k).yes.length > 0), pg = r.on ? p.page : RULE[r.k];
    return el('article', { className: 'plan' + (best ? ' best' : '') },
      el('div', {}, best ? el('span', { className: 'tag', textContent: 'Best for him' }) : null, el('h3', { textContent: p.name }), el('p', { className: 'by', textContent: p.by }),
        d ? el('p', { className: 'when', textContent: whenLine(r) }) : null),
      el('div', { className: 'price' }, el('div', { className: 'num' }, rs(r.m), el('small', { textContent: ' a month' })),
        d && canEarly(r.k) ? el('p', { className: 'low', textContent: e ? `${rs(month(p, false))} if he can wait 3 years` : `${rs(month(p, true))} to cover it from day ${p.day}` }) : null),
      el('p', { className: 'why' }, el('b', { textContent: 'Why this plan? ' }), why(r, i)),
      el('ul', {}, ...[accepts(r.k, p), r.on ? checkLine(r.k, p) : null, r.on ? `${rs(p.add)} a year of this price is for early ${I.length === 1 && I[0] !== 'other' ? names(I) + ' ' : ''}cover. ${p.keep}` : null].filter(Boolean).map(t => el('li', { textContent: t }))),
      el('div', { className: 'row' }, el('button', { className: 'btn' + (best ? ' go' : ''), type: 'button', textContent: 'Ask about this plan', onclick: () => { S.plan = r.k; go('ask'); } }),
        d ? el('button', { className: 'link', type: 'button', textContent: `See the policy line, page ${pg}`, onclick: () => openPage(r.k, pg, r.on ? earlyQ(r.k) : 'excluded until the expiry of 36 months') }) : null));
  }));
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
function openPage(k, page, quote) {
  if (!POL?.[k]) return;
  $('pgh').textContent = `${label(k)}, page ${page}`;
  const t = POL[k].pages[page - 1] || '', box = $('pgt'); box.textContent = '';
  const parts = (quote || '').match(/[\p{L}\p{N}]+/gu), m = parts && t.match(new RegExp(parts.join('[^\\p{L}\\p{N}]*'), 'iu'));
  if (m) box.append(t.slice(0, m.index), el('mark', { textContent: m[0] }), t.slice(m.index + m[0].length)); else box.textContent = t;
  $('dlg').showModal(); box.querySelector('mark')?.scrollIntoView({ block: 'center' });
}
$('cl').onclick = () => $('dlg').close();
const label = k => k === 'all' ? 'All three plans' : PLANS[k]?.short || POL?.[k]?.name || k;

/* ---------- 5. ask ---------- */
const linked = () => S.ill.diabetes ? 'diabetes' : S.ill.bp ? 'blood pressure' : '';
const hideQ = () => ['hide', ills().length ? `What if we don’t mention his ${names(ills())}?` : 'What if we leave out an old illness?'];
const qAll = () => [['best', 'Which plan is best for him, and why?'], ['hernia', 'Which plan pays for a hernia soonest?'], hideQ()];
const qOne = k => [ills().length ? ['when', `When ${is(ills())} his ${names(ills())} covered?`] : null, linked() ? ['stroke', `He has a stroke in year 1 and the doctor links it to ${linked()}. Will they pay?`] : null, ['hernia', 'He needs a hernia operation in 6 months. Will they pay?'], hideQ(), PLANS[k] && canEarly(k) ? ['stop', 'Can we stop paying the extra later?'] : null, ['room', 'He takes a deluxe room. What do we pay?']].filter(Boolean);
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

function drawExplain() {
  const keys = ['all'].concat(POL ? Object.keys(POL) : Object.keys(PLANS));
  $('which').replaceChildren(...keys.map(k => el('label', {}, el('input', { type: 'radio', name: 'which', value: k, checked: S.plan === k, onchange: () => { S.plan = k; drawExplain(); } }), el('span', { textContent: label(k) }))));
  const Q = S.plan === 'all' ? qAll() : qOne(S.plan), sig = ills().join();
  if (sig !== drawExplain.sig) { $('log').replaceChildren(); turns.length = 0; drawExplain.sig = sig; } // answers were for another illness
  $('chips').replaceChildren(...Q.map(([id, t]) => el('button', { type: 'button', textContent: t, onclick: () => ask(t, id) })));
  if (POL && !$('log').children.length && (S.plan === 'all' || PLANS[S.plan])) ask(Q[0][1], Q[0][0]);
  $('mode').textContent = !POL ? 'Loading the policy documents…' : live ? 'The ready questions have answers checked by hand. Type your own and Gemini reads the policy to answer it. Please don’t enter personal details.' : 'Live AI isn’t connected right now. The ready questions still work. Their answers were written and checked by hand.';
}
function answerCard(k, a, steps) {
  const st = a.status in VERD ? a.status : 'depends', box = el('div', { className: 'a' });
  box.append(el('span', { className: 'verd ' + st, textContent: [VERD[st], label(k)].filter(Boolean).join(' · ') }), el('h3', { textContent: String(a.answer || '') }));
  if (a.forHim) box.append(el('p', { className: 'him', textContent: String(a.forHim) }));
  let bad = 0;
  for (const q of (Array.isArray(a.quotes) ? a.quotes : []).slice(0, 4)) {
    const txt = String(q?.text || ''), qk = k === 'all' ? q?.plan : k, at = checkQuote(qk, +q?.page, txt); if (!txt) continue; if (!at) bad++;
    box.append(el('blockquote', {}, el('span', { textContent: '“' + txt + '”' }), el('footer', {},
      at ? el('span', { className: 'good', textContent: `Found in ${k === 'all' ? label(qk) : 'the policy'}, page ${at}` }) : el('span', { className: 'bad', textContent: 'This line wasn’t found in the policy. Don’t rely on it.' }),
      at ? el('button', { className: 'link', type: 'button', textContent: 'Open the page', onclick: () => openPage(qk, at, txt) }) : null)));
  }
  if (st === 'not_found' || bad || a.askPerson) box.append(el('p', { className: 'note', textContent: 'Ask a person before you decide. Send them this: “' + (a.question || '') + '” for ' + label(k) + '.' }));
  if (steps?.length) box.append(el('details', { style: 'margin-top:12px' }, el('summary', { className: 'hint', style: 'cursor:pointer', textContent: a.hand ? 'How this was made' : 'What the AI read' }), el('ul', { className: 'steps' }, ...steps.map(s => el('li', { textContent: s })))));
  return box;
}
const turns = [];
function facts(k) {
  const p = PLANS[k];
  return `Known facts from outside the policy document (not quotable): for this father, ${p.name} costs ${p.base} rupees a year. These prices come from a quote for diabetes on tablets. The early cover option is "${p.addName}", ${p.add} rupees a year, cover from day ${p.day}. ${p.stopLong}` + (k === 'niva' ? ' The variant quoted is Elite.' : '');
}
async function ask(q, id) { // a ready question has an id and a hand-checked answer
  if (busy || !POL) return;
  const k = S.plan, m = el('div', { className: 'msg' }, el('p', { className: 'q', textContent: q }));
  $('log').prepend(m);
  const found = hand(k, id);
  const useHand = note => {
    if (!found) { m.append(el('div', { className: 'a' }, el('p', { textContent: note + (id && !found ? ' There’s no ready-made answer to this one for ' + label(k) + '.' : ' Try one of the ready-made questions above.') }))); return; }
    const [status, answer, forHim, quotes] = found;
    m.append(answerCard(k, { status, answer, forHim, question: q, hand: 1, quotes: quotes.map(x => k === 'all' ? { plan: x[0], page: x[1], text: x[2] } : { page: x[0], text: x[1] }) }, ['Written and checked by hand against the policy PDFs. No AI was used for this answer.']));
  };
  if (found) return useHand('');
  if (!live) return useHand('Live AI isn’t connected right now, so typed questions can’t be answered.');
  busy = true;
  const wait = el('div', { className: 'a' }, el('p', { textContent: 'Reading ' + label(k) + '…' })), stop = {};
  wait.append(el('button', { className: 'link', type: 'button', textContent: 'Stop', onclick: () => stop.now?.() })); m.append(wait);
  const last = turns.filter(t => t.k === k).at(-1);
  const reply = await Promise.race([
    askServer({ plan: k, question: q.slice(0, 400), situation: situation(), facts: (k === 'all' ? Object.keys(PLANS) : [k]).map(j => `${label(j)}: ${facts(j)}`).join('\n'), before: last ? `${last.q}\n${last.a}`.slice(0, 800) : '' }),
    new Promise(done => { stop.now = () => done({ stopped: true }); setTimeout(() => done({ problem: 'The AI took too long. Please try again.' }), 90000); })
  ]);
  wait.remove(); busy = false;
  if (reply.stopped) return m.append(el('p', { className: 'hint', textContent: 'Stopped.' }));
  if (reply.problem) return useHand(reply.problem);
  m.append(answerCard(k, { ...reply.answer, question: q }, reply.steps));
  turns.push({ k, q, a: reply.answer.answer });
}
const situation = () => `Father, ${S.age} years old, ${S.city}. Illness: ${Object.keys(S.ill).map(k => ILL[k][0] + ' (' + illText(k) + ')').join(', ') || 'none declared'}. Company cover: ${comp()[S.company]}. Wants early cover: ${S.start === 'early' ? 'as early as possible' : 'can wait 3 years'}. Budget: ${S.budget > 5000 ? 'above 1500' : S.budget} rupees a month.`;
$('askf').onsubmit = e => { e.preventDefault(); const q = $('qbox').value.trim(); if (!q || busy) return; $('qbox').value = ''; ask(q); };

/* ---------- talk to app.py ----------
   Streamlit shows this page in a frame. A question goes up as the component's value;
   the answer comes back in the next render. */
const up = (type, more) => parent.postMessage({ isStreamlitMessage: true, type: 'streamlit:' + type, ...more }, '*');
const waiting = {};
function askServer(request) {
  const id = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  up('setComponentValue', { dataType: 'json', value: { id, ...request } });
  return new Promise(done => { waiting[id] = done; });
}
addEventListener('message', e => {
  if (e.source !== parent || e.data?.type !== 'streamlit:render') return;
  const { live: on, reply } = e.data.args || {};
  if (live !== !!on) { live = !!on; if (S.step === 'ask') drawExplain(); }
  if (reply && waiting[reply.id]) { waiting[reply.id](reply); delete waiting[reply.id]; }
});
up('componentReady', { apiVersion: 1 });

/* ---------- start ---------- */
go(location.hash.slice(1) || S.step, false);
fetch('policies.json').then(r => r.json()).then(j => { POL = j; if (S.step === 'ask') drawExplain(); }).catch(() => { $('mode').textContent = 'The policy documents didn’t load. Refresh the page to try again.'; });
}
