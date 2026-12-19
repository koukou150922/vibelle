/* Vibelle ケーススタディ 編集モード
   使い方: https://koukou150922.github.io/vibelle/?edit を開く
   - 文字を押すとその場で直せる
   - 段落や項目は、下のバーの「＋」「削除」「↑」「↓」で追加・削除・並べ替え
   - 「保存して公開」で GitHub の index.html を書き換える（1〜2分でサイトに反映）
   鍵（GitHubのトークン）はこのブラウザの中にだけ保存され、api.github.com 以外には送らない。 */
(() => {
  'use strict';
  if (window.__vibelleEditor) return;
  window.__vibelleEditor = true;

  const OWNER = 'koukou150922', REPO = 'vibelle', FILE = 'index.html', BRANCH = 'main';
  const API = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${FILE}`;
  const TOKEN_KEY = 'vibelle-edit-token', DRAFT_KEY = 'vibelle-edit-draft';
  const NEW_TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

  const main = document.querySelector('main');
  if (!main) return;

  /* ---------- 編集できる文字と、追加・削除できるまとまり ---------- */
  const LEAF = [
    'h1', 'h2', 'h3', 'h4', 'p', 'li', 'td', 'th', 'dt', 'dd', 'figcaption', 'summary',
    '.k', '.badge', '.toc .t', '.toc .d', '.trow > span', '.theme .n', '.theme b',
    '.pri .tag', '.pri b', '.metaline > span', '.sum-h > b', '.toc-h > b',
    '.process .fig', '.ba .lbl'
  ].join(',');
  const UNITS = [
    { sel: '.v > p, .pbody > p, .more-body > p, main .body > p, main .txt > p', name: '段落', level: 'small' },
    { sel: 'ol.notes > li, ol.issues > li, ol.cat7 > li, ol.flow > li', name: '番号項目', level: 'small' },
    { sel: 'ul.plain > li', name: '項目', level: 'small' },
    { sel: 'dl.fixes > div', name: '行', level: 'large' },
    { sel: 'ul.dots > li', name: '箇条書き', level: 'small' },
    { sel: 'ol.next > li', name: '番号項目', level: 'small' },
    { sel: 'ol.cats > li', name: '番号項目', level: 'small' },
    { sel: '.skills > li', name: 'スキル', level: 'small' },
    { sel: '.metaline > span', name: 'メタ情報', level: 'small' },
    { sel: '.blk', name: '行', level: 'large' },
    { sel: 'tbody > tr', name: '表の行', level: 'large' },
    { sel: '.themes > .theme', name: 'カード', level: 'large' },
    { sel: '.case dl > div', name: 'カードの行', level: 'large' }
  ];

  /* ---------- 鍵の保存 ---------- */
  const token = {
    get() { try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } },
    remembered() { try { return !!localStorage.getItem(TOKEN_KEY); } catch (e) { return false; } },
    set(v, remember) {
      try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, v); } catch (e) {}
    },
    clear() { try { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } catch (e) {} }
  };

  /* ---------- 文字コード ---------- */
  const toB64 = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const fromB64 = (b64) => {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  };

  /* ---------- 見た目 ---------- */
  const css = `
  body.ed-on{padding-bottom:150px}
  body.ed-on .galnav{display:none}
  .ed-leaf{outline:1px dashed rgba(70,105,79,.38);outline-offset:3px;border-radius:2px;cursor:text;transition:outline-color .15s,background-color .15s}
  .ed-leaf:hover{outline-color:#46694F}
  .ed-leaf:focus{outline:2px solid #46694F;background-color:rgba(255,255,255,.72)}
  body.ed-preview .ed-leaf{outline:none}
  .ed-unit{box-shadow:0 0 0 2px rgba(138,75,0,.45);border-radius:4px}
  body.ed-preview .ed-unit{box-shadow:none}
  .ed-new{animation:edNew 1.2s ease}
  @keyframes edNew{from{background-color:rgba(226,232,224,1)}to{background-color:transparent}}
  #ed-bar{position:fixed;left:0;right:0;bottom:0;z-index:100;background:#1E2622;color:#F6F5F0;font:14px/1.5 "Noto Sans JP",system-ui,sans-serif;letter-spacing:.02em;box-shadow:0 -8px 24px -12px rgba(0,0,0,.5);padding:10px max(3vw,12px) calc(10px + env(safe-area-inset-bottom))}
  #ed-bar *{box-sizing:border-box}
  #ed-bar [hidden]{display:none !important}
  #ed-bar .more{display:none}
  #ed-bar .row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:1180px;margin:0 auto}
  #ed-bar .row+.row{margin-top:8px}
  #ed-bar .tag{font-weight:700;background:#F6F5F0;color:#1E2622;border-radius:2px;padding:2px 8px;font-size:12px;flex:none}
  #ed-bar .msg{flex:1 1 220px;min-width:0;color:#D9DED8;font-size:13px}
  #ed-bar .msg.ok{color:#B9E0BF}
  #ed-bar .msg.warn{color:#F5C99A}
  #ed-bar .msg a{color:#fff}
  #ed-bar button{font:inherit;font-size:14px;min-height:40px;padding:6px 12px;border-radius:2px;border:1px solid rgba(246,245,240,.35);background:transparent;color:#F6F5F0;cursor:pointer;white-space:nowrap}
  #ed-bar button:hover{background:rgba(246,245,240,.1)}
  #ed-bar button:disabled{opacity:.4;cursor:default}
  #ed-bar button.primary{background:#F6F5F0;color:#1E2622;border-color:#F6F5F0;font-weight:700}
  #ed-bar button.primary:hover{background:#fff}
  #ed-bar .grp{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  #ed-bar .grp b{font-size:12px;color:#D9DED8;font-weight:500;margin-right:2px}
  #ed-bar .grp+.grp:not([hidden]){border-left:1px solid rgba(246,245,240,.25);padding-left:10px;margin-left:4px}
  #ed-bar .ctx{flex:1 1 auto}
  #ed-bar .sp{flex:1}
  #ed-bar :focus-visible{outline:2px solid #B9E0BF;outline-offset:2px}
  #ed-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:170px;z-index:101;background:#F6F5F0;color:#1E2622;border:1px solid #46694F;border-radius:4px;padding:8px 10px 8px 14px;font:14px/1.5 "Noto Sans JP",system-ui,sans-serif;display:none;align-items:center;gap:10px;box-shadow:0 10px 30px -12px rgba(0,0,0,.4)}
  #ed-toast.show{display:flex}
  #ed-toast button{font:inherit;font-weight:700;color:#2F4A3F;background:none;border:1px solid #2F4A3F;border-radius:2px;min-height:36px;padding:4px 10px;cursor:pointer}
  #ed-dlg{border:0;border-radius:6px;padding:0;width:min(560px,94vw);max-height:90vh;color:#24312C;background:#F6F5F0;font:15px/1.8 "Noto Sans JP",system-ui,sans-serif}
  #ed-dlg::backdrop{background:rgba(18,24,21,.6)}
  #ed-dlg .in{padding:24px;display:grid;gap:14px}
  #ed-dlg h2{font-size:19px;margin:0}
  #ed-dlg ol{margin:0;padding-left:1.3em;display:grid;gap:4px;font-size:14px}
  #ed-dlg label{display:grid;gap:6px;font-weight:700;font-size:14px}
  #ed-dlg input[type=password]{font:inherit;font-size:15px;padding:10px 12px;border:1px solid #9A9D96;border-radius:2px;background:#fff;width:100%}
  #ed-dlg .chk{display:flex;gap:8px;align-items:flex-start;font-weight:400}
  #ed-dlg .chk input{margin-top:6px}
  #ed-dlg .note{font-size:13px;color:#5C635F}
  #ed-dlg .btns{display:flex;flex-wrap:wrap;gap:8px}
  #ed-dlg button{font:inherit;font-size:14px;min-height:42px;padding:6px 16px;border-radius:2px;border:1px solid #2F4A3F;background:transparent;color:#2F4A3F;cursor:pointer}
  #ed-dlg button.primary{background:#2F4A3F;color:#fff}
  #ed-dlg .res{font-size:14px;min-height:1.5em}
  #ed-dlg .res.ok{color:#2E5236}
  #ed-dlg .res.ng{color:#8A4B00}
  #ed-dlg a{color:#2F4A3F}
  #ed-dlg{overflow:auto}
  @media(max-width:700px){#ed-bar .msg{flex-basis:100%;order:-1}#ed-bar button{padding:4px 10px;min-height:38px}#ed-bar .sec{display:none}#ed-bar.show-more .sec{display:inline-flex}#ed-bar .more{display:inline-flex}#ed-bar .row:last-child .sp{display:block}#ed-bar .grp+.grp:not([hidden]){border-left:0;padding-left:0;margin-left:0}}
  `;
  const style = document.createElement('style');
  style.id = 'ed-style';
  style.textContent = css;
  document.head.appendChild(style);
  document.body.classList.add('ed-on');

  /* ---------- 下のバー ---------- */
  const bar = document.createElement('div');
  bar.id = 'ed-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', '編集モードの操作');
  bar.innerHTML = `
    <div class="row ctx" data-ctx>
      <div class="grp" data-g="small" hidden><b data-n></b>
        <button type="button" data-a="add" data-l="small" aria-label="下に追加">＋ 追加</button>
        <button type="button" data-a="del" data-l="small">削除</button>
        <button type="button" data-a="up" data-l="small" aria-label="上へ移動">↑</button>
        <button type="button" data-a="down" data-l="small" aria-label="下へ移動">↓</button>
      </div>
      <div class="grp" data-g="large" hidden><b data-n></b>
        <button type="button" data-a="add" data-l="large" aria-label="下に追加">＋ 追加</button>
        <button type="button" data-a="del" data-l="large">削除</button>
        <button type="button" data-a="up" data-l="large" aria-label="上へ移動">↑</button>
        <button type="button" data-a="down" data-l="large" aria-label="下へ移動">↓</button>
      </div>
      <span class="msg" data-hint>文字を押すと直せます。段落を選ぶと、追加・削除のボタンが出ます。Enterで次の段落を追加。</span>
    </div>
    <div class="row">
      <span class="tag">編集モード</span>
      <span class="msg" data-msg role="status" aria-live="polite">読み込み中…</span>
      <span class="sp"></span>
      <button type="button" class="more" data-a="more" aria-expanded="false">その他</button>
      <button type="button" class="sec" data-a="preview" aria-pressed="false">枠を隠す</button>
      <button type="button" class="sec" data-a="settings">鍵の設定</button>
      <button type="button" class="sec" data-a="discard">変更を捨てる</button>
      <button type="button" class="sec" data-a="exit">終了</button>
      <button type="button" class="primary" data-a="save" disabled>保存して公開</button>
    </div>`;
  document.body.appendChild(bar);
  const $ = (s) => bar.querySelector(s);
  const msgEl = $('[data-msg]');
  const setMsg = (html, kind) => { msgEl.innerHTML = html; msgEl.className = 'msg' + (kind ? ' ' + kind : ''); };

  const toast = document.createElement('div');
  toast.id = 'ed-toast';
  toast.innerHTML = '<span data-t></span><button type="button">元に戻す</button>';
  document.body.appendChild(toast);
  let toastTimer = 0, undoFn = null;
  const showToast = (text, fn) => {
    toast.querySelector('[data-t]').textContent = text;
    undoFn = fn;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 8000);
  };
  toast.querySelector('button').addEventListener('click', () => {
    if (undoFn) undoFn();
    undoFn = null;
    toast.classList.remove('show');
  });

  // iPhone などでキーボードが出たとき、バーをキーボードの上に置く
  if (window.visualViewport) {
    const vv = window.visualViewport;
    const place = () => { const off = window.innerHeight - vv.height - vv.offsetTop; bar.style.bottom = Math.max(0, Math.round(off)) + 'px'; };
    vv.addEventListener('resize', place);
    vv.addEventListener('scroll', place);
  }

  /* ---------- 状態 ---------- */
  let srcText = '', srcSha = '', baseline = '', dirty = false, busy = false, current = null;

  /* ---------- 編集できるようにする ---------- */
  const isLeafCandidate = (el) => el.matches(LEAF) && !el.closest('.btn, .num, .toc .n, .go');
  function markLeaves(root) {
    const list = [];
    if (root.nodeType === 1 && root.matches && isLeafCandidate(root)) list.push(root);
    root.querySelectorAll(LEAF).forEach((el) => { if (isLeafCandidate(el)) list.push(el); });
    for (const el of list) {
      if (el.querySelector(LEAF)) continue; // 中に別の編集対象がある入れ物は飛ばす
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'false');
      el.classList.add('ed-leaf');
    }
  }
  function labelTables(root) {
    for (const t of root.querySelectorAll('table.stack')) {
      if (!t.tHead || !t.tBodies[0]) continue;
      const h = [...t.tHead.rows[0].cells].map((c) => c.textContent);
      for (const r of t.tBodies[0].rows) [...r.cells].forEach((c, i) => { c.dataset.l = h[i] || ''; });
    }
  }
  function renumber(scope) {
    const lists = scope ? [scope] : [...main.querySelectorAll('ol.next')];
    for (const ol of lists) {
      if (!ol || !ol.matches || !ol.matches('ol.next')) continue;
      [...ol.children].forEach((li, i) => { if (li.hasAttribute('data-n')) li.setAttribute('data-n', String(i + 1)); });
    }
  }
  function prepare() {
    main.querySelectorAll('details').forEach((d) => { d.open = true; });
    labelTables(main);
    markLeaves(main);
  }

  /* ---------- 保存用にきれいにする ---------- */
  function cleanMainHTML() {
    const c = main.cloneNode(true);
    c.querySelectorAll('[contenteditable]').forEach((e) => e.removeAttribute('contenteditable'));
    c.querySelectorAll('[spellcheck]').forEach((e) => e.removeAttribute('spellcheck'));
    c.querySelectorAll('[data-l]').forEach((e) => e.removeAttribute('data-l'));
    c.querySelectorAll('details[open]').forEach((e) => e.removeAttribute('open'));
    c.querySelectorAll('.scrolled').forEach((e) => e.classList.remove('scrolled'));
    c.querySelectorAll('.ed-leaf, .ed-unit, .ed-new').forEach((e) => {
      e.classList.remove('ed-leaf', 'ed-unit', 'ed-new');
      if (!e.classList.length) e.removeAttribute('class');
    });
    // 入力中にブラウザが足す余計なもの
    c.querySelectorAll('[style=""]').forEach((e) => e.removeAttribute('style'));
    c.querySelectorAll('[class=""]').forEach((e) => e.removeAttribute('class'));
    c.querySelectorAll('font').forEach((f) => f.replaceWith(...f.childNodes));
    // 文節で改行する処理（BudouX）が入れた <wbr> と目印のクラスは保存しない
    c.querySelectorAll('wbr').forEach((w) => w.remove());
    c.querySelectorAll('.bx').forEach((e) => e.classList.remove('bx'));
    c.querySelectorAll('span.nw').forEach((s) => s.replaceWith(...s.childNodes));
    c.querySelectorAll('.jt').forEach((e) => { e.classList.remove('jt'); if (!e.classList.length) e.removeAttribute('class'); });
    c.normalize();
    c.querySelectorAll('span[style]').forEach((s) => s.replaceWith(...s.childNodes));
    c.querySelectorAll('[style]').forEach((e) => {
      if (e.closest('.v, li, p, td, th, dd, dt, h1, h2, h3, figcaption, summary')) e.removeAttribute('style');
    });
    c.querySelectorAll('br').forEach((br) => {
      const p = br.parentNode;
      let n = br.nextSibling;
      while (n && n.nodeType === 3 && !n.textContent.trim()) n = n.nextSibling;
      if (!n && p && p.childNodes.length > 1) br.remove();
      else if (p && p.childNodes.length === 1) br.remove();
    });
    const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) if (t.data.includes(' ')) t.data = t.data.replace(/ /g, ' ');
    return c.innerHTML;
  }

  /* ---------- 下書き ---------- */
  const draft = {
    load() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; } },
    save(html) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ sha: srcSha, html, at: Date.now() })); } catch (e) {} },
    clear() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }
  };

  let checkTimer = 0;
  function scheduleCheck() { clearTimeout(checkTimer); checkTimer = setTimeout(check, 350); }
  function check() {
    const html = cleanMainHTML();
    dirty = html !== baseline;
    $('[data-a="save"]').disabled = !dirty || busy;
    if (dirty) { draft.save(html); if (!busy) setMsg('未保存の変更があります（下書きはこの端末に自動で残ります）'); }
    else if (!busy) { draft.clear(); setMsg('変更はありません'); }
  }

  /* ---------- 選んでいる場所 ---------- */
  const unitOf = (el, level) => {
    let best = null, bestDepth = -1;
    for (const u of UNITS) {
      if (u.level !== level) continue;
      const hit = el.closest(u.sel);
      if (!hit || !main.contains(hit)) continue;
      let d = 0; for (let n = hit; n; n = n.parentElement) d++;
      if (d > bestDepth) { best = { el: hit, u }; bestDepth = d; }
    }
    return best;
  };
  function updateCtx() {
    main.querySelectorAll('.ed-unit').forEach((e) => e.classList.remove('ed-unit'));
    let any = false;
    for (const level of ['small', 'large']) {
      const g = bar.querySelector(`[data-g="${level}"]`);
      const hit = current && main.contains(current) ? unitOf(current, level) : null;
      g.hidden = !hit;
      if (hit) {
        any = true;
        g.querySelector('[data-n]').textContent = hit.u.name;
        const same = (n) => n && n.matches(hit.u.sel);
        g.querySelector('[data-a="up"]').disabled = !same(hit.el.previousElementSibling);
        g.querySelector('[data-a="down"]').disabled = !same(hit.el.nextElementSibling);
        if (level === 'large') hit.el.classList.add('ed-unit');
      }
    }
    $('[data-hint]').hidden = any;
  }

  /* ---------- 追加・削除・移動 ---------- */
  const PLACE = '（ここに入力）';
  function blankOf(unit) {
    const el = unit.el, sel = unit.u.sel;
    if (el.matches('.blk')) {
      const d = document.createElement('div');
      d.className = 'blk';
      d.innerHTML = '<span class="k">ラベル</span><div class="v"><p>' + PLACE + '</p></div>';
      return d;
    }
    if (el.matches('.v > p, .pbody > p, .more-body > p')) {
      const p = document.createElement('p');
      const cls = [...el.classList].filter((c) => !c.startsWith('ed-') && c !== 'voice');
      if (cls.length) p.className = cls.join(' ');
      p.textContent = PLACE;
      return p;
    }
    if (el.matches('ol.next > li')) {
      const c = el.cloneNode(true);
      const p = c.querySelector('p');
      if (p) p.innerHTML = '<b>見出し</b>' + PLACE; else c.textContent = PLACE;
      return c;
    }
    const c = el.cloneNode(true);
    const leaves = c.matches(LEAF) && !c.querySelector(LEAF) ? [c] : [...c.querySelectorAll(LEAF)].filter((x) => !x.querySelector(LEAF));
    leaves.forEach((x) => { x.textContent = PLACE; });
    void sel;
    return c;
  }
  function focusLeaf(el, selectAll) {
    if (!el) return;
    el.focus({ preventScroll: true });
    const r = document.createRange();
    r.selectNodeContents(el);
    if (!selectAll) r.collapse(false);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    current = el;
    updateCtx();
  }
  const firstLeaf = (el) => (el.classList.contains('ed-leaf') ? el : el.querySelector('.ed-leaf'));

  function act(action, level) {
    if (!current) return;
    const unit = unitOf(current, level);
    if (!unit) return;
    const el = unit.el;
    if (action === 'add') {
      const n = blankOf(unit);
      n.classList.add('ed-new');
      const ws = el.previousSibling && el.previousSibling.nodeType === 3 && !el.previousSibling.textContent.trim() ? el.previousSibling.cloneNode() : null;
      el.after(n);
      if (ws) n.before(ws);
      markLeaves(n);
      labelTables(main);
      renumber(n.parentElement);
      focusLeaf(firstLeaf(n), true);
    } else if (action === 'del') {
      const parent = el.parentNode, next = el.nextSibling;
      const ws = el.previousSibling && el.previousSibling.nodeType === 3 && !el.previousSibling.textContent.trim() ? el.previousSibling : null;
      const siblings = [...parent.children].filter((x) => x.matches(unit.u.sel));
      const target = siblings[siblings.indexOf(el) + 1] || siblings[siblings.indexOf(el) - 1];
      el.remove();
      if (ws) ws.remove();
      renumber(parent);
      current = target ? firstLeaf(target) : null;
      if (current) current.focus({ preventScroll: true });
      updateCtx();
      showToast(unit.u.name + 'を削除しました', () => {
        parent.insertBefore(el, next && next.parentNode === parent ? next : null);
        if (ws) el.before(ws);
        renumber(parent);
        focusLeaf(firstLeaf(el));
        scheduleCheck();
      });
    } else if (action === 'up' || action === 'down') {
      const sib = action === 'up' ? el.previousElementSibling : el.nextElementSibling;
      if (!sib || !sib.matches(unit.u.sel)) return;
      if (action === 'up') sib.before(el); else sib.after(el);
      renumber(el.parentElement);
      const keep = current;
      keep.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      updateCtx();
    }
    scheduleCheck();
  }

  /* ---------- 入力のふるまい ---------- */
  main.addEventListener('focusin', (e) => {
    const leaf = e.target.closest && e.target.closest('.ed-leaf');
    if (leaf) { current = leaf; updateCtx(); }
  });
  main.addEventListener('input', scheduleCheck);
  main.addEventListener('keydown', (e) => {
    const leaf = e.target.closest && e.target.closest('.ed-leaf');
    if (!leaf) return;
    if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) { e.preventDefault(); return; }
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      if (e.shiftKey) { document.execCommand('insertLineBreak'); return; }
      const small = unitOf(leaf, 'small');
      if (small && (small.el.matches('p, li'))) act('add', 'small');
    }
  });
  main.addEventListener('paste', (e) => {
    if (!(e.target.closest && e.target.closest('.ed-leaf'))) return;
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s*\r?\n\s*/g, ' ');
    document.execCommand('insertText', false, text);
  });
  main.addEventListener('drop', (e) => e.preventDefault());
  // 編集中はリンク・開閉・拡大表示を止める
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof Element) || !main.contains(t)) return;
    const a = t.closest('a, summary');
    if (a) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---------- バーのボタン ---------- */
  bar.addEventListener('mousedown', (e) => { if (e.target.closest('button[data-l]')) e.preventDefault(); });
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (b.dataset.l) { act(a, b.dataset.l); return; }
    if (a === 'more') { const on = bar.classList.toggle('show-more'); b.setAttribute('aria-expanded', String(on)); b.textContent = on ? '閉じる' : 'その他'; }
    else if (a === 'save') save();
    else if (a === 'settings') openSettings();
    else if (a === 'preview') {
      const on = document.body.classList.toggle('ed-preview');
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '枠を出す' : '枠を隠す';
    } else if (a === 'discard') {
      if (!dirty || confirm('保存していない変更を捨てて、公開中の内容に戻しますか？')) { draft.clear(); load(true); }
    } else if (a === 'exit') {
      if (!dirty || confirm('保存していない変更があります。下書きはこの端末に残ります。終了しますか？')) {
        location.href = location.pathname + location.hash;
      }
    }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- 鍵の設定 ---------- */
  const dlg = document.createElement('dialog');
  dlg.id = 'ed-dlg';
  dlg.setAttribute('aria-labelledby', 'ed-dlg-h');
  dlg.innerHTML = `
    <form method="dialog" class="in">
      <h2 id="ed-dlg-h">鍵（GitHubのトークン）の設定</h2>
      <p class="note" data-why></p>
      <ol>
        <li><a href="${NEW_TOKEN_URL}" target="_blank" rel="noopener">GitHubのトークン作成ページ</a>を開く</li>
        <li>名前は「vibelle編集」、期限は90日などにする</li>
        <li>「Repository access」で <b>Only select repositories</b> → <b>vibelle</b> だけを選ぶ</li>
        <li>「Permissions」で <b>Contents</b> を追加し、<b>Read and write</b> にする</li>
        <li>「Generate token」を押し、表示された文字列をコピーして下に貼る</li>
      </ol>
      <label>鍵<input type="password" name="t" autocomplete="off" spellcheck="false" placeholder="github_pat_ から始まる文字列"></label>
      <label class="chk"><input type="checkbox" name="r"><span>この端末に覚えておく（外すと、ブラウザを閉じたら消えます。人と共有する端末では外してね）</span></label>
      <p class="note">鍵はこのブラウザの中にだけ保存し、GitHub以外には送りません。</p>
      <p class="res" data-res role="status" aria-live="polite"></p>
      <div class="btns">
        <button type="button" class="primary" data-d="ok">設定する</button>
        <button type="button" data-d="test">確かめる</button>
        <button type="button" data-d="clear">鍵を消す</button>
        <button type="button" data-d="close">閉じる</button>
      </div>
    </form>`;
  document.body.appendChild(dlg);
  const dIn = dlg.querySelector('input[name=t]'), dRem = dlg.querySelector('input[name=r]'), dRes = dlg.querySelector('[data-res]');
  const setRes = (t, ok) => { dRes.textContent = t; dRes.className = 'res ' + (ok === true ? 'ok' : ok === false ? 'ng' : ''); };
  function openSettings(why) {
    dlg.querySelector('[data-why]').textContent = why || '保存して公開するときに使う鍵を設定します。最初に一度だけ必要です。';
    dIn.value = '';
    dIn.placeholder = token.get() ? '設定済み（変えるときだけ貼り直す）' : 'github_pat_ から始まる文字列';
    dRem.checked = token.remembered();
    setRes('');
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(() => dIn.focus(), 50);
  }
  async function testToken(t) {
    const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}`, { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    return r.status;
  }
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-d]');
    if (!b) return;
    const d = b.dataset.d;
    if (d === 'close') dlg.close();
    else if (d === 'clear') { token.clear(); dIn.value = ''; dIn.placeholder = 'github_pat_ から始まる文字列'; setRes('この端末から鍵を消しました。', true); }
    else if (d === 'test' || d === 'ok') {
      const t = dIn.value.trim() || token.get();
      if (!t) { setRes('鍵を貼ってください。', false); return; }
      setRes('確かめています…');
      try {
        const s = await testToken(t);
        if (s === 200) {
          if (d === 'ok') { token.set(t, dRem.checked); setTimeout(() => dlg.close(), 700); }
          setRes('vibelleにつながりました。' + (d === 'ok' ? '設定しました。' : ''), true);
          if (d === 'ok' && !busy) setMsg(dirty ? '鍵を設定しました。「保存して公開」を押せます。' : '鍵を設定しました。文字を押すと直せます。', 'ok');
        }
        else if (s === 401) setRes('鍵が正しくないか、期限が切れています。作り直して貼ってください。', false);
        else if (s === 404 || s === 403) setRes('この鍵ではvibelleが見えません。「Only select repositories」でvibelleを選んだか確認してください。', false);
        else setRes('確かめられませんでした（' + s + '）。少し待ってもう一度。', false);
      } catch (err) {
        if (d === 'ok') { token.set(t, dRem.checked); setRes('通信できず確かめられませんでしたが、鍵は設定しました。', false); }
        else setRes('通信できませんでした。ネットの接続を確認してください。', false);
      }
    }
  });
  dIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); dlg.querySelector('[data-d="ok"]').click(); } });

  /* ---------- 読み込み ---------- */
  async function fetchSource() {
    const t = token.get();
    const headers = { Accept: 'application/vnd.github+json' };
    if (t) headers.Authorization = 'Bearer ' + t;
    const r = await fetch(`${API}?ref=${BRANCH}&_=${Date.now()}`, { headers, cache: 'no-store' });
    if (!r.ok) throw new Error('load ' + r.status);
    const j = await r.json();
    return { text: fromB64(j.content), sha: j.sha };
  }
  async function load(fresh) {
    busy = true;
    setMsg('公開中の最新の内容を読み込んでいます…');
    $('[data-a="save"]').disabled = true;
    try {
      const s = await fetchSource();
      srcText = s.text; srcSha = s.sha;
    } catch (err) {
      busy = false;
      const rate = String(err.message).includes('403') || String(err.message).includes('429');
      setMsg(rate ? '読み込みが混み合っています。「鍵の設定」で鍵を入れると読み込めます。' : '最新の内容を読み込めませんでした。通信を確認して、ページを再読み込みしてください。', 'warn');
      if (rate && !token.get()) openSettings('読み込みの回数制限にかかりました。鍵を設定すると読み込めます。');
      return;
    }
    const doc = new DOMParser().parseFromString(srcText, 'text/html');
    const srcMain = doc.querySelector('main');
    if (!srcMain) { busy = false; setMsg('ページの形が想定と違うため、編集を始められません。', 'warn'); return; }
    main.innerHTML = srcMain.innerHTML;
    prepare();
    baseline = cleanMainHTML();
    busy = false;
    current = null;
    updateCtx();
    const d = draft.load();
    if (!fresh && d && d.html && d.html !== baseline) {
      if (d.sha === srcSha) {
        const when = new Date(d.at).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        setMsg(`前回の保存していない下書きがあります（${when}）。 <button type="button" data-x="restore">下書きを開く</button> <button type="button" data-x="drop">捨てる</button>`, 'warn');
        return;
      }
      setMsg('前回の下書きは、そのあとサイトが更新されたため開けません。最新の内容から編集してください。', 'warn');
      draft.clear();
      return;
    }
    if (!fresh) draft.clear();
    dirty = false;
    setMsg(token.get() ? '準備できました。文字を押すと直せます。' : '準備できました。保存する前に「鍵の設定」を一度だけ行ってください。');
  }
  msgEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-x]');
    if (!b) return;
    const d = draft.load();
    if (b.dataset.x === 'restore' && d) {
      main.innerHTML = d.html;
      prepare();
      check();
    } else {
      draft.clear();
      setMsg('下書きを捨てました。');
    }
  });

  /* ---------- 保存 ---------- */
  async function save() {
    if (busy) return;
    const t = token.get();
    if (!t) { openSettings('保存して公開するには、鍵の設定が必要です。最初に一度だけ設定してください。'); return; }
    const empties = [...main.querySelectorAll('.ed-leaf')].filter((e) => !e.textContent.trim());
    if (empties.length) { focusLeaf(empties[0]); setMsg(`空の項目が${empties.length}つあります。文字を入れるか、削除してから保存してください。`, 'warn'); return; }
    const leftovers = [...main.querySelectorAll('.ed-leaf')].filter((e) => e.textContent.includes(PLACE));
    if (leftovers.length && !confirm(`「${PLACE}」のままの項目が${leftovers.length}つあります。このまま公開しますか？`)) { focusLeaf(leftovers[0], true); return; }
    const mainHTML = cleanMainHTML();
    const doc = new DOMParser().parseFromString(srcText, 'text/html');
    doc.querySelector('main').innerHTML = mainHTML;
    const out = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
    busy = true;
    $('[data-a="save"]').disabled = true;
    setMsg('保存しています…');
    try {
      const r = await fetch(API, {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'サイトの編集モードから文章を更新', content: toB64(out), sha: srcSha, branch: BRANCH })
      });
      if (r.ok) {
        const j = await r.json();
        srcSha = j.content.sha; srcText = out; baseline = mainHTML; dirty = false;
        draft.clear();
        const link = j.commit && j.commit.html_url ? ` <a href="${j.commit.html_url}" target="_blank" rel="noopener">記録を見る</a>` : '';
        setMsg('保存しました。1〜2分で公開ページに反映されます。' + link, 'ok');
      } else if (r.status === 401) {
        setMsg('鍵が正しくないか、期限が切れています。「鍵の設定」で貼り直してください。変更は下書きに残っています。', 'warn');
      } else if (r.status === 403 || r.status === 404) {
        setMsg('この鍵には書き込む権限がありません。Contents を「Read and write」、対象を vibelle にした鍵を作り直してください。', 'warn');
      } else if (r.status === 409 || r.status === 422) {
        setMsg('ほかの場所でサイトが更新されたため保存できませんでした。変更は下書きに残っています。ページを再読み込みして、もう一度直してください。', 'warn');
      } else {
        setMsg('保存できませんでした（' + r.status + '）。少し待ってもう一度押してください。変更は下書きに残っています。', 'warn');
      }
    } catch (err) {
      setMsg('通信できず保存できませんでした。変更は下書きに残っています。', 'warn');
    } finally {
      busy = false;
      $('[data-a="save"]').disabled = !dirty;
    }
  }

  load(false);
})();
