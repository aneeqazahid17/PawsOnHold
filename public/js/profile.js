// My profile: read, update and delete (the R, U and D of CRUD; create happens at registration).
'use strict';

(async function () {
  const user = await requireLogin();
  if (!user) return;

  const form = document.getElementById('profile-form');
  const p = await api('/api/profile');
  const set = (name, v) => { const i = form.querySelector(`[name="${name}"]`); if (i && v !== undefined && v !== null) i.value = v; };
  const day = (iso) => new Date(iso).toISOString().slice(0, 10);

  document.getElementById('email-shown').textContent = p.email;
  set('fullName', p.fullName); set('phone', p.phone);
  document.querySelectorAll('[data-role-only]').forEach((n) => (n.hidden = n.dataset.roleOnly !== p.role));
  // Hidden fieldsets must not be submitted or validated
  document.querySelectorAll('[data-role-only][hidden] :is(input,select,textarea)').forEach((i) => (i.disabled = true));

  if (p.role === 'owner' && p.pet) {
    const pet = p.pet;
    set('petName', pet.name); set('petType', pet.type); set('petAge', pet.age);
    set('dateFrom', day(pet.dateFrom)); set('dateTo', day(pet.dateTo));
    set('diet', pet.diet); set('medicalNotes', pet.medicalNotes); set('behaviourNotes', pet.behaviourNotes);
  } else if (p.role === 'caregiver') {
    set('availFrom', day(p.availFrom)); set('availTo', day(p.availTo));
    set('homeType', p.homeType); set('experienceYears', p.experienceYears);
    form.querySelectorAll('input[name=preferredPetTypes]').forEach((c) => (c.checked = p.preferredPetTypes.includes(c.value)));
  }

  initForm(form, () => { showAlert(form, 'Profile saved. Your matches have been refreshed.', 'success'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  // Dates are loaded from the database, so they may already be in the past: do not force a minimum on load.
  form.querySelectorAll('input[type=date]').forEach((d) => d.removeAttribute('min'));

  const del = document.getElementById('delete-form');
  const delMsg = document.getElementById('delete-msg');
  del.addEventListener('submit', async (e) => {
    e.preventDefault();
    delMsg.textContent = '';
    try {
      await api('/api/profile', { method: 'DELETE', json: { password: del.password.value } });
      location.href = '/';
    } catch (err) { delMsg.textContent = err.message; }
  });
})();
