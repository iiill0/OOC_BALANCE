{
'use strict';
const $ = id => document.getElementById(id);
const K = { opts: 'bg.opts', sets: 'bg.sets', cur: 'bg.cur', paste: 'bg.paste', mode: 'bg.mode', sample: 'bg.sample' };
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const tick = () => new Promise(r => setTimeout(r, 0));

/* ---------- OOC ---------- */
let opts = Object.assign({ n: 5, theme: '', who: 'char', custom: '', react: true, guess: false, me: '' }, load(K.opts, {}));
if (![5, 8, 10, 12].includes(+opts.n)) opts.n = 5;
function customList(t) {
  return String(t || '').split('\n').map(s => s.trim().replace(/^\d{1,2}\s*[.)]\s*/, '')).filter(Boolean).map(s => {
    const p = s.split(/\s+(?:vs\.?|VS\.?|Vs\.?)\s+|\s*(?:↔|⟷|<->)\s*|\s+\/\s+/);
    return p.length === 2 && p[0].trim() && p[1].trim() ? { a: p[0].trim(), b: p[1].trim() } : null;
  }).filter(Boolean).slice(0, 12);
}
function rules(o, cl) {
  return (cl.length ? [] : ['- 둘 다 끌려서 고민되는 질문으로. A·B는 각 20자 이내, 문제마다 다른 소재로. 상황 설명이 필요할 때만 질문 줄에 한 줄.'])
    .concat(['- 고름은 A나 B 하나만. 둘 다·둘 다 싫음 금지.',
      '- 이유는 {{char}} 말투로 60자 이내. 성격과 {{user}}와의 관계가 드러나게.'],
    o.react ? ['- 같으면·다르면: {{user}}가 같은 쪽/다른 쪽을 골랐을 때 {{char}}의 반응. 각 30자 이내.'] : [],
    o.guess ? ['- 예상: {{user}}가 고를 것 같은 쪽을 A나 B로.'] : [],
    ['- 결과: {{user}}와 통한 개수에 따른 {{char}}의 한마디. 많이·반반·적게 각 40자 이내.'],
    cl.length ? [] : ['- 아래 예시는 형식일 뿐. 질문은 새로 지을 것.']);
}
function formatLines(o, cl, n) {
  const q1 = cl[0] ? '1. A: ' + cl[0].a + ' / B: ' + cl[0].b : '1. A: 선택지 / B: 선택지';
  return ['〔START〕', '이름: {{char}}의 이름', '상대: {{user}}의 이름', '제목:', q1, '질문:', '고름: A 또는 B', '이유:']
    .concat(o.react ? ['같으면:', '다르면:'] : [], o.guess ? ['예상:'] : [],
      [n > 1 ? '(2번부터 ' + n + '번까지 같은 형식)' : '', '결과 많이:', '결과 반반:', '결과 적게:', '〔END〕'].filter(Boolean));
}
function buildOOC(o, retry) {
  const cl = o.who === 'me' ? customList(o.custom) : [], n = cl.length || +o.n;
  const head = retry ? ['[OOC: 롤플레이 중단. 방금 답은 형식이 틀렸음. 이 요청에만 답할 것.'] : ['[OOC: 롤플레이 중단. 이 요청에만 답할 것.'];
  const ask = cl.length
    ? ['{{char}}가 {{user}}와 밸런스 게임을 함. {{user}}가 낸 아래 질문 ' + n + '개에 {{char}}가 직접 답할 것.'].concat(cl.map((q, i) => (i + 1) + '. ' + q.a + ' vs ' + q.b))
    : ['{{char}}가 {{user}}와 하려고 밸런스 게임 질문 ' + n + '개를 내고 직접 답할 것. ' + (o.theme ? '주제는 ' + o.theme + '.' : '주제는 {{char}}와 지금 둘 사이 분위기에 맞출 것.')];
  return head.concat(ask, rules(o, cl), formatLines(o, cl, n), ['형식 외의 말·지문·대사는 쓰지 말 것.]']).join('\n');
}
function renderOOC() {
  const t = buildOOC(opts);
  $('ooc-box').value = t;
  $('ooc-sum').textContent = '문구 보기 · ' + t.length + '자';
  const me = opts.who === 'me', cl = customList(opts.custom);
  $('f-char').hidden = me; $('f-me').hidden = !me;
  $('custom-n').textContent = cl.length ? '질문 ' + cl.length + '개를 보내요.' + (cl.length >= 12 ? ' 12개까지만 받아요.' : '') : 'vs로 나뉜 줄이 아직 없어요.';
  $('seg-who').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === opts.who)));
}
function readOpts() {
  opts = { n: +$('o-n').value || 5, theme: $('o-theme').value, who: opts.who, custom: $('o-custom').value, react: $('o-react').checked, guess: $('o-guess').checked, me: $('o-me').value };
  save(K.opts, opts); renderOOC();
}

