const PROSPECT_FIELD_ALIASES = {
  name: ['name', 'client name', 'full name', 'customer', 'customer name', 'prospect name', 'buyer', 'buyer name'],
  phone: ['phone', 'phone number', 'mobile', 'mobile number', 'contact', 'contact number', 'whatsapp', 'tel'],
  email: ['email', 'email address', 'mail', 'e-mail'],
  source: ['source', 'lead source', 'channel', 'origin', 'campaign'],
  location: ['location', 'city', 'area', 'sector', 'address'],
  preferredLocation: ['preferred location', 'preferred area', 'micro market', 'target location'],
  propertyType: ['requirement', 'property requirement', 'property type', 'type', 'unit type', 'configuration'],
  budget: ['budget', 'budget range', 'price range', 'approx budget'],
  sizeRequirement: ['size', 'size requirement', 'area size', 'sq yd', 'sqft'],
  buyingPurpose: ['purpose', 'buying purpose', 'intent'],
  purchaseTimeline: ['timeline', 'purchase timeline', 'timeframe'],
  temperature: ['temperature', 'priority', 'lead type', 'status tag', 'rating'],
  notes: ['notes', 'remarks', 'comments', 'description'],
};

const normalizeHeader = (h = '') =>
  String(h)
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .trim();

export function suggestFieldMapping(headers = [], sampleRows = []) {
  const mapping = {};

  for (const header of headers) {
    const norm = normalizeHeader(header);
    let matchedField = '';

    for (const [targetField, aliases] of Object.entries(PROSPECT_FIELD_ALIASES)) {
      if (aliases.includes(norm) || aliases.some((a) => norm.includes(a))) {
        matchedField = targetField;
        break;
      }
    }

    // Fallback: inspect sample values for phone or email patterns
    if (!matchedField && sampleRows.length > 0) {
      const sampleVal = String(sampleRows[0][header] || '').trim();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sampleVal)) matchedField = 'email';
      else if (/^\+?[0-9\s-]{10,15}$/.test(sampleVal)) matchedField = 'phone';
    }

    mapping[header] = matchedField || 'ignore';
  }

  return mapping;
}

export const TARGET_PROSPECT_FIELDS = [
  { key: 'ignore', label: 'Ignore Column' },
  { key: 'name', label: 'Name (Required)' },
  { key: 'phone', label: 'Phone (Required)' },
  { key: 'email', label: 'Email' },
  { key: 'propertyType', label: 'Requirement / Property Type' },
  { key: 'budget', label: 'Budget Range' },
  { key: 'source', label: 'Source' },
  { key: 'location', label: 'Location' },
  { key: 'preferredLocation', label: 'Preferred Location' },
  { key: 'sizeRequirement', label: 'Size Requirement' },
  { key: 'buyingPurpose', label: 'Buying Purpose' },
  { key: 'purchaseTimeline', label: 'Purchase Timeline' },
  { key: 'temperature', label: 'Priority (Hot/Warm/Cold)' },
  { key: 'notes', label: 'Notes' },
];
