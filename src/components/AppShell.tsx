import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BrandLogo } from '../art/Brand';
import { detectSupport } from '../store/support';
import { useUi } from '../store/ui';
import InstallButton from './InstallButton';
import Notice from './Notice';
import styles from './AppShell.module.css';

export const SPACES = [
  { to: '/atelier', ko: '공방', en: 'Rune Atelier' },
  { to: '/library', ko: '마법서', en: 'Grimoire Library' },
  { to: '/post', ko: '우체국', en: 'Moon Post' },
  { to: '/decode', ko: '해독', en: 'Decoding Chamber' },
] as const;

export default function AppShell({ children }: { children: ReactNode }) {
  const support = useMemo(() => detectSupport(), []);
  const announcement = useUi((s) => s.announcement);
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);

  // Move focus to the new space on route change (not on first load).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const isHome = pathname === '/';

  return (
    <div className={`${styles.shell} ${isHome ? styles.home : ''}`}>
      <a className={styles.skip} href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        본문으로 건너뛰기
      </a>
      <header className={styles.header}>
        <Link to="/" className={styles.brand} aria-label="Spellary 메인으로">
          <BrandLogo className={styles.logo} />
        </Link>
        <nav className={styles.nav} aria-label="공간 이동">
          <ul className={styles.navList}>
            {SPACES.map((s) => (
              <li key={s.to}>
                <NavLink to={s.to} className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
                  <span className={styles.navKo}>{s.ko}</span>
                  <span className={styles.navEn}>{s.en}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {(!support.indexedDB || !support.subtleCrypto) && (
        <div className={styles.support}>
          <Notice tone="warning">
            <p>
              이 브라우저에서는 일부 마법을 쓸 수 없어요.
              {!support.indexedDB && ' 브라우저 저장소(IndexedDB)를 사용할 수 없어 마법서를 저장할 수 없어요. 사생활 보호 모드라면 일반 창에서 열어 주세요.'}
              {!support.subtleCrypto && ' 보안 암호 기능(Web Crypto)이 없어 비밀 봉인을 만들거나 열 수 없어요. HTTPS 주소의 최신 브라우저에서 열어 주세요.'}
            </p>
          </Notice>
        </div>
      )}

      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
        {children}
      </main>

      <footer className={styles.footer}>
        <p>모든 마법서와 편지는 이 브라우저 안에만 저장돼요. 서버로 보내지 않아요.</p>
      </footer>

      <InstallButton />

      <p className={styles.srOnly} aria-live="polite" key={announcement.id}>
        {announcement.text}
      </p>
    </div>
  );
}
