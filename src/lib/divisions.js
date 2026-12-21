const PLATFORM_DIVISION_TAG_REGEX = /\s*\[DIV:(1|2)\]\s*$/i;

export const DIVISION_OPTIONS = [
  { value: '', labelEn: 'Unassigned', labelEs: 'Sin División' },
  { value: '1', labelEn: '1st Division', labelEs: 'Primera División' },
  { value: '2', labelEn: '2nd Division', labelEs: 'Segunda División' },
];

export function normalizeDivision(raw) {
  const val = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (
    val === '1' ||
    val === '1st' ||
    val === 'first' ||
    val === 'primera' ||
    val === 'div1' ||
    val === 'division 1'
  ) {
    return '1';
  }
  if (
    val === '2' ||
    val === '2nd' ||
    val === 'second' ||
    val === 'segunda' ||
    val === 'div2' ||
    val === 'division 2'
  ) {
    return '2';
  }
  return '';
}

export function stripDivisionTagFromPlatform(rawPlatform) {
  return (
    String(rawPlatform || 'PlayStation')
      .replace(PLATFORM_DIVISION_TAG_REGEX, '')
      .trim() || 'PlayStation'
  );
}

export function parsePlatformWithDivision(rawPlatform, rawDivision) {
  const raw = String(rawPlatform || 'PlayStation');
  const tagMatch = raw.match(PLATFORM_DIVISION_TAG_REGEX);
  const cleanPlatform = stripDivisionTagFromPlatform(raw);
  const explicitDivision = normalizeDivision(rawDivision);
  const taggedDivision = tagMatch ? normalizeDivision(tagMatch[1]) : '';
  return {
    platform: cleanPlatform,
    division: explicitDivision || taggedDivision,
  };
}

export function encodePlatformWithDivision(
  platform,
  division,
  hasNativeDivisionColumn = false
) {
  const cleanPlatform = stripDivisionTagFromPlatform(platform);
  const normDiv = normalizeDivision(division);
  if (!normDiv || hasNativeDivisionColumn) {
    return cleanPlatform;
  }
  return `${cleanPlatform} [DIV:${normDiv}]`;
}

export function getDivisionMeta(division, lang = 'en') {
  const norm = normalizeDivision(division);
  if (norm === '1') {
    return {
      value: '1',
      shortLabel: lang === 'es' ? '1ª Div' : 'Div 1',
      compactLabel: lang === 'es' ? '1ª' : 'D1',
      fullLabel: lang === 'es' ? 'Primera División' : '1st Division',
      accentHex: '#f59e0b',
    };
  }
  if (norm === '2') {
    return {
      value: '2',
      shortLabel: lang === 'es' ? '2ª Div' : 'Div 2',
      compactLabel: lang === 'es' ? '2ª' : 'D2',
      fullLabel: lang === 'es' ? 'Segunda División' : '2nd Division',
      accentHex: '#0ea5e9',
    };
  }
  return null;
}
