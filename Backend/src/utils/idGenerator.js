import Counter from '../models/Counter.js';

export async function generateEntityCode(ownerId, prefix, session = null) {
  const key = `${ownerId}:${prefix}`;
  const options = { new: true, upsert: true };
  if (session) options.session = session;

  const doc = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    options
  );
  const padded = String(doc.seq).padStart(3, '0');
  return `${prefix}-${padded}`;
}
