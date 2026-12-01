import type { ReactNode } from "react";

const P = (d: ReactNode) => function Ico({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
};

export const Leaf = P(<><path d="M5 20c0-9 5-15 15-16 0 10-5 15-14 15z" /><path d="M5 20c3-5 7-9 11-11" /></>);
export const Upload = P(<><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M5 20h14" /></>);
export const FileIcon = P(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>);
export const Check = P(<path d="m5 12 5 5 9-10" />);
export const Clock = P(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const Mail = P(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>);
export const Alert = P(<><path d="M12 3 2 20h20z" /><path d="M12 10v4" /><path d="M12 17.5v.01" /></>);
export const Copy = P(<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>);
export const Chevron = P(<path d="m6 9 6 6 6-6" />);
export const X = P(<><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>);
export const Send = P(<><path d="m21 3-9 18-2-8-8-2z" /><path d="M21 3 10 13" /></>);
export const Eye = P(<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const Spinner = () => <svg className="spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9" /></svg>;
