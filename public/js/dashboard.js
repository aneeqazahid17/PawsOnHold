// Owner and caregiver dashboards: show the automatic matches from the database and let the user select several.
'use strict';

(async function () {
  const role = document.body.dataset.role;
  if (!(await requireLogin(role))) return;

  const grid = document.getElementById('cards');
  const bar = document.getElementById('summary');
  const status = document.getElementById('status');
  const confirmBtn = document.getElementById('confirm');
  const selected = new Set();

  function summary(c) {
    if (role === 'owner') return [`Dates: ${fmtRange(c.dateFrom, c.dateTo)}`, `Pet: ${cap(c.petType)}`, 'Area: Campus'];
    return [`Available: ${fmtRange(c.dateFrom, c.dateTo)}`, `Preferences: ${c.preferredPetTypes.map(cap).join(', ')}`];
  }

  function card(c) {
    const isOwner = role === 'owner';
    const title = isOwner ? c.name : c.petName;
    const rows = isOwner
      ? [['Home', cap(c.homeType)], ['Available', fmtRange(c.availFrom, c.availTo)], ['Experience', `${c.experienceYears} ${c.experienceYears === 1 ? 'year' : 'years'}`]]
      : [['Type and age', `${cap(c.petType)}, ${c.petAge} ${c.petAge === 1 ? 'year' : 'yrs'}`], ['Dates', fmtRange(c.dateFrom, c.dateTo)], ['Care notes', c.careNotes || 'None given']];

    const btn = el('button', { type: 'button', class: 'btn select-btn', 'aria-pressed': 'false' });
    const li = el('li', { class: 'pcard' },
      el('img', { class: 'photo', src: photoSrc(c.photo), alt: isOwner ? `Photo of ${title}` : `Photo of ${title}, a ${c.petType}`, loading: 'lazy' }),
      el('h3', { text: title }),
      c.theySelectedYou ? el('span', { class: 'badge', text: isOwner ? 'Wants to look after your pet' : 'Selected you' }) : null,
      el('dl', {}, rows.map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]).flat()),
      btn
    );
    const paint = () => {
      const on = selected.has(c.id);
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Selected ✓' : 'Select';
      btn.setAttribute('aria-label', `${on ? 'Unselect' : 'Select'} ${title}`);
      li.classList.toggle('is-selected', on);
    };
    btn.addEventListener('click', () => { selected.has(c.id) ? selected.delete(c.id) : selected.add(c.id); paint(); status.textContent = ''; });
    if (c.selected) selected.add(c.id);
    paint();
    return li;
  }

  try {
    const data = await api('/api/dashboard');
    summary(data.criteria).forEach((t) => bar.append(el('span', { text: t })));
    if (data.cards.length === 0) {
      grid.replaceWith(el('div', { class: 'empty' },
        el('h2', { text: 'No matches yet' }),
        el('p', { text: role === 'owner'
          ? 'No caregiver is free for all your dates and happy to look after your type of pet. Try changing your dates in your profile, or check back soon.'
          : 'No pet needs care within your dates for the pet types you chose. Try widening your dates in your profile, or check back soon.' })));
      confirmBtn.hidden = true;
      return;
    }
    data.cards.forEach((c) => grid.append(card(c)));
  } catch (err) {
    grid.replaceWith(el('div', { class: 'alert error', role: 'alert', text: err.message }));
    confirmBtn.hidden = true;
    return;
  }

  confirmBtn.addEventListener('click', async () => {
    confirmBtn.disabled = true;
    status.textContent = 'Saving...';
    try {
      const r = await api('/api/matches/select', { method: 'POST', json: { targetIds: [...selected] } });
      status.textContent = r.matches > 0
        ? `Saved! You have ${r.matches} new ${r.matches === 1 ? 'match' : 'matches'}. Open "my matches" to see contact details and chat.`
        : `Saved ${r.saved} ${r.saved === 1 ? 'selection' : 'selections'}. When they select you back, it becomes a match.`;
    } catch (err) { status.textContent = err.message; }
    finally { confirmBtn.disabled = false; }
  });
})();
