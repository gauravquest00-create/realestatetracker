import Activity from '../models/Activity.js';
import AuditLog from '../models/AuditLog.js';
import { formatIstDisplay, getIstParts } from '../utils/dateTime.js';

export async function recordActivity(
  {
    owner,
    entityId,
    entityRef = null,
    entityType,
    relatedProspectId = null,
    relatedLeadId = null,
    relatedDealId = null,
    eventType,
    title,
    description = '',
    occurredAt = new Date(),
    actionSource = 'user',
    metadata = {},
  },
  session = null
) {
  const parts = getIstParts(occurredAt);
  const doc = {
    owner,
    entityId,
    entityRef,
    entityType,
    relatedProspectId,
    relatedLeadId,
    relatedDealId,
    eventType,
    title,
    description,
    occurredAt,
    dateKey: parts.dateKey,
    weekday: parts.weekday,
    formattedTimestamp: formatIstDisplay(occurredAt),
    actionSource,
    metadata,
  };

  if (session) {
    const [created] = await Activity.create([doc], { session });
    return created;
  }
  return Activity.create(doc);
}

export async function recordAudit(
  { owner, entityType, entityId, action, source = 'user', before = null, after = null, ipAddress = '', status = 'success' },
  session = null
) {
  const doc = { owner, entityType, entityId, action, source, before, after, ipAddress, status };
  if (session) {
    const [created] = await AuditLog.create([doc], { session });
    return created;
  }
  return AuditLog.create(doc);
}
