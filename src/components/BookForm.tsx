import { useId, useState, type FormEvent } from 'react';
import {
  COVER_COLORS,
  COVER_EMBLEMS,
  COVER_METALS,
  LANGUAGES,
  LIMITS,
  type BookCover,
  type Language,
} from '../domain/types';
import { BookCover as BookCoverArt } from '../art/Grimoire';
import { COLOR_LABEL, EMBLEM_LABEL, LANGUAGE_LABEL, METAL_LABEL } from './labels';
import ui from './ui.module.css';
import styles from './BookForm.module.css';

export interface BookFormValue {
  name: string;
  cover: BookCover;
  enabledLanguages: Language[];
}

interface Props {
  initial?: Partial<BookFormValue>;
  /** Hide language choice (cosmetic-only edit keeps the cipher version). */
  showLanguages?: boolean;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (v: BookFormValue) => void;
  onCancel?: () => void;
}

export default function BookForm({ initial, showLanguages = true, submitLabel, busy, onSubmit, onCancel }: Props) {
  const nameId = useId();
  const errId = useId();
  const [name, setName] = useState(initial?.name ?? '');
  const [cover, setCover] = useState<BookCover>(initial?.cover ?? { color: 'violet', emblem: 'moon', metal: 'gold' });
  const [langs, setLangs] = useState<Language[]>(initial?.enabledLanguages ?? ['ko', 'en', 'num']);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('마법서 이름을 적어 주세요.');
    if (trimmed.length > LIMITS.bookName) return setError(`이름은 ${LIMITS.bookName}자까지 쓸 수 있어요.`);
    if (showLanguages && langs.length === 0) return setError('언어를 하나 이상 골라 주세요.');
    setError(null);
    onSubmit({ name: trimmed, cover, enabledLanguages: langs });
  };

  const toggleLang = (l: Language) =>
    setLangs((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : LANGUAGES.filter((x) => x === l || cur.includes(x))));

  return (
    <form className={styles.form} onSubmit={submit} noValidate aria-describedby={error ? errId : undefined}>
      <div className={styles.preview} aria-hidden="true">
        <BookCoverArt cover={cover} className={styles.cover} />
        <span className={styles.previewName}>{name.trim() || '이름 없는 마법서'}</span>
      </div>
      <div className={styles.fields}>
        <div className={ui.field}>
          <label htmlFor={nameId} className={ui.label}>
            마법서 이름
          </label>
          <input
            id={nameId}
            className={ui.input}
            value={name}
            maxLength={LIMITS.bookName}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 별빛 비밀 노트"
            autoComplete="off"
            required
          />
        </div>
        <fieldset className={ui.choices}>
          <legend>표지 색</legend>
          {COVER_COLORS.map((c) => (
            <label key={c} className={ui.choice}>
              <input type="radio" name={`${nameId}-color`} checked={cover.color === c} onChange={() => setCover({ ...cover, color: c })} />
              <span>
                <i className={`${styles.swatch} ${styles[`sw_${c}`]}`} aria-hidden="true" />
                {COLOR_LABEL[c]}
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset className={ui.choices}>
          <legend>문양</legend>
          {COVER_EMBLEMS.map((m) => (
            <label key={m} className={ui.choice}>
              <input type="radio" name={`${nameId}-emblem`} checked={cover.emblem === m} onChange={() => setCover({ ...cover, emblem: m })} />
              <span>{EMBLEM_LABEL[m]}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className={ui.choices}>
          <legend>금속 장식</legend>
          {COVER_METALS.map((m) => (
            <label key={m} className={ui.choice}>
              <input type="radio" name={`${nameId}-metal`} checked={cover.metal === m} onChange={() => setCover({ ...cover, metal: m })} />
              <span>{METAL_LABEL[m]}</span>
            </label>
          ))}
        </fieldset>
        {showLanguages && (
          <fieldset className={ui.choices}>
            <legend>담을 언어</legend>
            {LANGUAGES.map((l) => (
              <label key={l} className={ui.check}>
                <input type="checkbox" checked={langs.includes(l)} onChange={() => toggleLang(l)} />
                <span>{LANGUAGE_LABEL[l]}</span>
              </label>
            ))}
          </fieldset>
        )}
        {error && (
          <p id={errId} className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={ui.row}>
          <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy}>
            {busy ? '기록하는 중…' : submitLabel}
          </button>
          {onCancel && (
            <button type="button" className={`${ui.btn} ${ui.quiet}`} onClick={onCancel}>
              취소
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
