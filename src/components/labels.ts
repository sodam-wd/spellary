import type { CoverColor, CoverEmblem, CoverMetal, GenFamily, GlyphKind, Language, SealMode, SymbolId } from '../domain/types';

export const LANGUAGE_LABEL: Record<Language, string> = { ko: '한글', en: '영어', num: '숫자' };
export const KIND_LABEL: Record<GlyphKind, string> = { rune: '룬', symbol: '상징', number: '숫자', combo: '조합' };
export const KIND_SUB: Record<GlyphKind, string> = {
  rune: 'Rune · 9점 마법진',
  symbol: 'Symbol · 그림 상징',
  number: 'Number · 숫자 코드',
  combo: 'Combo · 순서 조합',
};
export const FAMILY_LABEL: Record<GenFamily, string> = {
  moonlight: '달빛',
  starlight: '별빛',
  forest: '숲',
  chaos: '혼돈',
};
export const FAMILY_DESC: Record<GenFamily, string> = {
  moonlight: '부드러운 곡선과 초승달',
  starlight: '각진 별자리',
  forest: '잎과 꽃의 결',
  chaos: '불규칙한 획',
};
export const COLOR_LABEL: Record<CoverColor, string> = {
  violet: '보라',
  blue: '파랑',
  green: '초록',
  pink: '분홍',
  brown: '갈색',
};
export const EMBLEM_LABEL: Record<CoverEmblem, string> = {
  moon: '달',
  star: '별',
  flower: '꽃',
  gem: '보석',
  heart: '하트',
  sun: '태양',
};
export const METAL_LABEL: Record<CoverMetal, string> = { gold: '금', silver: '은' };
export const MODE_LABEL: Record<SealMode, string> = { plain: '일반', spell: '비밀 주문', riddle: '수수께끼' };
export const MODE_DESC: Record<SealMode, string> = {
  plain: '마법서만 있으면 누구나 읽을 수 있어요. 보안 암호가 아니에요.',
  spell: '비밀 주문(암호)을 아는 사람만 열 수 있어요. AES-256-GCM 봉인.',
  riddle: '질문의 답을 아는 사람만 열 수 있어요. AES-256-GCM 봉인.',
};

export const SYMBOL_LABEL: Record<SymbolId, string> = {
  'moon-crescent': '초승달',
  'moon-full': '보름달',
  'moon-half': '반달',
  'star-small': '작은 별',
  'star-bright': '밝은 별',
  'star-twin': '쌍둥이 별',
  'flower-bud': '꽃봉오리',
  'flower-bloom': '활짝 핀 꽃',
  leaf: '잎',
  sprout: '새싹',
  'gem-drop': '물방울 보석',
  'gem-cut': '세공 보석',
  heart: '하트',
  sun: '태양',
  cloud: '구름',
  key: '열쇠',
  feather: '깃털',
  candle: '촛불',
  crown: '왕관',
  shell: '조개',
  mushroom: '버섯',
  potion: '물약',
  bell: '종',
  eye: '눈',
};
