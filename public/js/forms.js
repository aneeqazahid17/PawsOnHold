// Handles the owner sign-up, caregiver sign-up, login and profile forms (any <form data-endpoint>).
'use strict';

function clearErrors(form) {
  form.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'));
  form.querySelectorAll('.field-error').forEach((p) => (p.textContent = ''));
  form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
  const box = form.querySelector('.alert');
  if (box) { box.hidden = true; box.textContent = ''; }
}

function showFieldErrors(form, fields) {
  let first = null;
  for (const [name, msg] of Object.entries(fields || {})) {
    const input = form.querySelector(`[name="${name}"]`);
    const slot = form.querySelector(`#err-${name}`);
    if (!input || !slot) continue;
    input.closest('.field, fieldset')?.classList.add('invalid');
    input.setAttribute('aria-invalid', 'true');
    slot.textContent = msg;
    first = first || input;
  }
  if (first) first.focus();
}

function showAlert(form, message, type = 'error') {
  const box = form.querySelector('.alert');
  if (!box) return;
  box.className = `alert ${type}`;
  box.textContent = message;
  box.hidden = false;
  box.setAttribute('role', type === 'error' ? 'alert' : 'status');
}

function initPhotoPreview(form) {
  const input = form.querySelector('input[type=file]');
  if (!input) return;
  const label = input.closest('.upload');
  input.addEventListener('change', () => {
    const file = input.files[0];
    label.querySelector('img')?.remove();
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      input.value = '';
      showAlert(form, 'That photo is larger than 2 MB. Please choose a smaller one.');
      return;
    }
    label.append(el('img', { src: URL.createObjectURL(file), alt: 'Preview of the photo you selected' }));
  });
}

function initForm(form, onSuccess) {
  initPhotoPreview(form);
  form.querySelectorAll('input[type=date]:not([data-allow-past])').forEach((d) => (d.min = todayISO()));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors(form);
    const btn = form.querySelector('button[type=submit]');
    const original = btn.textContent;
    btn.disabled = true; btn.textContent = 'Please wait...';
    try {
      const method = (form.dataset.method || 'POST').toUpperCase();
      const body = form.dataset.json !== undefined
        ? { json: Object.fromEntries(new FormData(form)) }
        : { form: new FormData(form) };
      const data = await api(form.dataset.endpoint, { method, ...body });
      onSuccess(data);
    } catch (err) {
      showFieldErrors(form, err.fields);
      showAlert(form, err.message);
      if (!Object.keys(err.fields || {}).length) form.querySelector('.alert').scrollIntoView({ block: 'center' });
    } finally {
      btn.disabled = false; btn.textContent = original;
    }
  });
}

// Sign-up and login pages redirect to the right dashboard; a logged-in user opening them is sent onwards too.
const f = document.querySelector('form[data-endpoint][data-redirect]');
if (f) {
  initNav().then((user) => {
    if (user) location.replace(user.role === 'owner' ? '/owner-dashboard.html' : '/caregiver-dashboard.html');
  });
  initForm(f, (data) => { location.href = data.redirect; });
}
