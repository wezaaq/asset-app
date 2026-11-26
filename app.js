'use strict';
// 투자관리 앱 시작 페이지 v1.1 (2026-11-26)
//   v1.1 아이콘을 사용자가 준 그림(빨강·파랑 캔들 판)으로(icons/v2 · maskable 은 그림을 안전 영역 80% 안으로 줄이고 바탕을 이어 붙임) · 동작 무변경
//   v1.0 첫 판 — 넘기기 방식
//
// 설치한 앱(standalone)으로 열리면 이 기기에 저장해 둔 웹앱 주소(/exec)로 바로 넘긴다(넘기기 방식).
// Chrome 탭으로 열리면 넘기지 않고 주소 저장 · 앱 설치 화면을 보인다.
//
// 지키는 것
//  - 웹앱 주소는 이 기기 저장소(localStorage)에만 둔다. 이 파일 · 저장소(GitHub)에는 없다.
//  - 주소는 화면 입력으로만 받는다. 주소창(?url= 같은 것)으로 받는 길은 없다.
//  - script.google.com 의 …/exec 꼴만 받는다. 다른 곳으로 넘기는 일은 없다.
//  - 다른 사이트 안(iframe)에서는 아무것도 보이지 않는다.

const STORE_KEY = 'asset-app-exec-v1';
const EXEC_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)(?:\/u\/\d+)?\/s\/[A-Za-z0-9_-]{20,}\/exec$/;

// <pure>
function normalizeExecUrl(raw) {
  let s = String(raw == null ? '' : raw).trim();
  if (!s) return { empty: true };
  s = s.replace(/[?#].*$/, '').replace(/\/+$/, '');
  if (EXEC_RE.test(s)) return { url: s };
  if (/\/dev$/.test(s)) return { err: '…/dev 는 시험용 주소예요. 배포한 …/exec 주소를 넣어 주세요.' };
  return { err: 'script.google.com/macros/s/…/exec 꼴의 웹앱 주소만 받아요.' };
}
function decideStart(o) {
  if (o.framed) return 'blocked';
  if (o.standalone && !o.setup && o.saved) return 'go';
  return 'page';
}
function maskUrl(url) {
  const m = /\/s\/([A-Za-z0-9_-]+)\/exec$/.exec(url);
  if (!m) return url;
  const id = m[1];
  return url.replace(id, id.slice(0, 6) + '…' + id.slice(-4));
}
// </pure>

function readSaved() {
  try { return normalizeExecUrl(localStorage.getItem(STORE_KEY)).url || null; } catch (e) { return null; }
}
function writeSaved(url) {
  try { localStorage.setItem(STORE_KEY, url); return localStorage.getItem(STORE_KEY) === url; } catch (e) { return false; }
}
function clearSaved() {
  try { localStorage.removeItem(STORE_KEY); return true; } catch (e) { return false; }
}
function isStandalone() {
  return ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']
    .some(m => window.matchMedia && window.matchMedia('(display-mode: ' + m + ')').matches);
}

if (typeof module !== 'undefined') {
  module.exports = { normalizeExecUrl, decideStart, maskUrl, EXEC_RE };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  let framed = false;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }
  const setup = new URLSearchParams(location.search).has('setup');
  const standalone = isStandalone();
  let saved = readSaved();
  const action = decideStart({ framed, setup, saved, standalone });

  if (action === 'go') location.replace(saved);

  let installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e;
    const b = document.getElementById('install');
    if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    const b = document.getElementById('install');
    const m = document.getElementById('install-msg');
    if (b) b.hidden = true;
    if (m) { m.hidden = false; m.textContent = '설치했어요. 홈 화면의 투자관리 아이콘으로 여세요.'; }
  });

  document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    if (action === 'blocked') { $('blocked').hidden = false; return; }
    if (action === 'go') { $('going').hidden = false; return; }

    $('page').hidden = false;
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

    const input = $('url');
    const msg = $('msg');
    const saveBtn = $('save');
    const openBtn = $('open');
    const clearBtn = $('clear');

    if (standalone) {
      $('install-card').hidden = true;
      $('mode').textContent = '앱으로 열었어요. 주소를 저장하면 바로 웹앱으로 넘어가요.';
    }
    if (installPrompt) $('install').hidden = false;

    function say(text, cls) { msg.textContent = text; msg.className = 'msg' + (cls ? ' ' + cls : ''); }
    function renderSaved() {
      $('saved').textContent = saved ? '저장된 주소: ' + maskUrl(saved) : '아직 저장한 주소가 없어요.';
      $('saved').className = 'saved' + (saved ? ' on' : '');
      openBtn.hidden = !saved;
      clearBtn.hidden = !saved;
      saveBtn.textContent = saved ? '바꿔 저장' : '저장';
    }

    saveBtn.addEventListener('click', () => {
      const r = normalizeExecUrl(input.value);
      if (r.empty) { say('주소를 붙여 넣어 주세요.', 'bad'); input.focus(); return; }
      if (r.err) { say(r.err, 'bad'); input.focus(); return; }
      if (!writeSaved(r.url)) { say('이 브라우저에서 저장이 막혀 있어요. 시크릿 창이면 일반 창에서 여세요.', 'bad'); return; }
      saved = r.url;
      input.value = '';
      renderSaved();
      if (standalone) { say('저장했어요. 웹앱으로 넘어가요…', 'ok'); location.replace(saved); return; }
      say('저장했어요. 이제 앱으로 설치하고, 홈 화면 아이콘으로 여세요.', 'ok');
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveBtn.click(); } });

    openBtn.addEventListener('click', () => { if (saved) location.assign(saved); });

    let armTimer = null;
    clearBtn.addEventListener('click', () => {
      if (!clearBtn.classList.contains('arm')) {
        clearBtn.classList.add('arm');
        clearBtn.textContent = '한 번 더';
        armTimer = setTimeout(() => { clearBtn.classList.remove('arm'); clearBtn.textContent = '지우기'; }, 3000);
        return;
      }
      clearTimeout(armTimer);
      clearBtn.classList.remove('arm');
      clearBtn.textContent = '지우기';
      clearSaved();
      saved = null;
      renderSaved();
      say('지웠어요. 앱을 열면 주소를 다시 물어요.', '');
    });

    $('install').addEventListener('click', async () => {
      if (!installPrompt) return;
      const p = installPrompt;
      installPrompt = null;
      $('install').hidden = true;
      try { await p.prompt(); } catch (e) {}
    });

    renderSaved();
  });
}
