import type { ElementCode } from '../../shared/types.ts';

export const LOGO_SRC = '/assets/aistudio/poid-mystiq-seydina_044ba3cb.jpeg';

export function formatDateFr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatDateTimeFr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatNumberFr(value: number): string {
  return new Intl.NumberFormat('fr-FR').format(value);
}

export const ELEMENT_STYLES: Record<
  ElementCode,
  {
    text: string;
    softBg: string;
    border: string;
    bar: string;
    hex: string;
  }
> = {
  TERRE: {
    text: 'text-[#166534] dark:text-[#4ADE80]',
    softBg: 'bg-[#166534]/8 dark:bg-[#166534]/20',
    border: 'border-[#166534]/25 dark:border-[#4ADE80]/25',
    bar: 'bg-[#166534] dark:bg-[#22C55E]',
    hex: '#166534',
  },
  FEU: {
    text: 'text-[#B91C1C] dark:text-[#F87171]',
    softBg: 'bg-[#B91C1C]/8 dark:bg-[#B91C1C]/20',
    border: 'border-[#B91C1C]/25 dark:border-[#F87171]/25',
    bar: 'bg-[#B91C1C] dark:bg-[#EF4444]',
    hex: '#B91C1C',
  },
  AIR: {
    text: 'text-[#A16207] dark:text-[#FBBF24]',
    softBg: 'bg-[#B45309]/8 dark:bg-[#B45309]/20',
    border: 'border-[#B45309]/25 dark:border-[#FBBF24]/25',
    bar: 'bg-[#B45309] dark:bg-[#F59E0B]',
    hex: '#B45309',
  },
  EAU: {
    text: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    softBg: 'bg-[#1D4ED8]/8 dark:bg-[#1D4ED8]/20',
    border: 'border-[#1D4ED8]/25 dark:border-[#60A5FA]/25',
    bar: 'bg-[#1D4ED8] dark:bg-[#3B82F6]',
    hex: '#1D4ED8',
  },
};

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (/[",;\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  // Add UTF-8 BOM so Excel displays Arabic characters properly
  const csv = [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join(
    '\n'
  );
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
