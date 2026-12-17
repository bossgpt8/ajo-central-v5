// All money is integer kobo held in strings. Never use floating point for money.
const HUNDRED = BigInt(100);
const ZERO = BigInt(0);

export function big(value: string | undefined | null): bigint {
  try {
    return BigInt(value && value.trim() !== '' ? value : '0');
  } catch {
    return ZERO;
  }
}

/** Converts a naira amount typed by a person ("2,500" or "2500.50") into kobo. Returns null when invalid. */
export function nairaToKobo(input: string): string | null {
  const clean = input.replace(/[,\s\u20a6]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ''] = clean.split('.');
  const kobo = BigInt(whole) * HUNDRED + BigInt((frac + '00').slice(0, 2));
  return kobo.toString();
}

export function koboToNairaInput(kobo: string | undefined): string {
  const b = big(kobo);
  const whole = b / HUNDRED;
  const rest = b % HUNDRED;
  return rest === ZERO ? whole.toString() : `${whole}.${rest.toString().padStart(2, '0')}`;
}

export function formatKobo(kobo: string | bigint | undefined | null): string {
  let b = typeof kobo === 'bigint' ? kobo : big(kobo ?? '0');
  const negative = b < ZERO;
  if (negative) b = -b;
  const whole = (b / HUNDRED).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rest = b % HUNDRED;
  return `${negative ? '-' : ''}\u20a6${whole}${rest === ZERO ? '' : '.' + rest.toString().padStart(2, '0')}`;
}

/** "2.5" percent -> "250" basis points. */
export function percentToBasisPoints(input: string): string | null {
  const clean = input.replace(/[%\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ''] = clean.split('.');
  return (BigInt(whole) * HUNDRED + BigInt((frac + '00').slice(0, 2))).toString();
}

export function basisPointsToPercent(bp: string): string {
  return koboToNairaInput(bp);
}

export function sumKobo(values: (string | undefined)[]): bigint {
  return values.reduce((acc, v) => acc + big(v), ZERO);
}

export function formatDate(date: string | undefined): string {
  if (!date) return 'No date';
  const d = new Date(date.length === 10 ? `${date}T00:00:00` : date);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
}

export function formatDateTime(date: string | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' });
}

export function humanize(kind: string): string {
  const s = kind.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function parseDateList(text: string): { dates: string[]; error?: string } {
  const parts = text.split(/[\s,]+/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p)) return { dates: [], error: `"${p}" is not a date. Use the form 2026-07-31.` };
  }
  const seen = new Set<string>();
  for (const p of parts) {
    if (seen.has(p)) return { dates: [], error: `${p} is listed twice. Each date may appear only once.` };
    seen.add(p);
  }
  return { dates: parts };
}
