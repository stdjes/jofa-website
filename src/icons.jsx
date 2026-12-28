// Drawn icons and club crests, made from the approved design.
const ICONS = {
  sea: <><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/></>,
  arr: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  boot: <><path d="M3 7c2 1.500 4.500 1 6-1l3.500 4.500c2 1.500 4.500 1.600 7 2.600 1.800.8 1.800 3.400.2 3.400H4.500c-1.200 0-1.900-.9-1.900-2zM6 16.500V19M10 16.500V19M14 16.500V19M18 16.500V19M10 9.500l1.600-1.100M12 12l1.500-1.200"/></>,
  shin: <><path d="M7.500 3h9c1 6.500.3 12.500-2.300 18H9.800C7.200 15.500 6.500 9.500 7.500 3zM9.500 7.500h5M9.500 11.500h5M10.300 15.500h3.400"/></>,
  bot: <><path d="M9.500 2h5v3h-5zM10 5v1.800C8 8 7.300 9 7.300 11v9a2 2 0 0 0 2 2h5.400a2 2 0 0 0 2-2v-9c0-2-.7-3-2.700-4.200V5M7.300 13c1.600-1.200 3.200 1.200 4.700 0s3.100 1.200 4.700 0M7.300 18h9.400"/></>,
  kit: <><path d="M8 3L3 6 1.500 11l3.500 1v9h14v-9l3.500-1L21 6l-5-3c-1 3-7 3-8 0z"/><path d="M9 14h6"/></>,
  whi: <><path d="M2.500 8.500H14l7.500-2v4.200L17 12.200A6 6 0 1 1 6 11.500H2.500z"/><circle cx="11.300" cy="14.300" r="1.900"/><path d="M8 5V3M11 4.500L12 2.500"/></>,
  pin: <><path d="M12 21.500c5-6 7.200-8.800 7.200-12.300a7.200 7.200 0 1 0-14.400 0c0 3.500 2.200 6.300 7.200 12.300z"/><circle cx="12" cy="9.300" r="2.600"/></>,
  ppl: <><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4.500 3-7 7-7s7 2.500 7 7M16 4.500a4 4 0 0 1 0 7M18.500 14.800c2.300 1 3.500 3.200 3.500 6.200"/></>,
  tel: <><path d="M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2z"/></>,
  frm: <><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/></>,
  med: <><path d="M12 20.500S3 15 3 8.700A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.700C21 15 12 20.500 12 20.500zM12 9.500v5M9.500 12h5"/></>,
  wal: <><path d="M18 7V4H5a2 2 0 0 0 0 4h16v12H5a2 2 0 0 1-2-2V6M16.500 14h1.500"/></>,
  cas: <><rect x="3" y="7.500" width="18" height="12.500" rx="2.500"/><path d="M9 7.500V4.500h6v3M3 13h18M12 12v2"/></>,
  tar: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  eye: <><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
  sta: <><path d="M12 3l2.700 5.700 6.300.9-4.600 4.400 1.100 6.200-5.500-3-5.500 3 1.100-6.200L3 9.600l6.300-.9z"/></>,
  saf: <><path d="M12 2.500l8 3v6c0 5-3.300 8.300-8 10-4.700-1.700-8-5-8-10v-6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></>,
  x: <><path d="M6 6l12 12M18 6L6 18"/></>,
  ca: <><rect x="3" y="4.500" width="18" height="16.500" rx="4"/><path d="M3 10h18M8 2v5M16 2v5"/></>,
  ho: <><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/></>,
  nw: <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 13h10M7 16.500h5"/></>,
  ba: <><circle cx="12" cy="12" r="9.500"/><path d="M12 7.500l4.300 3.100-1.600 5h-5.400l-1.600-5zM12 7.500v-5M16.300 10.600l5-1.500M14.700 15.600l3 4M9.300 15.600l-3 4M7.700 10.600l-5-1.500"/></>,
};
export const Ico = ({ n, className = "" }) => <svg className={`ico ${className}`} viewBox="0 0 24 24" aria-hidden="true">{ICONS[n]}</svg>;
const SHAPE = {'s': 'M8 8Q50 -4 92 8V56Q90 92 50 112Q10 92 8 56Z', 'c': 'M50 4a50 50 0 0 1 0 104a50 50 0 0 1 0-104Z', 'h': 'M50 3L95 28V84L50 109 5 84V28Z', 'd': 'M50 3L94 20V62L50 110 6 62V20Z'};
const CLUBS = {
  lead: ["s", "#2B2923", "#FFDF3A", <><path d="M27 66V36l13 13 10-20 10 20 13-13v30z" fill="#FFDF3A"/><path d="M27 74h46" stroke="#FFDF3A" strokeWidth="6"/></>],
  roy: ["c", "#FFF6D0", "#2B2923", <><path d="M50 24l8 18 20 2-15 13 5 20-18-11-18 11 5-20-15-13 20-2z" fill="#2B2923"/></>],
  riv: ["h", "#3a3730", "#fff", <><path d="M18 44q8-9 16 0t16 0 16 0 16 0M18 58q8-9 16 0t16 0 16 0 16 0M18 72q8-9 16 0t16 0 16 0 16 0" stroke="#FFDF3A" strokeWidth="6" fill="none"/></>],
  que: ["s", "#FFDF3A", "#2B2923", <><path d="M24 70l-5-32 17 14 14-24 14 24 17-14-5 32z" fill="#2B2923"/><circle cx="50" cy="83" r="5" fill="#2B2923"/></>],
  nor: ["d", "#fff", "#2B2923", <><path d="M50 20l20 48-20-12-20 12z" fill="#2B2923"/><path d="M50 20v36l20 12z" fill="#D9A800"/></>],
  uni: ["c", "#2B2923", "#FFF0A0", <><g fill="#FFDF3A"><path d="M50 22l4 9 10 1-7.500 6.500 2.500 10-9-5.500-9 5.500 2.500-10L36 32l10-1z"/><path d="M31 56l3.500 7 8 1-6 5 2 8-7.500-4-7.500 4 2-8-6-5 8-1z"/><path d="M69 56l3.500 7 8 1-6 5 2 8-7.500-4-7.500 4 2-8-6-5 8-1z"/></g></>],
  vis: ["h", "#FFF0A0", "#2B2923", <><path d="M16 56q34-36 68 0-34 36-68 0z" fill="none" stroke="#2B2923" strokeWidth="6"/><circle cx="50" cy="56" r="11" fill="#2B2923"/></>],
};
export function Crest({ k }) {
  if (k?.startsWith('/media/')) return <svg className="cr" viewBox="-3 -3 106 118" aria-hidden="true"><image href={k} x="-3" y="-3" width="106" height="118" /></svg>; // the club's own badge
  const [shape, fill, edge, mark] = CLUBS[k] || CLUBS.vis;
  return <svg className="cr" viewBox="-3 -3 106 118" aria-hidden="true"><path d={SHAPE[shape]} fill={fill} stroke={edge} strokeWidth="5" strokeLinejoin="round" /><path d={SHAPE[shape]} fill="none" stroke={edge} strokeOpacity=".35" strokeWidth="2" transform="translate(7 7.5) scale(.86)" />{mark}</svg>;
}
export const Arrow = () => <svg className="arw" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const Chev = () => <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" /></svg>;
