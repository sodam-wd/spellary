import { Link } from 'react-router-dom';
import { WORKSHOP_HOTSPOTS, WorkshopScene, type WorkshopSpace } from '../art/WorkshopScene';
import { SpaceSymbol } from '../art/Symbols';
import ui from '../components/ui.module.css';
import styles from './HomePage.module.css';

const SPACES: { id: WorkshopSpace; to: string; ko: string; en: string; desc: string }[] = [
  { id: 'atelier', to: '/atelier', ko: '룬 공방', en: 'Rune Atelier', desc: '9점 마법진으로 나만의 문자를 만들어요.' },
  { id: 'library', to: '/library', ko: '마법서 보관소', en: 'Grimoire Library', desc: '만든 마법서를 꽂아 두고 꺼내 봐요.' },
  { id: 'post', to: '/post', ko: '달빛 우체국', en: 'Moon Post', desc: '마법서로 편지를 쓰고 봉인해요.' },
  { id: 'decode', to: '/decode', ko: '해독의 방', en: 'Decoding Chamber', desc: '받은 편지의 봉인을 풀어요.' },
];

export default function HomePage() {
  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <h1 className={styles.title}>
          <span className={styles.ko}>세상에 하나뿐인 언어, 너만의 작은 마법</span>
          <span className={styles.en}>Every secret begins with a little magic.</span>
        </h1>
        <div className={ui.row}>
          <Link to="/atelier" className={`${ui.btn} ${ui.primary}`}>
            새 마법서 만들기
          </Link>
          <Link to="/decode" className={ui.btn}>
            받은 편지 열기
          </Link>
        </div>
      </div>

      <section className={styles.sceneWrap} aria-label="달빛 공방: 사물을 눌러 공간으로 이동">
        <div className={styles.scene}>
          <WorkshopScene className={styles.sceneArt} />
          {SPACES.map((s) => {
            const h = WORKSHOP_HOTSPOTS[s.id];
            return (
              <Link
                key={s.id}
                to={s.to}
                className={`${styles.hotspot} ${styles[`hs_${s.id}`] ?? ''}`}
                style={{ left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%` }}
                aria-label={`${s.ko} (${s.en}) — ${s.desc}`}
              >
                <span className={styles.hotLabel} aria-hidden="true">
                  {s.ko}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <nav className={styles.spaces} aria-label="공간 바로가기">
        <ul>
          {SPACES.map((s) => (
            <li key={s.id}>
              <Link to={s.to} className={styles.spaceLink}>
                <SpaceSymbol space={s.id} size={40} className={styles.spaceIcon} />
                <span className={styles.spaceText}>
                  <strong>{s.ko}</strong>
                  <em>{s.en}</em>
                  <small>{s.desc}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
