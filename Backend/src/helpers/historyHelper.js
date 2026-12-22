import Activity from '../models/Activity.js';
import AuditLog from '../models/AuditLog.js';
import { formatIstDisplay, getIstParts } from '../utils/dateTime.js';

const DEDUPE_WINDOW_MS = 60 * 1000; // 60 seconds protection against double-clicks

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
    allowDuplicate = false,
  },
  session = null
) {
  const safeOccurredAt = occurredAt instanceof Date ? occurredAt : new Date(occurredAt);
  const cleanTitle = String(title || '').trim();
  const cleanDesc = String(description || '').trim();

  if (!allowDuplicate && owner && entityId && eventType) {
    const windowStart = new Date(safeOccurredAt.getTime() - DEDUPE_WINDOW_MS);
    const windowEnd = new Date(safeOccurredAt.getTime() + DEDUPE_WINDOW_MS);
    const existingQuery = Activity.findOne({
      owner,
      entityId,
      eventType,
      title: cleanTitle,
      description: cleanDesc,
      occurredAt: { $gte: windowStart, $lte: windowEnd },
    });
    const duplicate = session ? await existingQuery.session(session) : await existingQuery;
    if (duplicate) {
      return duplicate;
    }
  }

  const parts = getIstParts(safeOccurredAt);
  const doc = {
    owner,
    entityId,
    entityRef,
    entityType,
    relatedProspectId,
    relatedLeadId,
    relatedDealId,
    eventType,
    title: cleanTitle,
    description: cleanDesc,
    occurredAt: safeOccurredAt,
    dateKey: parts.dateKey,
    weekday: parts.weekday,
    formattedTimestamp: formatIstDisplay(safeOccurredAt),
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
