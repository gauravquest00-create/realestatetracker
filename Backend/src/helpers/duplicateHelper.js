import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';

export function normalizePhone(rawPhone = '') {
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

export function isValidPhone(rawPhone = '') {
  const digits = normalizePhone(rawPhone);
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidEmail(email = '') {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

export async function findDuplicateClient(ownerId, phone, excludeProspectId = null) {
  const normalizedPhone = normalizePhone(phone);
  if (!normalizedPhone) return { prospect: null, lead: null };

  const prospectQuery = { owner: ownerId, normalizedPhone };
  if (excludeProspectId) prospectQuery._id = { $ne: excludeProspectId };

  const [prospect, lead] = await Promise.all([
    Prospect.findOne(prospectQuery).lean(),
    Lead.findOne({ owner: ownerId, normalizedPhone }).lean(),
  ]);

  return { prospect, lead, normalizedPhone };
}
