import type { ReactNode } from 'react';
import styles from './Notice.module.css';

type Tone = 'info' | 'success' | 'warning' | 'error';
const MARK: Record<Tone, string> = { info: '안내', success: '완료', warning: '주의', error: '오류' };

/**
 * Status line. Tone is shown as text (and a shape), never colour alone.
 * `live` makes it an aria-live region (assertive for errors).
 */
export default function Notice({
  tone = 'info',
  children,
  live,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  live?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`${styles.notice} ${styles[tone]} ${className ?? ''}`}
      role={live ? (tone === 'error' ? 'alert' : 'status') : undefined}
    >
      <span className={styles.mark}>{MARK[tone]}</span>
      <div className={styles.text}>{children}</div>
    </div>
  );
}

export function LoadingState({ label = '불러오는 중…' }: { label?: string }) {
  return (
    <p className={styles.loading} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      {label}
    </p>
  );
}
