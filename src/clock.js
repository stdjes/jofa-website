// Nigerian time, worked out here and not by the phone: always one hour ahead of UTC, with no summer time.
export const wat = t => new Date(+new Date(t) + 36e5);
export const time = t => { const d = wat(t), h = d.getUTCHours(); return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
