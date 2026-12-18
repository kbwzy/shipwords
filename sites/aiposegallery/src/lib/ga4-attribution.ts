import site from '../../site.config';

export interface GaCookies {
  clientId: string | null;
  sessionId: string | null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseClientId(value: string): string | null {
  const parts = value.split('.');
  if (parts.length < 4 || parts[0] !== 'GA1' || !parts[1]) return null;
  const candidate = parts.slice(2).join('.');
  return /^\d+\.\d+$/.test(candidate) ? candidate : null;
}

function parseSessionId(value: string): string | null {
  // GS1: GS1.<level>.<sessionStartSeconds>.<sessionNumber>...
  // GS2: GS2.<level>.s<sessionStartSeconds>$o<sessionNumber>$... (current GA4 format)
  const parts = value.split('.');
  if (parts[0] === 'GS1') {
    const candidate = parts[2];
    return candidate && /^\d{9,}$/.test(candidate) ? candidate : null;
  }
  if (parts[0] === 'GS2') {
    const firstField = parts[2]?.split('$')[0] ?? '';
    const candidate = firstField.startsWith('s') ? firstField.slice(1) : '';
    return /^\d{9,}$/.test(candidate) ? candidate : null;
  }
  return null;
}

/** Extracts GA4 client_id and session_id from a Cookie header without throwing. */
export function parseGaCookies(cookieHeader: string | null): GaCookies {
  if (!cookieHeader) return { clientId: null, sessionId: null };

  const measurementId = site.analytics?.ga4;
  const expectedSessionCookie = measurementId ? `_ga_${measurementId.replace(/^G-/, '')}` : null;

  let clientId: string | null = null;
  let exactSessionId: string | null = null;
  let fallbackSessionId: string | null = null;

  for (const segment of cookieHeader.split(';')) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0) continue;
    const name = segment.slice(0, eqIndex).trim();
    if (!name) continue;
    const rawValue = segment.slice(eqIndex + 1).trim();
    const unquoted =
      rawValue.length >= 2 && rawValue.startsWith('"') && rawValue.endsWith('"')
        ? rawValue.slice(1, -1)
        : rawValue;
    const value = safeDecode(unquoted);

    if (name === '_ga' && !clientId) {
      clientId = parseClientId(value);
    } else if (expectedSessionCookie && name === expectedSessionCookie && !exactSessionId) {
      exactSessionId = parseSessionId(value);
    } else if (name.startsWith('_ga_') && !fallbackSessionId) {
      fallbackSessionId = parseSessionId(value);
    }
  }

  return {
    clientId,
    sessionId: exactSessionId ?? fallbackSessionId,
  };
}
