function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

export function formatMoney(value: number | string | null | undefined, currency = 'JOD'): string {
  const n = toNumber(value);
  const fixed = n.toFixed(2);
  const withSeparators = fixed.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${withSeparators} ${currency}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '-';
  }
  const raw = value.length >= 10 ? value.slice(0, 10) : value;
  const parts = raw.split('-');
  if (parts.length !== 3) {
    return value;
  }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function sanitizePhone(phone: string | null | undefined, countryCode = '966'): string {
  let digits = (phone ?? '').replace(/[^0-9]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length <= 10 && digits.startsWith('0')) {
    digits = countryCode + digits.slice(1);
  }
  if (digits.length > 0 && digits.length <= 9) {
    digits = countryCode + digits;
  }
  return digits;
}

export function toApiDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromApiDate(value: string | null | undefined): Date {
  if (value) {
    const raw = value.slice(0, 10);
    const parts = raw.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!Number.isNaN(d.getTime())) {
        return d;
      }
    }
  }
  return new Date();
}

export function todayApiDate(): string {
  return toApiDate(new Date());
}

export function monthStartApiDate(): string {
  const d = new Date();
  return toApiDate(new Date(d.getFullYear(), d.getMonth(), 1));
}
