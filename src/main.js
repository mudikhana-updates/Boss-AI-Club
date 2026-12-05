import './style.css';

const STORAGE_KEY = 'boss-ai-club-state-v1';
const SETTINGS_KEY = 'boss-ai-club-settings-v1';
const MAX_AUTO_TURNS = 3;
const app = document.querySelector('#app');
let state = loadState();
let settings = loadSettings();
let busy = false;
let stopped = false;
let activeController = null;
let autoTurns = 0;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.messages)) return saved;
  } catch {}
  return { messages: [{ id: crypto.randomUUID(), role: 'system', text: 'স্বাগতম! Free Demo মোডে কোনো API খরচ নেই। Real AI মোড চালাতে নিরাপদ Backend URL প্রয়োজন।', time: Date.now() }] };
}
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    if (saved && ['demo', 'real'].includes(saved.mode)) return { mode: saved.mode, backendUrl: saved.backendUrl || '', accessToken: saved.accessToken || '' };
  } catch {}
  return { mode: 'demo', backendUrl: '', accessToken: '' };
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}
function render() {
  app.innerHTML = `
    <header class="topbar">
      <div class="brand-mark">B</div>
      <div class="brand-copy"><strong>Boss AI Club</strong><span>এক ঘরে আপনার AI টিম</span></div>
      <span class="phase ${settings.mode === 'real' ? 'real-phase' : ''}">${settings.mode === 'real' ? 'REAL AI' : 'FREE DEMO'}</span>
    </header>
    <main class="layout">
      <section class="welcome">
        <div class="orb">✦</div>
        <h1>একসাথে ভাবুক আপনার AI-রা</h1>
        <p>আপনি, ChatGPT ও Gemini — একই কথোপকথনে।</p>
        <div class="agents"><span class="agent user-agent">আপনি</span><span class="agent chatgpt">ChatGPT</span><span class="agent gemini">Gemini</span></div>
      </section>
      <section class="chat-panel">
        <div class="chat-heading"><div><strong>Group Chat</strong><small>কথোপকথন এই ডিভাইসে সংরক্ষিত হবে</small></div><button id="clearBtn" class="quiet">Clear</button></div>
        <div class="mode-settings">
          <label for="modeSelect">চ্যাট মোড</label>
          <select id="modeSelect"><option value="demo" ${settings.mode === 'demo' ? 'selected' : ''}>Free Demo · বিনামূল্যে</option><option value="real" ${settings.mode === 'real' ? 'selected' : ''}>Real AI · API ব্যবহার</option></select>
          <label for="backendUrl">নিরাপদ Backend URL</label>
          <input id="backendUrl" type="url" value="${escapeHTML(settings.backendUrl)}" placeholder="https://your-worker.workers.dev">
          <label for="accessToken">অ্যাপ অ্যাক্সেস টোকেন</label>
          <input id="accessToken" type="password" autocomplete="off" value="${escapeHTML(settings.accessToken)}" placeholder="Backend APP_ACCESS_TOKEN">
          <small>এখানে OpenAI/Gemini API Key নয়—শুধু Backend access token দিন। Provider API Key সার্ভারে থাকবে।</small>
          <button id="saveSettings" class="secondary">সেটিংস সংরক্ষণ</button>
        </div>
        <div id="messages" class="messages" aria-live="polite">${state.messages.map(messageHTML).join('')}</div>
        <div class="control-row"><button id="stopBtn" class="stop" ${busy ? '' : 'disabled'}>■ Emergency Stop</button><span class="turn-note">AI auto-turn limit: ${MAX_AUTO_TURNS}</span></div>
        <form id="chatForm" class="composer"><textarea id="prompt" rows="2" placeholder="বস, এখানে আপনার বার্তা লিখুন..." required></textarea><button id="sendBtn" type="submit">পাঠান <span>➤</span></button></form>
        <div class="action-row"><button id="askBoth" class="secondary">দুই AI-কে বলুন</button><span id="status" role="status">${settings.mode === 'real' ? 'Real AI mode' : 'Free Demo mode'}</span></div>
      </section>
      <footer>Free Demo ও Real AI — দুটোই থাকবে · নিরাপদ Backend ছাড়া Real AI চালু হবে না</footer>
    </main>`;
  document.querySelector('#chatForm').addEventListener('submit', onSend);
  document.querySelector('#stopBtn').addEventListener('click', emergencyStop);
  document.querySelector('#clearBtn').addEventListener('click', clearChat);
  document.querySelector('#askBoth').addEventListener('click', () => runAutoDiscussion('বসের আলোচনার বিষয়টি নিয়ে দুজনেই সংক্ষিপ্ত মতামত দিন।'));
  document.querySelector('#saveSettings').addEventListener('click', saveSettingsFromUI);
  scrollToBottom();
}
function messageHTML(message) {
  const names = { user: 'বস', chatgpt: 'ChatGPT', gemini: 'Gemini', system: 'System' };
  return `<article class="message ${escapeHTML(message.role)}"><div class="message-meta">${names[message.role] || 'System'} <time>${new Date(message.time).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}</time></div><div class="bubble">${escapeHTML(message.text).replace(/\n/g, '<br>')}</div></article>`;
}
function addMessage(role, text) {
  state.messages.push({ id: crypto.randomUUID(), role, text, time: Date.now() });
  saveState();
  const list = document.querySelector('#messages');
  if (list) { list.insertAdjacentHTML('beforeend', messageHTML(state.messages[state.messages.length - 1])); scrollToBottom(); }
}
function scrollToBottom() { const list = document.querySelector('#messages'); if (list) list.scrollTop = list.scrollHeight; }
function setStatus(text) { const el = document.querySelector('#status'); if (el) el.textContent = text; }
function saveSettingsFromUI() {
  const mode = document.querySelector('#modeSelect').value;
  const backendUrl = document.querySelector('#backendUrl').value.trim().replace(/\/$/, '');
  if (backendUrl && !/^https:\/\//i.test(backendUrl)) { alert('Backend URL অবশ্যই https:// দিয়ে শুরু হতে হবে।'); return; }
  const accessToken = document.querySelector('#accessToken').value.trim();
  if (mode === 'real' && (!backendUrl || !accessToken)) { alert('Real AI চালাতে HTTPS Backend URL এবং অ্যাপ অ্যাক্সেস টোকেন দিন।'); return; }
  settings = { mode, backendUrl, accessToken };
  saveSettings();
  render();
  setStatus(mode === 'real' ? 'Real AI mode নির্বাচিত' : 'Free Demo mode নির্বাচিত');
  addMessage('system', mode === 'real' ? 'Real AI মোড নির্বাচন করা হয়েছে। নিরাপদ Backend URL না থাকলে API কল হবে না।' : 'Free Demo মোড চালু। কোনো API খরচ হবে না।');
}
function mockReply(provider, prompt) {
  return provider === 'chatgpt'
    ? `বস, আপনার কথাটি বুঝেছি: “${prompt}”। Demo পরামর্শ—লক্ষ্যটি ছোট ধাপে ভাগ করি, তথ্য যাচাই করি, তারপর নিরাপদ সিদ্ধান্ত নিই। (Mock উত্তর)`
    : `বস, বিষয়টি আরেকভাবে দেখলে—“${prompt}”। Demo মতামত: সহজ সমাধান দিয়ে শুরু করে ফলাফল পরীক্ষা করা ভালো। (Mock উত্তর)`;
}
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function realReply(provider, prompt) {
  const response = await fetch(`${settings.backendUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${settings.accessToken}` },
    body: JSON.stringify({ provider, message: prompt, history: state.messages.slice(-20).map(m => ({ role: m.role, text: m.text })) }),
    signal: activeController.signal
  });
  if (!response.ok) throw new Error(`${provider} Backend error (${response.status})`);
  const data = await response.json();
  if (!data || typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('Backend থেকে সঠিক reply পাওয়া যায়নি।');
  return data.reply.trim();
}
async function onSend(event) {
  event.preventDefault();
  const input = document.querySelector('#prompt');
  const text = input.value.trim();
  if (!text || busy) return;
  if (settings.mode === 'real' && (!settings.backendUrl || !settings.accessToken)) { addMessage('system', 'Real AI চালাতে Settings-এ HTTPS Backend URL ও অ্যাপ অ্যাক্সেস টোকেন দুটোই দিন।'); return; }
  input.value = '';
  addMessage('user', text);
  await runAutoDiscussion(text);
}
async function runAutoDiscussion(topic) {
  if (busy) return;
  if (settings.mode === 'real' && (!settings.backendUrl || !settings.accessToken)) { addMessage('system', 'Real AI চালু হয়নি: Backend URL ও access token সেট করা নেই।'); return; }
  busy = true; stopped = false; autoTurns = 0; activeController = new AbortController();
  render(); setStatus(settings.mode === 'real' ? 'Real AI উত্তর আসছে…' : 'Demo উত্তর তৈরি হচ্ছে…');
  const providers = ['chatgpt', 'gemini', 'chatgpt'];
  try {
    for (const provider of providers) {
      if (stopped || autoTurns >= MAX_AUTO_TURNS) break;
      try {
        const reply = settings.mode === 'real' ? await realReply(provider, topic) : (await delay(650), mockReply(provider, topic));
        if (stopped) break;
        addMessage(provider, reply);
      } catch (error) {
        if (stopped || error.name === 'AbortError') break;
        addMessage('system', `${provider === 'chatgpt' ? 'ChatGPT' : 'Gemini'} সংযোগে সমস্যা: ${error.message}`);
      }
      autoTurns += 1;
      setStatus(`${settings.mode === 'real' ? 'Real' : 'Demo'} turn ${autoTurns}/${MAX_AUTO_TURNS}`);
    }
    if (!stopped) addMessage('system', `৩টি ${settings.mode === 'real' ? 'Real AI' : 'Demo'} turn শেষ। পরবর্তী আলোচনা শুরু করতে বসের বার্তা প্রয়োজন।`);
  } finally {
    busy = false; activeController = null; render();
    setStatus(stopped ? 'আলোচনা থামানো হয়েছে' : (settings.mode === 'real' ? 'System ready · Real AI' : 'System ready · Free Demo'));
  }
}
function emergencyStop() {
  stopped = true;
  if (activeController) activeController.abort();
  setStatus('Emergency Stop সক্রিয়');
  addMessage('system', 'বসের নির্দেশে আলোচনা থামানো হয়েছে।');
}
function clearChat() {
  if (busy) return;
  if (!confirm('এই ডিভাইসের কথোপকথন মুছে ফেলবেন?')) return;
  state.messages = []; saveState(); render();
}
render();