/* ---------- 붙여넣기 정리 ---------- */
function cleanup(raw) {
  let t = String(raw || '').replace(/\r\n?/g, '\n').replace(/[​-‍﻿]/g, '').replace(/[ 　]/g, ' ');
  t = t.replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  t = t.replace(/[〔【〖〘]/g, '[').replace(/[〕】〗〙]/g, ']').replace(/[“”]/g, '"').replace(/[‘’`´]/g, "'").replace(/[│┃｜]/g, '|');
  t = t.replace(/```[^\n]*/g, '');
  let lines = t.split('\n').map(s => s.replace(/\s+$/, '').replace(/^\s*>+\s?/, '').replace(/^\s*#{1,6}\s+/, '').replace(/\*\*\*|\*\*|__|~~/g, ''));
  lines = lines.filter(s => !/^\s*\*[^*]+\*\s*$/.test(s));
  lines = lines.map(s => s.replace(/\*([^*\n]+)\*/g, '$1').replace(/\*/g, ''));
  return lines.join('\n').trim();
}
function between(t) {
  const s = t.match(/\[\s*START\s*\]/i);
  if (!s) return { text: t, markers: 'none' };
  const rest = t.slice(s.index + s[0].length), e = rest.match(/\[\s*END\s*\]/i);
  return e ? { text: rest.slice(0, e.index), markers: 'both' } : { text: rest, markers: 'start' };
}

/* ---------- 해석 ---------- */
const KEYMAP = { '제목': 'title', '게임제목': 'title', 'title': 'title',
  '이름': 'name', '캐릭터': 'name', '캐릭터이름': 'name', 'char': 'name', 'name': 'name',
  'a': 'a', '선택지a': 'a', 'a안': 'a', 'b': 'b', '선택지b': 'b', 'b안': 'b',
  '질문': 'q', '상황': 'q', '문제': 'q', 'q': 'q',
  '고름': 'pick', '고른것': 'pick', '선택': 'pick', '내선택': 'pick', '답': 'pick', '정답': 'pick', 'pick': 'pick', 'choice': 'pick',
  '이유': 'why', '고른이유': 'why', '선택이유': 'why', 'why': 'why',
  '같으면': 'same', '같을때': 'same', '같음': 'same', '일치': 'same', '같은선택': 'same',
  '다르면': 'diff', '다를때': 'diff', '다름': 'diff', '불일치': 'diff', '다른선택': 'diff',
  '예상': 'guess', '예측': 'guess', '네선택예상': 'guess',
  '상대': 'user', '상대이름': 'user', '유저': 'user', '유저이름': 'user', 'user': 'user', 'pc': 'user', '플레이어': 'user',
  '결과많이': 'rhi', '결과높음': 'rhi', '결과상': 'rhi', '많이': 'rhi', '결과반반': 'rmid', '결과중간': 'rmid', '결과중': 'rmid', '반반': 'rmid', '결과적게': 'rlo', '결과낮음': 'rlo', '결과하': 'rlo', '적게': 'rlo' };
const KEY_RE = /^\s*(?:[-•·▶▷>]\s*)?\[?\s*([^:\]\n]{1,8}?)\s*\]?\s*:\s*(.*)$/;
const QNUM_RE = /^\s*(?:[-•·▶>]\s*)?(?:Q|문제|No\.?)?\s*(\d{1,2})\s*(?:번\s*[.):]?|[.)\]:])\s*(.*)$/i;
const AB_RE = /^\s*([AaBb])\s*[.)]\s*(.+)$/;
const QP = { '"': '"', "'": "'", '『': '』', '「': '」', '《': '》', '〈': '〉' };
const unq = s => { s = String(s || '').trim().replace(/^\(.*(이내|비움|같은 형식|A 또는 B|의 이름).*\)$/, '').trim(); while (s.length > 1 && QP[s[0]] && s.endsWith(QP[s[0]]) && s.indexOf(QP[s[0]], 1) === s.length - 1) s = s.slice(1, -1).trim(); return s; };
const optTxt = s => unq(String(s || '').replace(/^\s*[AaBb]\s*[.):]\s*/, '').replace(/[\/|,]\s*$/, '')).slice(0, 80);
function splitAB(s) {
  const m = s.match(/^\s*[Aa]\s*[.):]\s*(.+?)\s*(?:[\/|]\s*|\s+)[Bb]\s*[.):]\s*(.+)$/);
  if (m) return { a: m[1], b: m[2] };
  const p = s.split(/\s+(?:vs\.?|VS\.?|Vs\.?)\s+|\s*(?:↔|⟷|<->)\s*/);
  if (p.length === 2 && p[0].trim() && p[1].trim()) return { a: p[0], b: p[1] };
  return null;
}
function normAB(v, q) {
  const s = String(v || '').trim(); if (!s) return '';
  const m = s.match(/^[\s(\[「"'<]*([AaBb])(?![a-z])/);
  if (m) return m[1].toUpperCase();
  const t = s.replace(/\s+/g, ''), na = q.a.replace(/\s+/g, ''), nb = q.b.replace(/\s+/g, '');
  if (na && t.includes(na) && !(nb && t.includes(nb))) return 'A';
  if (nb && t.includes(nb) && !(na && t.includes(na))) return 'B';
  if (/^(첫|앞|왼|에이)/.test(t)) return 'A';
  if (/^(두|뒤|오른|비)/.test(t)) return 'B';
  return '';
}
function parseSet(raw, custom) {
  const out = { s: null, problem: null };
  if (!String(raw || '').trim()) { out.problem = 'empty'; return out; }
  const ex = between(cleanup(raw));
  const g = {}, qs = []; let cur = null, last = null;
  const newQ = n => { cur = { n: n || qs.length + 1, q: '', a: '', b: '', pick: '', why: '', same: '', diff: '', guess: '' }; qs.push(cur); last = null; };
  const setAB = o => { if (!cur || (cur.a && cur.b)) newQ(); cur.a = o.a; cur.b = o.b; last = null; };
  function handle(line, sub) {
    if (!line.trim()) return;
    const qm = !sub && line.match(QNUM_RE);
    if (qm) { newQ(+qm[1]); if (qm[2].trim()) handle(qm[2], true); return; }
    const ab = line.match(AB_RE);
    if (ab && !splitAB(line)) { const k = ab[1].toLowerCase(); if (!cur || (k === 'a' && cur.a)) newQ(); cur[k] = ab[2]; last = k; return; }
    const m = line.match(KEY_RE), k = m ? KEYMAP[m[1].toLowerCase().replace(/\s+/g, '')] : null;
    const both = splitAB(line);
    if (both && (!k || k === 'a')) { setAB(both); return; }
    if (k) {
      const v = m[2].trim();
      if (k === 'title' || k === 'name' || k === 'user' || /^r/.test(k)) { g[k] = ((g[k] ? g[k] + ' ' : '') + v).trim(); last = 'g:' + k; return; }
      if (k === 'a') {
        const sp = v.split(/\s*[\/|]\s*[Bb]\s*[.):]\s*|\s+[Bb]\s*:\s*/);
        if (!cur || cur.a) newQ();
        cur.a = sp[0]; if (sp[1]) cur.b = sp[1]; last = 'a'; return;
      }
      if (k === 'q' && cur && cur.a && cur.b && (cur.pick || cur.why)) newQ();
      if (!cur) newQ();
      if (k === 'q') { const sab = splitAB(v); if (sab) { cur.a = sab.a; cur.b = sab.b; last = null; return; } }
      cur[k] = ((cur[k] ? cur[k] + ' ' : '') + v).trim(); last = k; return;
    }
    if (last && /^g:r/.test(last)) { g[last.slice(2)] += ' ' + line.trim(); return; }
    if (cur && /^(why|same|diff|q)$/.test(last || '')) { cur[last] += ' ' + line.trim(); return; }
    if (cur && !cur.q && !cur.a) cur.q = line.trim();
  }
  ex.text.split('\n').forEach(l => handle(l, false));
  const cl = custom || [];
  qs.forEach((q, i) => { const c = cl[q.n - 1] || cl[i]; if (c && (!q.a || !q.b)) { q.a = q.a || c.a; q.b = q.b || c.b; } });
  const good = qs.map(q => {
    const a = optTxt(q.a), b = optTxt(q.b);
    if (!a || !b || /^선택지$/.test(a)) return null;
    const r = { q: unq(q.q).slice(0, 200), a, b };
    r.pick = normAB(q.pick, r); r.guess = normAB(q.guess, r);
    r.why = unq(q.why).slice(0, 500); r.same = unq(q.same).slice(0, 300); r.diff = unq(q.diff).slice(0, 300);
    return r;
  }).filter(Boolean).slice(0, 15);
  if (!good.length) { out.problem = ex.markers !== 'none' && !ex.text.trim() ? 'markers-empty' : 'no-q'; return out; }
  const name = unq(g.name).replace(/의\s*이름$/, '').slice(0, 24), uname = unq(g.user).replace(/의\s*이름$/, '').slice(0, 24);
  out.s = { title: unq(g.title).slice(0, 30) || '이름 없는 밸런스 게임', name: /\{\{|^캐릭터$/.test(name) ? '' : name, qs: good,
    user: /\{\{|^(유저|상대|나)$/.test(uname) ? '' : uname,
    res: { hi: unq(g.rhi).slice(0, 300), mid: unq(g.rmid).slice(0, 300), lo: unq(g.rlo).slice(0, 300) } };
  return out;
}

/* ---------- 예시 ---------- */
const SAMPLE_TEXT = ['*괜히 휴대폰을 만지작거리다 화면을 내민다.*', '"자기 전에 딱 다섯 개만. 도망가기 없기."', '〔START〕',
  '이름: 서윤', '상대: 지호', '제목: 자기 전에 딱 다섯 개만',
  '1. A: 평생 연락 먼저 하기 / B: 평생 답장 늦게 받기', '고름: A', '이유: 어차피 지금도 내가 먼저 하잖아. …뭐, 싫진 않아.',
  '같으면: 그치? 기다리는 쪽이 더 힘들어.', '다르면: 흥. 그럼 계속 늦게 답해 봐, 내가 보채 줄게.', '예상: B',
  '2. A: 비 오는 날 우산 하나 같이 쓰기 / B: 맑은 날 손잡고 걷기', '고름: A', '이유: 우산 핑계 대면 어깨 붙어 있어도 이상하지 않잖아.',
  '같으면: …너도 그 생각 했구나.', '다르면: 손은 맑은 날 말고도 잡을 수 있는데.', '예상: A',
  '3. 질문: 딱 하루만 가능하다면', 'A: 내 속마음이 너한테 다 들리기', 'B: 네 속마음이 나한테 다 들리기', '고름: B',
  '이유: 내 건 들키면 곤란해. 네 건… 좀 궁금하고.', '같으면: 뭐야, 너도 숨기는 거 있어?', '다르면: 진짜? 들어도 후회 안 할 자신 있어?', '예상: A',
  '4. 싸우고 먼저 사과하기 vs 사과 받을 때까지 버티기', '고름: A', '이유: 버티는 동안 네 얼굴 못 보는 게 더 손해야.',
  '같으면: 좋아, 그럼 우리 싸울 일 없겠다.', '다르면: 그럼 내가 먼저 할게. 대신 빨리 받아 줘.', '예상: A',
  '5. A: 새벽 3시에 걸려 온 전화 / B: 아침 7시 모닝콜', '고름: A', '이유: 새벽에 거는 건 진짜 보고 싶을 때만이잖아.',
  '같으면: 그럼 오늘 3시에 걸어도 돼?', '다르면: 아침잠 많은 거 알면서 그걸 골라?', '예상: B',
  '결과 많이: 이 정도면 너, 내 머릿속 들어와 본 거 아니야?', '결과 반반: 반은 통했네. 나머지 반은 천천히 알아가면 되고.',
  '결과 적게: 하나도 안 맞네. …그래서 더 궁금해진 거 알아?', '〔END〕'].join('\n');

/* ---------- 목록 ---------- */
let sets = load(K.sets, []);
if (!Array.isArray(sets)) sets = [];
sets = sets.filter(r => r && r.id && r.s && Array.isArray(r.s.qs) && r.s.qs.length).slice(-30);
/* 예전 버전이 문장 끝 ')'를 지운 채 저장한 게임을 고쳐 줌 */
const fixP = t => { if (typeof t !== 'string') return t; const o = (t.match(/\(/g) || []).length, c = (t.match(/\)/g) || []).length; return o > c ? t + ')'.repeat(o - c) : t; };
sets.forEach(r => { const st = r.s; ['title', 'name', 'user'].forEach(k => { st[k] = fixP(st[k]); }); st.qs.forEach(q => ['q', 'a', 'b', 'why', 'same', 'diff'].forEach(k => { q[k] = fixP(q[k]); })); if (st.res) Object.keys(st.res).forEach(k => { st.res[k] = fixP(st.res[k]); }); });
save(K.sets, sets);
let cur = load(K.cur, null), showSample = !sets.length, sampleR = null;
function fixRec(r) { if (!Array.isArray(r.mine)) r.mine = []; r.pos = Math.max(0, Math.min(r.s.qs.length, +r.pos || 0)); if (!r.s.res) r.s.res = {}; return r; }
const sampleRec = () => sampleR || (sampleR = fixRec(Object.assign({ id: 'sample', s: parseSet(SAMPLE_TEXT).s }, load(K.sample, {}))));
function recNow() { return showSample ? sampleRec() : fixRec(sets.find(r => r.id === cur) || sets[sets.length - 1] || sampleRec()); }
function saveRec(r) { if (r.id === 'sample') save(K.sample, { mine: r.mine, pos: r.pos }); else save(K.sets, sets); }
function renderHist() {
  $('band').hidden = !showSample || !sets.length;
  $('btn-sample').hidden = showSample;
  $('btn-wipe').hidden = !sets.length;
  const box = $('hist');
  if (showSample || !sets.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const r = recNow();
  box.innerHTML = sets.map(h => '<button type="button" data-id="' + esc(h.id) + '" aria-pressed="' + (h === r) + '">' + esc(h.s.title) + '</button>').join('') +
    '<button type="button" id="btn-del">이 게임 지우기</button>';
  const on = box.querySelector('[aria-pressed=true]'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
$('hist').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'btn-del') {
    const r = recNow(); sets = sets.filter(h => h !== r); save(K.sets, sets);
    cur = sets.length ? sets[sets.length - 1].id : null; save(K.cur, cur);
    if (!sets.length) showSample = true;
    toast('게임을 지웠어요'); renderAll(); return;
  }
  cur = b.dataset.id; save(K.cur, cur); renderAll();
});

/* ---------- 게임판 ---------- */
let mode = load(K.mode, 'play') === 'view' ? 'view' : 'play', rec = null, fresh = false;
const nameOf = r => ((r || rec).s.name || '캐릭터');
const initial = r => Array.from(nameOf(r))[0];
const userOf = r => (String(opts.me || '').trim() || (r || rec).s.user || '나');
const jo = (w, a, b) => {
  const h = String(w).replace(/\s*[(\[][^)\]]*[)\]]\s*$/, '').match(/[\uAC00-\uD7A3](?=[^\uAC00-\uD7A3]*$)/);
  const c = h ? h[0].charCodeAt(0) : 0;
  return w + (c && (c - 0xAC00) % 28 ? a : b);
};
const DEF = { hi: '이 정도면 우리, 꽤 잘 맞는 거 아니야?', mid: '반은 통했네. 나머지 반은 천천히 알아가자.', lo: '하나도 안 맞네. …그래서 더 궁금해.' };
const sideTxt = (q, s) => s === 'A' ? q.a : q.b;
function stats(r) {
  r = r || rec; const qs = r.s.qs; let done = 0, same = 0, gOk = 0, gN = 0;
  qs.forEach((q, i) => { const m = r.mine[i]; if (!m) return; done++; if (q.pick && m === q.pick) same++; if (q.guess) { gN++; if (q.guess === m) gOk++; } });
  const ratio = done ? same / done : 0;
  return { n: qs.length, done, same, gOk, gN, tier: ratio >= .7 ? 'hi' : ratio >= .4 ? 'mid' : 'lo', play: mode === 'play' && done > 0 };
}
function renderDots() {
  const qs = rec.s.qs, end = rec.pos >= qs.length;
  $('dots').innerHTML = qs.map((q, i) => {
    const m = rec.mine[i], c = mode === 'play' && m ? (q.pick && m === q.pick ? 'same' : 'diff') : (mode === 'view' && i < rec.pos ? 'seen' : '');
    return '<button type="button" data-i="' + i + '" class="' + c + '"' + (i === rec.pos ? ' aria-current="step"' : '') + ' aria-label="' + (i + 1) + '번 문제' + (c === 'same' ? ', 통함' : c === 'diff' ? ', 다름' : '') + '">' + (i + 1) + '</button>';
  }).join('') + '<button type="button" class="end" data-i="' + qs.length + '"' + (end ? ' aria-current="step"' : '') + '>결과</button>';
}
function renderPlay() {
  const qs = rec.s.qs, i = rec.pos, q = qs[i], mine = rec.mine[i], open = mode === 'view' || !!mine;
  $('q-no').textContent = (i + 1) + ' / ' + qs.length;
  $('q-tx').textContent = q.q || '둘 중 하나만 고른다면?';
  $('t-a-x').textContent = q.a; $('t-b-x').textContent = q.b;
  const duel = $('duel');
  duel.classList.toggle('lock', open); duel.classList.toggle('open', open && !!q.pick);
  ['A', 'B'].forEach(s => {
    const t = $('t-' + s.toLowerCase()), on = open && q.pick === s;
    t.classList.toggle('on', on); t.classList.toggle('off', open && !!q.pick && !on);
    t.setAttribute('aria-pressed', String(mode === 'play' && mine === s));
    t.setAttribute('aria-label', s + ': ' + sideTxt(q, s) + (on ? ', ' + nameOf() + '의 선택' : '') + (mine === s ? ', 내 선택' : ''));
    const tags = [];
    if (mode === 'play' && mine === s) tags.push('<span class="tag me"><i>' + esc(Array.from(userOf())[0]) + '</i>' + esc(userOf()) + '</span>');
    if (on) tags.push('<span class="tag"><i>' + esc(initial()) + '</i>' + esc(nameOf()) + '</span>');
    $('t-' + s.toLowerCase() + '-g').innerHTML = tags.join('');
  });
  const vs = $('vs'), same = mode === 'play' && mine && q.pick ? mine === q.pick : null;
  vs.className = 'vs' + (same === true ? ' same' : same === false ? ' diff' : '');
  vs.textContent = same === true ? '통!' : same === false ? '앗' : 'VS';
  const rv = $('reveal');
  if (!open) {
    rv.innerHTML = '<p class="wait">먼저 골라 보세요. ' + esc(nameOf()) + '의 답은 그다음에 공개돼요.</p>';
  } else {
    const av = '<span class="av ' + (q.pick ? q.pick.toLowerCase() : '') + '" aria-hidden="true">' + esc(initial()) + '</span>';
    let h = '<div class="say">' + av + '<p class="bub"><small>' + esc(nameOf()) + (q.pick ? ' · ' + q.pick + ' 골랐어요' : ' · 고르지 않았어요') + '</small>' + esc(q.why || (q.pick ? '"' + sideTxt(q, q.pick) + '" 쪽이야.' : '…둘 다 못 고르겠어.')) + '</p></div>';
    if (mode === 'play' && q.pick) {
      const line = same ? q.same : q.diff;
      if (line) h += '<div class="say d2">' + av + '<p class="bub re' + (same ? '' : ' no') + '">' + esc(line) + '</p></div>';
      if (q.guess) h += '<p class="guess">' + esc(nameOf()) + '의 예상: ' + esc(userOf() === '나' ? '네가' : jo(userOf(), '이', '가')) + ' <b>' + q.guess + '</b>를 고를 줄 알았대요 · ' + (q.guess === mine ? '<b>맞혔어요</b>' : '빗나갔어요') + '</p>';
    }
    rv.innerHTML = h;
  }
  if (!fresh) rv.querySelectorAll('.say,.guess').forEach(e => { e.style.animation = 'none'; });
  $('btn-prev').disabled = i === 0;
  const nx = $('btn-next');
  nx.textContent = i === qs.length - 1 ? '결과 보기' : '다음 문제';
  nx.disabled = mode === 'play' && !mine;
}
function renderEnd() {
  const st = stats(), qs = rec.s.qs, nm = nameOf();
  $('e-score').innerHTML = st.play
    ? '<div class="big">' + st.same + '<small> / ' + st.done + '</small></div><div><p><b>' + esc(userOf() === '나' ? jo(nm, '과', '와') + ' ' : jo(userOf(), '과', '와') + ' ' + nm + ', ') + (st.same ? st.same + '개 통했어요' : '하나도 안 통했어요') + '</b>' +
      (st.done < st.n ? '아직 ' + (st.n - st.done) + '문제를 안 골랐어요. ' : '') + (st.gN ? esc(jo(nm, '이', '가')) + ' ' + esc(userOf() === '나' ? '내' : userOf() + '의') + ' 선택을 ' + st.gOk + '/' + st.gN + '개 맞혔어요.' : '') + '</p>' +
      '<div class="meter" aria-hidden="true">' + qs.map((q, i) => '<i class="' + (rec.mine[i] && q.pick === rec.mine[i] ? 'on' : '') + '"></i>').join('') + '</div></div>'
    : '<div><p><b>' + esc(nm) + '의 선택 ' + qs.length + '개</b>' + (mode === 'play' ? '같이 고르기로 하면 통한 개수를 세어 줘요.' : '답만 보기로 봤어요. 같이 고르기로 바꾸면 내 선택도 남겨요.') + '</p></div>';
  const say = $('e-say');
  if (st.play) { say.hidden = false; say.innerHTML = '<span class="av" aria-hidden="true">' + esc(initial()) + '</span><p class="bub"><small>' + esc(nm) + '</small>' + esc(rec.s.res[st.tier] || DEF[st.tier]) + '</p>'; }
  else { say.hidden = true; say.innerHTML = ''; }
  const pp = (q, i, s) => {
    const t = [];
    if (mode === 'play' && rec.mine[i] === s) t.push('<span class="me">' + esc(userOf()) + '</span>');
    if (q.pick === s) t.push('<span>' + esc(nm) + '</span>');
    return t.length ? '<span class="pp">' + t.join('') + '</span>' : '';
  };
  $('e-list').innerHTML = qs.map((q, i) => '<div class="row"><b>' + (i + 1) + '</b>' +
    ['A', 'B'].map(s => '<div class="cell ' + s.toLowerCase() + (q.pick === s ? ' on' : '') + '">' + esc(sideTxt(q, s)) + pp(q, i, s) + '</div>').join('') + '</div>').join('');
  $('btn-tell').hidden = !st.play; $('tell-d').hidden = !st.play;
  if (st.play) $('tell-box').value = buildTell();
}
function buildTell() {
  const st = stats(), qs = rec.s.qs;
  return ['[OOC: {{user}}가 {{char}}의 밸런스 게임에 답했음.']
    .concat(qs.map((q, i) => { const m = rec.mine[i]; return m ? (i + 1) + '. ' + q.a + ' vs ' + q.b + ' → {{user}}: ' + sideTxt(q, m) + (q.pick ? (m === q.pick ? ' ({{char}}와 같음)' : ' ({{char}}와 다름)') : '') : null; }).filter(Boolean),
      ['통한 개수 ' + st.same + '/' + st.done + '.', '롤플레이로 돌아가서 {{char}}가 이 결과에 반응할 것.]']).join('\n');
}
function renderStage() {
  const end = rec.pos >= rec.s.qs.length;
  $('g-title').textContent = rec.s.title;
  $('seg-mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === mode)));
  $('v-play').style.display = end ? 'none' : 'contents';
  $('v-end').hidden = !end;
  $('save-hint').textContent = end ? '결과 카드를 이미지로' : '이 문제는 PNG, 전체는 GIF로';
  renderDots();
  if (end) renderEnd(); else renderPlay();
  fresh = false;
}
function renderAll() { rec = recNow(); renderHist(); renderStage(); }
function go(i) { rec.pos = Math.max(0, Math.min(rec.s.qs.length, i)); saveRec(rec); fresh = true; renderStage(); }
function pick(s) {
  if (mode !== 'play' || rec.pos >= rec.s.qs.length || rec.mine[rec.pos]) return;
  rec.mine[rec.pos] = s; saveRec(rec); fresh = true; renderStage();
}
$('t-a').addEventListener('click', () => pick('A'));
$('t-b').addEventListener('click', () => pick('B'));
$('btn-prev').addEventListener('click', () => go(rec.pos - 1));
$('btn-next').addEventListener('click', () => go(rec.pos + 1));
$('btn-back').addEventListener('click', () => go(rec.s.qs.length - 1));
$('btn-again').addEventListener('click', () => { rec.mine = []; go(0); });
$('btn-tell').addEventListener('click', function () { $('tell-box').value = buildTell(); copyFrom($('tell-box'), this); });
$('dots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); });
$('seg-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.v; save(K.mode, mode); fresh = true; renderStage(); });
document.addEventListener('keydown', e => {
  if ($('dlg').open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  const end = rec.pos >= rec.s.qs.length, open = mode === 'view' || !!rec.mine[rec.pos];
  if (end) return;
  if (e.key === 'ArrowLeft' || e.key === '1' || e.key.toLowerCase() === 'a') { if (!open) { e.preventDefault(); pick('A'); } else if (e.key === 'ArrowLeft') go(rec.pos - 1); }
  else if (e.key === 'ArrowRight' || e.key === '2' || e.key.toLowerCase() === 'b') { if (!open) { e.preventDefault(); pick('B'); } else if (e.key === 'ArrowRight' && !$('btn-next').disabled) go(rec.pos + 1); }
  else if (e.key === 'Enter' && !/BUTTON|SUMMARY/.test(document.activeElement.tagName) && !$('btn-next').disabled) { e.preventDefault(); go(rec.pos + 1); }
});

/* ---------- 카드 그리기 ---------- */
const EW = 720, CX = 56, CW = 608, MINH = 900;
const P = { bg: '#f6f4f1', ink: '#1f1b22', mu: '#8f8796', soft: '#efebe6', line: '#e6e1db', a: '#f2556a', b: '#3f7ff0', 
  at: '#fdebee', bt: '#e9f1fe', atx: '#c73a52', btx: '#2b62c9', y: '#ffd43b', yi: '#2b2106', yt: '#fff4cc' };
const FF = '"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const fnt = (w, s) => w + ' ' + s + 'px ' + FF;
const ini = n => Array.from(String(n))[0] || '?';
function rrp(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function box(c, x, y, w, h, r, fill) { rrp(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); }
function dot(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
function txt(c, t, x, y, font, col, al) { c.font = font; c.fillStyle = col; c.textAlign = al || 'left'; c.fillText(t, x, y); c.textAlign = 'left'; }
function fitLine(c, t, w) { t = String(t); if (c.measureText(t).width <= w) return t; const l = Array.from(t); while (l.length && c.measureText(l.join('') + '…').width > w) l.pop(); return l.join('') + '…'; }
function wrapT(c, t, w) {
  const out = []; let line = '';
  const push = () => { out.push(line.trim()); line = ''; };
  String(t).split(/(\s+)/).filter(s => s !== '').forEach(tk => {
    if (/^\s+$/.test(tk)) { if (line) line += ' '; return; }
    if (c.measureText(line + tk).width <= w) { line += tk; return; }
    if (line.trim()) push();
    if (c.measureText(tk).width <= w) { line = tk; return; }
    Array.from(tk).forEach(ch => { if (line && c.measureText(line + ch).width > w) push(); line += ch; });
  });
  if (line.trim()) push();
  return out.length ? out : [''];
}
/* 이름 배지: 줄이 넘치면 아래로 쌓음. draw=false면 높이만 잼 */
function pills(c, cx, y, tags, maxW, draw) {
  c.font = fnt(800, 18);
  const ws = tags.map(t => { t.s = fitLine(c, t.t, maxW - 58); return 50 + c.measureText(t.s).width; });
  const rows = []; let row = [], rw = 0;
  ws.forEach((w, i) => { if (row.length && rw + 8 + w > maxW) { rows.push(row); row = []; rw = 0; } rw += (row.length ? 8 : 0) + w; row.push(i); });
  if (row.length) rows.push(row);
  if (draw) rows.forEach((rr, k) => {
    let x = cx - (rr.reduce((a, i) => a + ws[i], 0) + (rr.length - 1) * 8) / 2;
    const yy = y + k * 46;
    rr.forEach(i => {
      const t = tags[i];
      box(c, x, yy, ws[i], 38, 19, '#fff');
      dot(c, x + 19, yy + 19, 14, t.dbg); txt(c, ini(t.t), x + 19, yy + 20, fnt(800, 14), t.dfg, 'center');
      txt(c, t.s, x + 40, yy + 20, fnt(800, 18), P.ink);
      x += ws[i] + 8;
    });
  });
  return rows.length ? rows.length * 46 - 8 : 0;
}
function frame(c, H, head, right, foot) {
  c.fillStyle = P.bg; c.fillRect(0, 0, EW, H);
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.font = fnt(700, 18); txt(c, fitLine(c, head, CW - 140), CX, 74, fnt(700, 18), P.mu);
  txt(c, right, CX + CW, 74, fnt(800, 18), P.ink, 'right');
  c.fillStyle = P.line; c.fillRect(CX, H - 96, CW, 2);
  c.font = fnt(700, 18); txt(c, fitLine(c, foot, CW - 180), CX, H - 58, fnt(700, 18), P.ink);
  c.font = fnt(700, 17); const bw = c.measureText('밸런스 게임').width;
  txt(c, '밸런스 게임', CX + CW, H - 58, fnt(700, 17), P.mu, 'right');
  dot(c, CX + CW - bw - 30, H - 58, 5.5, P.a); dot(c, CX + CW - bw - 17, H - 58, 5.5, P.b);
}
const bottomRoom = 96 + 34;
function tile(c, x, y, w, h, sd, st) {
  const A = sd === 'A', col = A ? P.a : P.b;
  if (st === 'on') { rrp(c, x - 7, y - 7, w + 14, h + 14, 31); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); }
  box(c, x, y, w, h, 24, st === 'off' ? (A ? P.at : P.bt) : col);
  const tc = st === 'off' ? (A ? P.atx : P.btx) : '#fff';
  dot(c, x + 32, y + 32, 15, st === 'off' ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.22)');
  txt(c, sd, x + 32, y + 33, fnt(800, 15), tc, 'center');
  return tc;
}
function vsBadge(c, x, y, same) {
  dot(c, x, y, 43, P.bg);
  dot(c, x, y, 34, same === true ? P.y : same === false ? P.ink : '#fff');
  if (same == null) { c.beginPath(); c.arc(x, y, 34, 0, Math.PI * 2); c.strokeStyle = P.line; c.lineWidth = 2; c.stroke(); }
  txt(c, same === true ? '통!' : same === false ? '앗' : 'VS', x, y + 1, fnt(900, 20), same === true ? P.yi : same === false ? '#fff' : P.ink, 'center');
}
/* 말풍선: 잘리지 않고 늘어남. 아래 끝 y를 돌려줌 */
function say(c, y, who, col, head, text, fill, noAv) {
  const bx = CX + 66, bw = CW - 66;
  c.font = fnt(600, 24); const ls = wrapT(c, text, bw - 44);
  const h = 22 + (head ? 30 : 0) + ls.length * 35 + 14;
  if (!noAv) { dot(c, CX + 26, y + 26, 26, col); txt(c, ini(who), CX + 26, y + 27, fnt(800, 21), '#fff', 'center'); }
  rrp(c, bx, y, bw, h, 22); c.fillStyle = fill; c.fill(); box(c, bx, y, 22, 22, 6, fill);
  let ty = y + 22;
  if (head) { c.font = fnt(700, 17); txt(c, fitLine(c, head, bw - 44), bx + 22, ty + 8, fnt(700, 17), P.mu); ty += 30; }
  ls.forEach((l, k) => txt(c, l, bx + 22, ty + 15 + k * 35, fnt(600, 24), P.ink));
  return y + h;
}
function drawQ(c, r, i, reveal, H) {
  const s = r.s, q = s.qs[i], nm = nameOf(r), un = userOf(), mine = mode === 'play' ? r.mine[i] : '';
  frame(c, H, s.title, (i + 1) + ' / ' + s.qs.length, nm + ' × ' + un);
  let y = 134;
  c.font = fnt(800, 34);
  wrapT(c, q.q || '둘 중 하나만 고른다면?', CW).forEach(l => { txt(c, l, CX, y + 6, fnt(800, 34), P.ink); y += 46; });
  y += 20;
  const tw = (CW - 14) / 2, maxT = tw - 80;
  c.font = fnt(800, 30);
  const L = { A: wrapT(c, q.a, maxT), B: wrapT(c, q.b, maxT) };
  const tagsOf = sd => (reveal && mine === sd ? [{ t: un, dbg: P.y, dfg: P.yi }] : []).concat(reveal && q.pick === sd ? [{ t: nm, dbg: P.ink, dfg: '#fff' }] : []);
  const reserve = pills(c, 0, 0, [{ t: un }, { t: nm }], tw - 28, false);
  const th = Math.max(320, Math.max(L.A.length, L.B.length) * 40 + 120 + reserve);
  ['A', 'B'].forEach((sd, k) => {
    const x = CX + k * (tw + 14), on = reveal && q.pick === sd, off = reveal && q.pick && !on;
    const tc = tile(c, x, y, tw, th, sd, on ? 'on' : off ? 'off' : 'n');
    const top = y + 64, bot = y + th - reserve - 22, mid = (top + bot) / 2, cx = x + tw / 2 + (k ? 7 : -7);
    L[sd].forEach((l, j) => txt(c, l, cx, mid - (L[sd].length - 1) * 20 + j * 40, fnt(800, 30), tc, 'center'));
    const tg = tagsOf(sd);
    if (tg.length) { const ph = pills(c, 0, 0, tg, tw - 28, false); pills(c, x + tw / 2, y + th - 18 - ph, tg, tw - 28, true); }
  });
  const same = reveal && mine && q.pick ? mine === q.pick : null;
  vsBadge(c, EW / 2, y + th / 2, same);
  y += th + 32;
  if (!reveal) { txt(c, nm + '의 선택은?', EW / 2, y + 30, fnt(700, 24), P.mu, 'center'); return y + 60; }
  const pc = q.pick === 'A' ? P.a : q.pick === 'B' ? P.b : P.ink;
  y = say(c, y, nm, pc, nm + (q.pick ? ' · ' + q.pick + ' 골랐어요' : ''), q.why || (q.pick ? '"' + sideTxt(q, q.pick) + '" 쪽이야.' : '…둘 다 못 고르겠어.'), '#fff');
  const line = mine && q.pick ? (same ? q.same : q.diff) : '';
  if (line) y = say(c, y + 10, nm, pc, '', line, same ? P.yt : P.soft, true);
  if (mine && q.guess) {
    c.font = fnt(600, 19);
    wrapT(c, nm + '의 예상: ' + (un === '나' ? '네가' : jo(un, '이', '가')) + ' ' + q.guess + '를 고를 줄 알았대요 · ' + (q.guess === mine ? '맞혔어요' : '빗나갔어요'), CW - 66)
      .forEach(l => { y += 30; txt(c, l, CX + 66, y, fnt(600, 19), P.mu); });
  }
  return y;
}
function drawEnd(c, r, H) {
  const s = r.s, st = stats(r), nm = nameOf(r), un = userOf(), qs = s.qs;
  frame(c, H, s.title, '결과', nm + ' × ' + un);
  let y = 132;
  if (st.play) {
    c.font = fnt(900, 116); const big = String(st.same), bw = c.measureText(big).width;
    txt(c, big, CX - 4, y + 52, fnt(900, 116), P.ink);
    txt(c, '/ ' + st.done, CX + bw + 10, y + 72, fnt(700, 40), P.mu);
    y += 128;
    c.font = fnt(800, 30);
    wrapT(c, (un === '나' ? jo(nm, '과', '와') + ' ' : jo(un, '과', '와') + ' ' + nm + ', ') + (st.same ? st.same + '개 통했어요' : '하나도 안 통했어요'), CW)
      .forEach(l => { txt(c, l, CX, y + 4, fnt(800, 30), P.ink); y += 42; });
    const n = qs.length, gw = (CW - (n - 1) * 6) / n;
    qs.forEach((q, i) => box(c, CX + i * (gw + 6), y + 4, gw, 8, 4, r.mine[i] && q.pick === r.mine[i] ? P.y : P.line));
    y += 26;
    if (st.gN) { c.font = fnt(600, 19); wrapT(c, jo(nm, '이', '가') + ' ' + (un === '나' ? '내' : un + '의') + ' 선택을 ' + st.gOk + '/' + st.gN + '개 맞혔어요', CW).forEach(l => { y += 28; txt(c, l, CX, y, fnt(600, 19), P.mu); }); y += 6; }
    y = say(c, y + 18, nm, P.ink, '', s.res[st.tier] || DEF[st.tier], P.yt) + 28;
  } else {
    c.font = fnt(800, 34); wrapT(c, nm + '의 선택 ' + qs.length + '개', CW).forEach(l => { txt(c, l, CX, y + 6, fnt(800, 34), P.ink); y += 46; });
    y += 18;
  }
  const cw = (CW - 40 - 10) / 2;
  qs.forEach((q, i) => {
    c.font = fnt(600, 20);
    const LA = wrapT(c, q.a, cw - 28), LB = wrapT(c, q.b, cw - 28);
    const tg = sd => (st.play && r.mine[i] === sd ? [{ t: un, me: 1 }] : []).concat(q.pick === sd ? [{ t: nm }] : []);
    const has = tg('A').length || tg('B').length;
    const rh = Math.max(LA.length, LB.length) * 27 + 28 + (has ? 36 : 0);
    dot(c, CX + 15, y + rh / 2, 15, '#fff'); txt(c, String(i + 1), CX + 15, y + rh / 2 + 1, fnt(700, 15), P.mu, 'center');
    ['A', 'B'].forEach((sd, k) => {
      const x = CX + 40 + k * (cw + 10), on = q.pick === sd, A = sd === 'A';
      box(c, x, y, cw, rh, 16, on ? (A ? P.a : P.b) : (A ? P.at : P.bt));
      (A ? LA : LB).forEach((l, j) => txt(c, l, x + 14, y + 27 + j * 27, fnt(on ? 700 : 600, 20), on ? '#fff' : (A ? P.atx : P.btx)));
      let px = x + 14;
      tg(sd).forEach(t => {
        c.font = fnt(800, 14); const s2 = fitLine(c, t.t, cw - 40), w = c.measureText(s2).width + 20;
        if (px + w > x + cw - 10) return;
        box(c, px, y + rh - 40, w, 26, 13, t.me ? P.y : '#fff');
        txt(c, s2, px + 10, y + rh - 26, fnt(800, 14), t.me ? P.yi : P.ink);
        px += w + 6;
      });
    });
    y += rh + 8;
  });
  return y;
}
function drawIntro(c, r, H) {
  const s = r.s, nm = nameOf(r), un = userOf();
  frame(c, H, '밸런스 게임', s.qs.length + '문제', nm + ' × ' + un);
  const off = H > 2000 ? 0 : Math.max(0, (H - MINH) / 2), tw = (CW - 14) / 2, ty = 140 + off, th = 380;
  ['A', 'B'].forEach((sd, k) => { const x = CX + k * (tw + 14); tile(c, x, ty, tw, th, sd, 'n'); txt(c, sd, x + tw / 2 + (k ? 8 : -8), ty + th / 2 + 6, fnt(900, 140), '#fff', 'center'); });
  vsBadge(c, EW / 2, ty + th / 2, null);
  let y = ty + th + 64;
  c.font = fnt(800, 40);
  wrapT(c, s.title, CW).forEach(l => { txt(c, l, EW / 2, y, fnt(800, 40), P.ink, 'center'); y += 52; });
  c.font = fnt(600, 22);
  wrapT(c, nm + ' × ' + un + ' · 둘 중 하나만 골라', CW).forEach(l => { txt(c, l, EW / 2, y + 4, fnt(600, 22), P.mu, 'center'); y += 32; });
  return y;
}
const scratch = document.createElement('canvas').getContext('2d');
function needH(fn) { scratch.setTransform(1, 0, 0, 1, 0, 0); return Math.max(MINH, Math.ceil(fn(scratch, 4000) + bottomRoom)); }
async function fontsReady(r) {
  try {
    const t = JSON.stringify(r.s) + userOf() + '밸런스게임둘중하나만고른다면의선택은통앗결과문제개했어요나골랐예상맞혔빗나갔대요줄알았와과이가×/…“”0123456789';
    await Promise.race([Promise.all([600, 700, 800, 900].map(w => document.fonts.load(fnt(w, 30), t))), new Promise(res => setTimeout(res, 2500))]);
  } catch (e) {}
}

/* ---------- GIF 인코더 ---------- */
function lzw(ix) {
  const out = [], clear = 256, eoi = 257;
  let size = 9, next = 258, acc = 0, bits = 0, dict = new Map();
  const emit = code => { acc |= code << bits; bits += size; while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; } };
  emit(clear);
  let pre = ix[0];
  for (let i = 1; i < ix.length; i++) {
    const k = ix[i], key = pre * 256 + k, v = dict.get(key);
    if (v !== undefined) { pre = v; continue; }
    emit(pre);
    if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
    else { emit(clear); dict = new Map(); size = 9; next = 258; }
    pre = k;
  }
  emit(pre); emit(eoi);
  if (bits > 0) out.push(acc & 255);
  return out;
}
async function encodeGif(frames, W, H, prog) {
  const cnt = new Uint32Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
  for (const f of frames) {
    const d = f.px;
    for (let p = 0; p < d.length; p += 4) { const k = (d[p] >> 3) << 10 | (d[p + 1] >> 3) << 5 | d[p + 2] >> 3; cnt[k]++; sr[k] += d[p]; sg[k] += d[p + 1]; sb[k] += d[p + 2]; }
    await tick();
  }
  const bins = []; for (let k = 0; k < 32768; k++) if (cnt[k]) bins.push(k);
  bins.sort((a, b) => cnt[b] - cnt[a]);
  const pal = bins.slice(0, 256).map(k => [Math.round(sr[k] / cnt[k]), Math.round(sg[k] / cnt[k]), Math.round(sb[k] / cnt[k])]);
  while (pal.length < 256) pal.push([0, 0, 0]);
  const map = new Int16Array(32768).fill(-1);
  const near = k => {
    if (map[k] >= 0) return map[k];
    const r = (k >> 10 & 31) * 8 + 4, g = (k >> 5 & 31) * 8 + 4, b = (k & 31) * 8 + 4;
    let best = 0, bd = 1e9;
    for (let i = 0; i < 256; i++) { const p = pal[i], dr = p[0] - r, dg = p[1] - g, db = p[2] - b, dd = dr * dr * 2 + dg * dg * 4 + db * db * 3; if (dd < bd) { bd = dd; best = i; } }
    return (map[k] = best);
  };
  const bytes = [];
  const w16 = n => bytes.push(n & 255, n >> 8 & 255);
  const str = s => { for (const ch of s) bytes.push(ch.charCodeAt(0)); };
  str('GIF89a'); w16(W); w16(H); bytes.push(0xF7, 0, 0);
  pal.forEach(p => bytes.push(p[0], p[1], p[2]));
  bytes.push(0x21, 0xFF, 0x0B); str('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0);
  const parts = [new Uint8Array(bytes)];
  for (let fi = 0; fi < frames.length; fi++) {
    const d = frames[fi].px, ix = new Uint8Array(W * H);
    for (let p = 0, j = 0; p < d.length; p += 4, j++) ix[j] = near((d[p] >> 3) << 10 | (d[p + 1] >> 3) << 5 | d[p + 2] >> 3);
    const cd = lzw(ix), dl = Math.round(frames[fi].delay / 10);
    const hd = [0x21, 0xF9, 4, 0, dl & 255, dl >> 8 & 255, 0, 0, 0x2C, 0, 0, 0, 0, W & 255, W >> 8, H & 255, H >> 8, 0, 8];
    const body = [];
    for (let o = 0; o < cd.length; o += 255) { const ch = cd.slice(o, o + 255); body.push(ch.length); for (let z = 0; z < ch.length; z++) body.push(ch[z]); }
    body.push(0);
    parts.push(new Uint8Array(hd), new Uint8Array(body));
    prog(.3 + .7 * (fi + 1) / frames.length);
    await tick();
  }
  parts.push(new Uint8Array([0x3B]));
  return new Blob(parts, { type: 'image/gif' });
}

/* ---------- 저장 ---------- */
let DL = null, busy = false, out = null;
const inClaude = !!(window.claude && window.claude.use);
try { if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { DL = d || null; }, () => {}); } catch (e) {}
const fname = (t, ext) => (String(t).replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 40) || '밸런스 게임') + '.' + ext;
function canvasOf(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
async function makePng() {
  const r = rec, sc = 1.5, end = r.pos >= r.s.qs.length, rv = mode === 'view' || !!r.mine[r.pos];
  await fontsReady(r);
  const draw = (c, H) => end ? drawEnd(c, r, H) : drawQ(c, r, r.pos, rv, H);
  const H = needH(draw), cv = canvasOf(EW * sc, Math.round(H * sc)), c = cv.getContext('2d');
  c.setTransform(sc, 0, 0, sc, 0, 0); draw(c, H);
  const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
  return { blob, name: fname(r.s.title + (end ? ' 결과' : ' ' + (r.pos + 1) + '번'), 'png'), info: cv.width + '×' + cv.height };
}
async function makeGif(prog) {
  const r = rec;
  await fontsReady(r);
  const list = [[(c, H) => drawIntro(c, r, H), 1600]];
  r.s.qs.forEach((q, i) => {
    if (mode === 'play' && !r.mine[i]) return;
    list.push([(c, H) => drawQ(c, r, i, false, H), 1100], [(c, H) => drawQ(c, r, i, true, H), 3000]);
  });
  list.push([(c, H) => drawEnd(c, r, H), 4500]);
  const H = Math.max(...list.map(f => needH(f[0]))), W = 600, sc = W / EW, HH = Math.round(H * sc);
  const cv = canvasOf(W, HH), c = cv.getContext('2d', { willReadFrequently: true }), frames = [];
  for (let k = 0; k < list.length; k++) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, HH); c.setTransform(sc, 0, 0, sc, 0, 0);
    list[k][0](c, H); frames.push({ px: c.getImageData(0, 0, W, HH).data, delay: list[k][1] });
    prog(.3 * (k + 1) / list.length); await tick();
  }
  const blob = await encodeGif(frames, W, HH, prog);
  return { blob, name: fname(r.s.title, 'gif'), info: W + '×' + HH + ' · ' + frames.length + '장면' };
}
function showOut(o, kind) {
  if (out && out.url) URL.revokeObjectURL(out.url);
  out = o; out.url = URL.createObjectURL(o.blob);
  $('dlg-t').textContent = kind + ' 저장';
  $('dlg-img').src = out.url;
  const kb = o.blob.size / 1024, size = kb > 1024 ? (kb / 1024).toFixed(1) + 'MB' : Math.round(kb) + 'KB';
  const can = DL || !inClaude;
  $('dlg-save').hidden = !can;
  $('dlg-note').textContent = o.info + ' · ' + size + (can ? '' : ' · 이 화면에서는 바로 저장할 수 없어요. 이미지를 길게 누르거나 오른쪽 클릭해서 저장해 주세요.');
  const d = $('dlg'); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
}
function closeDlg() { const d = $('dlg'); if (d.close) d.close(); else d.removeAttribute('open'); }
async function run(btn, kind, maker) {
  if (busy) return; busy = true;
  const lab = btn.querySelector('.lbl'), old = lab.textContent;
  btn.disabled = true; lab.textContent = '만드는 중';
  try {
    const o = await maker(p => { lab.textContent = '만드는 중 ' + Math.round(p * 100) + '%'; });
    showOut(o, kind);
  } catch (e) { toast('이미지를 만들지 못했어요. 다시 눌러 주세요.', 3000); }
  btn.disabled = false; lab.textContent = old; busy = false;
}
$('btn-png').addEventListener('click', function () { run(this, 'PNG', makePng); });
$('btn-gif').addEventListener('click', function () {
  if (mode === 'play' && !rec.mine.some(Boolean)) { toast('한 문제 이상 고르거나 "답만 보기"로 바꾸면 GIF를 만들 수 있어요', 3200); return; }
  run(this, 'GIF', makeGif);
});
$('dlg-save').addEventListener('click', function () {
  if (!out) return;
  if (!DL) {
    const a = document.createElement('a'); a.href = out.url; a.download = out.name; a.hidden = true; $('dlg').appendChild(a); a.click(); a.remove();
    toast('저장했어요. 안 받아지면 이미지를 길게 눌러 저장해 주세요.', 3200); closeDlg(); return;
  }
  DL.save({ filename: out.name, data: out.blob }).then(() => { toast('저장했어요'); closeDlg(); }, e => {
    const code = e && e.code;
    if (code === 'declined') toast('저장을 취소했어요');
    else if (code === 'rate_limited') toast('잠시 뒤에 다시 눌러 주세요');
    else { this.hidden = true; $('dlg-note').textContent = '여기서는 바로 저장할 수 없어요. 이미지를 길게 누르거나 오른쪽 클릭해서 저장해 주세요.'; }
  });
});
$('dlg-x').addEventListener('click', closeDlg);
$('dlg-close').addEventListener('click', closeDlg);
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) closeDlg(); });

/* ---------- 변환 ---------- */
const notice = $('notice');
function showNotice(lines, retry, ok) {
  notice.className = 'notice' + (ok ? ' ok' : ''); notice.innerHTML = lines.map(s => '<p>' + esc(s) + '</p>').join('');
  if (retry) {
    notice.insertAdjacentHTML('beforeend', '<p>아래 OOC를 다시 보내 보세요. 형식을 더 엄격하게 요청해요.</p><textarea id="retry-box" rows="3" readonly aria-label="다시 보낼 OOC"></textarea><div class="acts"><button type="button" class="btn sm main" id="btn-retry">다시 보낼 OOC 복사</button></div>');
    $('retry-box').value = buildOOC(opts, true);
    $('btn-retry').addEventListener('click', function () { copyFrom($('retry-box'), this); });
  }
  notice.hidden = false;
}
$('btn-go').addEventListener('click', () => {
  const res = parseSet($('paste').value, opts.who === 'me' ? customList(opts.custom) : []);
  if (!res.s) {
    const M = { empty: ['붙여넣은 내용이 없어요.', '캐릭터가 보낸 답을 복사해서 위 칸에 붙여넣어 주세요.'],
      'markers-empty': ['〔START〕와 〔END〕 사이가 비어 있어요.', '답이 중간에 잘렸거나 질문을 빼먹은 것 같아요.'],
      'no-q': ['"A: … / B: …" 같은 두 선택지를 찾지 못했어요.', '캐릭터가 OOC를 무시하고 롤플레이로 답한 것 같아요.'] };
    showNotice(M[res.problem] || M['no-q'], res.problem !== 'empty'); return;
  }
  const r = { id: 'g' + Date.now().toString(36), at: Date.now(), s: res.s, mine: [], pos: 0 };
  sets.push(r); sets = sets.slice(-30); save(K.sets, sets); cur = r.id; save(K.cur, cur); showSample = false;
  const s = res.s, n = s.qs.length, noPick = s.qs.filter(q => !q.pick).length, noRe = s.qs.filter(q => !q.same || !q.diff).length;
  const msg = ['「' + s.title + '」 게임판에 올렸어요 · 문제 ' + n + '개' + (s.name ? ' · ' + s.name : '')];
  if (noPick) msg.push(noPick + '문제는 캐릭터가 고른 쪽을 찾지 못했어요.');
  if (opts.react && noRe) msg.push(noRe + '문제는 반응 대사가 빠져 있어서 이유만 보여 줘요.');
  if (!s.res.hi || !s.res.mid || !s.res.lo) msg.push('빠진 결과 한마디는 기본 대사로 보여 줘요.');
  if (!s.name) msg.push('캐릭터 이름을 못 찾아서 "캐릭터"로 표시해요.');
  showNotice(msg, false, true);
  renderAll();
  if (matchMedia('(max-width:940px)').matches) $('stage').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
});
$('paste').addEventListener('input', () => save(K.paste, $('paste').value));
$('btn-clear').addEventListener('click', () => { $('paste').value = ''; save(K.paste, ''); notice.hidden = true; $('paste').focus(); });
$('btn-sample').addEventListener('click', () => { showSample = true; renderAll(); });
$('btn-mine').addEventListener('click', () => { showSample = false; renderAll(); });
$('btn-wipe').addEventListener('click', function () {
  if (this.dataset.armed !== '1') { this.dataset.armed = '1'; this.textContent = '정말 지울까요? 한 번 더'; setTimeout(() => { this.dataset.armed = ''; this.textContent = '모두 지우기'; }, 3000); return; }
  this.dataset.armed = ''; this.textContent = '모두 지우기';
  sets = []; cur = null; save(K.sets, sets); save(K.cur, null); notice.hidden = true;
  showSample = true; toast('게임을 모두 지웠어요'); renderAll();
});
['o-n', 'o-theme', 'o-react', 'o-guess'].forEach(id => $(id).addEventListener('change', readOpts));
$('o-custom').addEventListener('input', readOpts);
$('o-me').addEventListener('input', () => { readOpts(); renderStage(); });
$('seg-who').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opts.who = b.dataset.v; readOpts(); });

/* ---------- 복사 · 토스트 ---------- */
let tT;
function toast(m, ms) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('show'), ms || 2000); }
function copyFrom(box, btn) {
  const text = box.value;
  const done = () => { toast('복사됐어요'); if (btn) { const lab = btn.querySelector('.lbl') || btn, old = lab.textContent; lab.textContent = '복사됨'; setTimeout(() => { lab.textContent = old; }, 1600); } };
  const fail = () => {
    const det = box.closest('details'); if (det) det.open = true;
    try { box.focus({ preventScroll: true }); box.select(); box.setSelectionRange(0, text.length); if (document.execCommand && document.execCommand('copy')) { done(); return; } } catch (e) {}
    toast('자동 복사가 막혀 있어요. 선택된 글자를 길게 눌러 직접 복사해 주세요.', 4200);
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fail); else fail();
}
$('btn-copy').addEventListener('click', function () { copyFrom($('ooc-box'), this); });

/* ---------- 시작 ---------- */
$('o-n').value = String(opts.n); $('o-theme').value = opts.theme || ''; $('o-custom').value = opts.custom || '';
$('o-react').checked = opts.react !== false; $('o-guess').checked = !!opts.guess; $('o-me').value = opts.me || '';
renderOOC();
$('paste').value = load(K.paste, '') || '';
renderAll();
}
