// "My matches": mutual matches with contact details, plus a simple chat (polls the server every 4 seconds).
'use strict';

(async function () {
  const user = await requireLogin();
  if (!user) return;

  const list = document.getElementById('match-list');
  const chat = document.getElementById('chat');
  const log = document.getElementById('chat-log');
  const title = document.getElementById('chat-title');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-text');
  const status = document.getElementById('chat-status');
  let current = null;
  let timer = null;
  let shown = 0;        // how many messages were on screen at the last refresh
  let shownFor = null;  // which chat they belonged to

  function renderMessages(messages) {
    const stick = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
    // Only messages that arrived since the last refresh get the pop-in animation (the chat is re-drawn every 4 seconds).
    const firstNew = shownFor === current ? shown : messages.length;
    shown = messages.length; shownFor = current;
    log.replaceChildren(...messages.map((m, i) =>
      el('div', { class: 'bubble' + (m.mine ? ' mine' : '') + (i >= firstNew ? ' pop' : '') },
        el('span', { text: m.text }),
        el('time', { datetime: m.createdAt, text: new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }))));
    if (messages.length === 0) log.append(el('p', { class: 'hint', text: 'No messages yet. Say hello!' }));
    if (stick) log.scrollTop = log.scrollHeight;
  }

  async function loadMessages() {
    if (!current) return;
    try { renderMessages((await api(`/api/matches/${current}/messages`)).messages); status.textContent = ''; }
    catch (e) { status.textContent = e.message; }
  }

  function open(m, item) {
    current = m.id;
    list.querySelectorAll('.match-item').forEach((i) => i.classList.toggle('active', i === item));
    title.textContent = `Chat with ${m.person.name}`;
    chat.hidden = false;
    clearInterval(timer);
    loadMessages().then(() => (log.scrollTop = log.scrollHeight));
    timer = setInterval(loadMessages, 4000);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || !current) return;
    try {
      await api(`/api/matches/${current}/messages`, { method: 'POST', json: { text } });
      input.value = '';
      await loadMessages();
      log.scrollTop = log.scrollHeight;
    } catch (err) { status.textContent = err.message; }
  });

  try {
    const { matches } = await api('/api/matches');
    if (matches.length === 0) {
      list.replaceWith(el('div', { class: 'empty' },
        el('h2', { text: 'No matches yet' }),
        el('p', { text: 'When you and another member select each other, they appear here with their contact details and a chat.' }),
        el('a', { class: 'btn', href: user.role === 'owner' ? '/owner-dashboard.html' : '/caregiver-dashboard.html', text: 'Go to my dashboard' })));
      return;
    }
    matches.forEach((m) => {
      const rows = [['Email', m.person.email], ['Phone', m.person.phone]];
      if (m.pet) rows.push(['Pet', `${m.pet.name} (${cap(m.pet.type)}, ${m.pet.age})`], ['Dates', fmtRange(m.pet.dateFrom, m.pet.dateTo)]);
      const item = el('li', { class: 'match-item' },
        el('button', { type: 'button', class: 'pick', text: m.person.name, 'aria-label': `Open chat with ${m.person.name}` }),
        el('dl', {}, rows.map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]).flat()));
      item.querySelector('button').addEventListener('click', () => open(m, item));
      list.append(item);
    });
    open(matches[0], list.firstElementChild);
  } catch (err) {
    list.replaceWith(el('div', { class: 'alert error', role: 'alert', text: err.message }));
  }
})();
