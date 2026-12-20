export function validateLoginForm({ email, password }) {
  const errors = {};
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!password || password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export function validateProspectForm({ name, phone, email }) {
  const errors = {};
  if (!name || name.trim().length < 2) errors.name = 'Client name is required.';
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) errors.phone = 'Enter a valid 10-digit phone number.';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  return errors;
}
