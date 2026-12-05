import './style.css';

const STORAGE_KEY = 'boss-ai-club-state-v1';
const MAX_AUTO_TURNS = 3;

const app = document.querySelector('#app');
let state = loadState();
let busy = false;
let stopped = false;
let autoTurns = 0;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.messages)) return saved;
  } catch {}
  return {
    messages: [{
      id: crypto.randomUUID(),
      role: 'system',
      text: 'স্বাগতম! এটি Boss AI Club-এর Free prototype। এখানে AI উত্তরগুলো আপাতত Demo/Mock — বাস্তব ChatGPT বা Gemini API এখনো যুক্ত হয়নি।',
      time: Date.now()
    }]
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function render() {
  app.innerHTML = `
    <header class="topbar">
      <div class="brand-mark">B</div>
      <div class="brand-copy"><strong>Boss AI Club</strong><span>এক ঘরে আপনার AI টিম</span></div>
      <span class="phase">FREE DEMO</span>
    </header>
    <main class="layout">
      <section class="welcome">
        <div class="orb">✦</div>
        <h1>একসাথে ভাবুক আপনার AI-রা</h1>
        <p>আপনি, ChatGPT ও Gemini — একই কথোপকথনে।</p>
        <div class="agents">
          <span class="agent user-agent">আপনি</span>
          <span class="agent chatgpt">ChatGPT · Demo</span>
          <span class="agent gemini">Gemini · Demo</span>
        </div>
      </section>
      <section class="chat-panel">
        <div class="chat-heading"><div><strong>Group Chat</strong><small>কথোপকথন এই ডিভাইসে সংরক্ষিত হবে</small></div><button id="clearBtn" class="quiet">Clear</button></div>
        <div id="messages" class="messages" aria-live="polite">
          ${state.messages.map(messageHTML).join('')}
        </div>
        <div class="control-row">
          <button id="stopBtn" class="stop" ${busy ? '' : 'disabled'}>■ Emergency Stop</button>
          <span class="turn-note">AI auto-turn limit: ${MAX_AUTO_TURNS}</span>
        </div>
        <form id="chatForm" class="composer">
          <textarea id="prompt" rows="2" placeholder="বস, এখানে আপনার বার্তা লিখুন..." required></textarea>
          <button id="sendBtn" type="submit">পাঠান <span>➤</span></button>
        </form>
        <div class="action-row"><button id="askBoth" class="secondary">দুই AI-কে বলুন</button><span id="status" role="status">System ready · Demo mode</span></div>
      </section>
      <footer>পরবর্তী ধাপ: নিরাপদ API সংযোগ · বাস্তব AI উত্তর · APK পরীক্ষা</footer>
    </main>
  `;

  document.querySelector('#chatForm').addEventListener('submit', onSend);
  document.querySelector('#stopBtn').addEventListener('click', emergencyStop);
  document.querySelector('#clearBtn').addEventListener('click', clearChat);
  document.querySelector('#askBoth').addEventListener('click', () => runAutoDiscussion('বসের আলোচনার বিষয়টি নিয়ে দুজনেই সংক্ষিপ্ত মতামত দিন।'));
  scrollToBottom();
}

function messageHTML(message) {
  const names = { user: 'বস', chatgpt: 'ChatGPT · Demo', gemini: 'Gemini · Demo', system: 'System' };
  return `<article class="message ${escapeHTML(message.role)}"><div class="message-meta">${names[message.role] || 'System'} <time>${new Date(message.time).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}</time></div><div class="bubble">${escapeHTML(message.text).replace(/\n/g, '<br>')}</div></article>`;
}

function addMessage(role, text) {
  state.messages.push({ id: crypto.randomUUID(), role, text, time: Date.now() });
  saveState();
  const list = document.querySelector('#messages');
  if (list) {
    list.insertAdjacentHTML('beforeend', messageHTML(state.messages[state.messages.length - 1]));
    scrollToBottom();
  }
}

function scrollToBottom() {
  const list = document.querySelector('#messages');
  if (list) list.scrollTop = list.scrollHeight;
}

function setStatus(text) {
  const status = document.querySelector('#status');
  if (status) status.textContent = text;
}

function mockReply(provider, prompt) {
  if (provider === 'chatgpt') {
    return `বস, আপনার কথাটি বুঝেছি: “${prompt}”। Demo হিসেবে আমার পরামর্শ—লক্ষ্যটি ছোট ধাপে ভাগ করি, তথ্য যাচাই করি, তারপর নিরাপদ সিদ্ধান্ত নিই। (এটি Mock উত্তর, বাস্তব ChatGPT API নয়।)`;
  }
  return `বস, বিষয়টি আরেকভাবে দেখলে—“${prompt}”। Demo মতামত: সহজ সমাধান দিয়ে শুরু করে ফলাফল পরীক্ষা করা ভালো। (এটি Mock উত্তর, বাস্তব Gemini API নয়।)`;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function onSend(event) {
  event.preventDefault();
  const input = document.querySelector('#prompt');
  const text = input.value.trim();
  if (!text || busy) return;
  input.value = '';
  addMessage('user', text);
  await runAutoDiscussion(text);
}

async function runAutoDiscussion(topic) {
  if (busy) return;
  busy = true;
  stopped = false;
  autoTurns = 0;
  render();
  setStatus('Demo AI উত্তর তৈরি হচ্ছে…');
  const providers = ['chatgpt', 'gemini', 'chatgpt'];
  try {
    for (const provider of providers) {
      if (stopped || autoTurns >= MAX_AUTO_TURNS) break;
      await delay(650);
      if (stopped) break;
      addMessage(provider, mockReply(provider, topic));
      autoTurns += 1;
      setStatus(`Demo turn ${autoTurns}/${MAX_AUTO_TURNS}`);
    }
    if (!stopped) addMessage('system', '৩টি Demo turn শেষ। পরবর্তী আলোচনা শুরু করতে বসের বার্তা প্রয়োজন।');
  } finally {
    busy = false;
    render();
    setStatus(stopped ? 'আলোচনা থামানো হয়েছে' : 'System ready · Demo mode');
  }
}

function emergencyStop() {
  stopped = true;
  setStatus('Emergency Stop সক্রিয়');
  addMessage('system', 'বসের নির্দেশে আলোচনা থামানো হয়েছে।');
}

function clearChat() {
  if (busy) return;
  if (!confirm('এই ডিভাইসের কথোপকথন মুছে ফেলবেন?')) return;
  state.messages = [];
  saveState();
  render();
}

render();
