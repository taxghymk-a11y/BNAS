export interface OwnershipTheme {
  key: 'BNAS' | 'BEST' | 'HIRED' | 'OTHER';
  label: string;
  rowClass: string;
  cardClass: string;
  pickerClass: string;
  textClass: string;
  swatchClass: string;
  pinColors: {
    background: string;
    borderColor: string;
    glyphColor: string;
  };
}

export function getOwnershipTheme(ownership?: string | null): OwnershipTheme {
  const normalized = String(ownership || '')
    .trim()
    .toUpperCase();

  if (normalized === 'BNAS' || normalized.startsWith('BNAS')) {
    return {
      key: 'BNAS',
      label: 'BNAS',
      rowClass: 'bg-sky-50/90 hover:bg-sky-100/80',
      cardClass: 'border-sky-200 bg-sky-50/80',
      pickerClass:
        'border-sky-200 bg-sky-50 text-sky-950 hover:border-sky-400 hover:bg-sky-100',
      textClass: 'text-sky-800',
      swatchClass: 'bg-sky-200 border-sky-400',
      pinColors: {
        background: '#0284c7',
        borderColor: '#075985',
        glyphColor: '#ffffff',
      },
    };
  }

  if (normalized === 'BEST' || normalized.startsWith('BEST')) {
    return {
      key: 'BEST',
      label: 'BEST',
      rowClass: 'bg-emerald-50/90 hover:bg-emerald-100/80',
      cardClass: 'border-emerald-200 bg-emerald-50/80',
      pickerClass:
        'border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100',
      textClass: 'text-emerald-800',
      swatchClass: 'bg-emerald-200 border-emerald-400',
      pinColors: {
        background: '#16a34a',
        borderColor: '#166534',
        glyphColor: '#ffffff',
      },
    };
  }

  if (normalized === 'HIRED' || normalized.startsWith('HIRED')) {
    return {
      key: 'HIRED',
      label: 'HIRED',
      rowClass: 'bg-rose-50/90 hover:bg-rose-100/80',
      cardClass: 'border-rose-200 bg-rose-50/80',
      pickerClass:
        'border-rose-200 bg-rose-50 text-rose-950 hover:border-rose-400 hover:bg-rose-100',
      textClass: 'text-rose-800',
      swatchClass: 'bg-rose-200 border-rose-400',
      pinColors: {
        background: '#e11d48',
        borderColor: '#9f1239',
        glyphColor: '#ffffff',
      },
    };
  }

  return {
    key: 'OTHER',
    label: ownership || 'Other',
    rowClass: 'bg-white hover:bg-slate-50',
    cardClass: 'border-slate-200 bg-white',
    pickerClass:
      'border-slate-200 bg-white text-slate-800 hover:border-blue-700 hover:text-blue-700',
    textClass: 'text-slate-700',
    swatchClass: 'bg-slate-200 border-slate-400',
    pinColors: {
      background: '#475569',
      borderColor: '#1e293b',
      glyphColor: '#ffffff',
    },
  };
}
