import Setting from '../models/Setting.js';
import User from '../models/User.js';
import { recordAudit } from '../helpers/historyHelper.js';

export async function getOrCreateSettings(ownerId) {
  let settings = await Setting.findOne({ owner: ownerId });
  if (!settings) {
    settings = await Setting.create({ owner: ownerId });
  }
  return settings;
}

export async function updateSettings(ownerId, payload, ipAddress = '') {
  const existing = await getOrCreateSettings(ownerId);
  const before = existing.toObject();

  const allowed = [
    'dailyProspectTargetMin',
    'dailyProspectTargetMax',
    'weeklyProspectMin',
    'weeklyProspectStretch',
    'workingDays',
    'weeklyReviewDay',
    'monthlyDealTarget',
    'monthlyRevenueTarget',
    'scoringWeights',
    'notifications',
    'automation',
    'appearance',
  ];

  for (const key of allowed) {
    if (payload[key] !== undefined) {
      if (typeof payload[key] === 'object' && !Array.isArray(payload[key]) && existing[key]) {
        existing[key] = { ...existing[key].toObject(), ...payload[key] };
      } else {
        existing[key] = payload[key];
      }
    }
  }

  await existing.save();

  if (payload.profile) {
    const profileUpdate = {};
    if (payload.profile.name) profileUpdate.name = String(payload.profile.name).trim();
    if (payload.profile.phone !== undefined) profileUpdate.phone = String(payload.profile.phone).trim();
    if (payload.profile.roleTitle !== undefined) profileUpdate.roleTitle = String(payload.profile.roleTitle).trim();
    if (payload.profile.company !== undefined) profileUpdate.company = String(payload.profile.company).trim();
    if (Object.keys(profileUpdate).length > 0) {
      await User.findByIdAndUpdate(ownerId, profileUpdate);
    }
  }

  await recordAudit({
    owner: ownerId,
    entityType: 'Setting',
    entityId: String(existing._id),
    action: 'UPDATE_SETTINGS',
    before,
    after: existing.toObject(),
    ipAddress,
  });

  return existing;
}
