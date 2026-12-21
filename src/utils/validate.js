// Small hand-written validation helpers (server-side validation).
// Every helper first checks typeof === 'string'. That single check also blocks
// NoSQL-injection payloads such as { "email": { "$ne": null } } because objects are rejected.
const config = require('../config');
const { PET_TYPES, HOME_TYPES } = require('../models/User');

class ValidationError extends Error {
  constructor(errors) {
    super('Validation failed');
    this.status = 400;
    this.errors = errors; // { fieldName: "message" }
  }
}

const isStr = (v) => typeof v === 'string';

function text(errors, body, field, label, { min = 1, max = 100, required = true } = {}) {
  const v = body[field];
  if (v === undefined || v === '' || v === null) {
    if (required) errors[field] = `${label} is required.`;
    return '';
  }
  if (!isStr(v)) { errors[field] = `${label} is invalid.`; return ''; }
  const t = v.trim();
  if (t.length < min) errors[field] = `${label} must be at least ${min} characters.`;
  else if (t.length > max) errors[field] = `${label} must be at most ${max} characters.`;
  return t;
}

function email(errors, body, field = 'email') {
  const v = text(errors, body, field, 'University email', { max: 120 });
  if (errors[field]) return '';
  const e = v.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { errors[field] = 'Enter a valid email address.'; return ''; }
  const domain = e.split('@')[1];
  const ok = config.allowedEmailDomains.some((d) => domain === d || domain.endsWith('.' + d));
  if (!ok) errors[field] = 'Please use your university email address.';
  return e;
}

function phone(errors, body, field = 'phone') {
  const v = text(errors, body, field, 'Contact number', { max: 20 });
  if (!errors[field] && !/^\+?[0-9][0-9\s-]{6,17}$/.test(v)) errors[field] = 'Enter a valid phone number (digits, spaces, dashes).';
  return v;
}

function password(errors, body) {
  const p = body.password;
  if (!isStr(p) || p.length === 0) { errors.password = 'Password is required.'; return ''; }
  if (p.length < 8 || p.length > 72 || !/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) {
    errors.password = 'Password must be 8-72 characters and contain a letter and a number.';
  }
  if (body.confirmPassword !== p) errors.confirmPassword = 'Passwords do not match.';
  return p;
}

function number(errors, body, field, label, { min, max }) {
  const raw = body[field];
  if (raw === undefined || raw === '' || raw === null) { errors[field] = `${label} is required.`; return NaN; }
  if (!isStr(raw) && typeof raw !== 'number') { errors[field] = `${label} is invalid.`; return NaN; }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) errors[field] = `${label} must be a number between ${min} and ${max}.`;
  return n;
}

function oneOf(errors, body, field, label, allowed) {
  const v = body[field];
  if (!isStr(v) || !allowed.includes(v.toLowerCase())) { errors[field] = `Choose a valid ${label}.`; return ''; }
  return v.toLowerCase();
}

function date(errors, body, field, label) {
  const v = body[field];
  if (!isStr(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) { errors[field] = `${label} is required.`; return null; }
  const d = new Date(v + 'T00:00:00.000Z');
  if (Number.isNaN(d.getTime())) { errors[field] = `${label} is not a valid date.`; return null; }
  return d;
}

function dateRange(errors, body, fromField, toField, label) {
  const from = date(errors, body, fromField, `${label} start date`);
  const to = date(errors, body, toField, `${label} end date`);
  if (from && to) {
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    if (to < from) errors[toField] = 'End date cannot be before the start date.';
    else if (to < today) errors[toField] = 'Dates must not be in the past.';
  }
  return { from, to };
}

function petTypes(errors, body, field = 'preferredPetTypes') {
  let v = body[field];
  if (v === undefined) v = [];
  if (isStr(v)) v = [v]; // a single checked box arrives as a string
  if (!Array.isArray(v) || !v.every((x) => isStr(x) && PET_TYPES.includes(x.toLowerCase()))) {
    errors[field] = 'Choose valid pet types.'; return [];
  }
  const list = [...new Set(v.map((x) => x.toLowerCase()))];
  if (list.length === 0) errors[field] = 'Pick at least one pet type you are happy to look after.';
  return list;
}

function throwIfErrors(errors) {
  if (Object.keys(errors).length) throw new ValidationError(errors);
}

module.exports = { ValidationError, text, email, phone, password, number, oneOf, date, dateRange, petTypes, throwIfErrors, PET_TYPES, HOME_TYPES };
