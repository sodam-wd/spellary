import { Fragment } from 'react';
import type { Glyph, Token } from '../domain/types';
import { GlyphView } from '../art/GlyphView';
import styles from './TokenRunes.module.css';

interface Props {
  tokens: Token[];
  size?: number;
  /** Render at most this many tokens (performance); the rest is summarised. */
  max?: number;
  label: string;
  className?: string;
}

function Glyphs({ list, size }: { list: Glyph[]; size: number }) {
  return (
    <>
      {list.map((g, i) => (
        <GlyphView key={i} glyph={g} size={size} />
      ))}
    </>
  );
}

/** Visual rune transcript of a token stream. Decorative SVG; the container has a text label. */
export default function TokenRunes({ tokens, size = 30, max = 360, label, className }: Props) {
  const shown = tokens.slice(0, max);
  const rest = tokens.length - shown.length;
  return (
    <div className={`${styles.runes} ${className ?? ''}`} role="img" aria-label={label}>
      {shown.map((t, i) => {
        switch (t.t) {
          case 'g':
            return (
              <span key={i} className={`${styles.cell} ${t.upper ? styles.upper : ''}`}>
                <GlyphView glyph={t.g} size={size} />
              </span>
            );
          case 'syl':
            return (
              <span key={i} className={styles.syl}>
                <span className={styles.slot}>
                  <Glyphs list={t.cho} size={size * 0.72} />
                </span>
                <span className={styles.slot}>
                  <Glyphs list={t.jung} size={size * 0.72} />
                </span>
                {t.jong.length > 0 && (
                  <span className={`${styles.slot} ${styles.jong}`}>
                    <Glyphs list={t.jong} size={size * 0.72} />
                  </span>
                )}
              </span>
            );
          case 'jamo':
            return (
              <span key={i} className={styles.cell}>
                <Glyphs list={t.g} size={size} />
              </span>
            );
          case 'lit':
            return (
              <Fragment key={i}>
                {t.v.split('\n').map((part, j) => (
                  <Fragment key={j}>
                    {j > 0 && <span className={styles.br} />}
                    {part && <span className={styles.lit}>{part}</span>}
                  </Fragment>
                ))}
              </Fragment>
            );
        }
      })}
      {rest > 0 && <span className={styles.more}>…외 {rest}개</span>}
    </div>
  );
}
