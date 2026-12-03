/**
 * Single import point for rune's engines and repository, so UI code depends on
 * the types.ts API interfaces only.
 */
import type { CipherEngineAPI, RepositoryAPI, RuneEngineAPI, SealEngineAPI, ShareEngineAPI } from '../domain/types';
import { runeEngine as rune } from '../engines/rune';
import { cipherEngine as cipher } from '../engines/cipher';
import { sealEngine as seal } from '../engines/seal';
import { shareEngine as share } from '../engines/share';
import { repository as repo } from '../db/repository';

export const runeEngine: RuneEngineAPI = rune;
export const cipherEngine: CipherEngineAPI = cipher;
export const sealEngine: SealEngineAPI = seal;
export const shareEngine: ShareEngineAPI = share;
export const repository: RepositoryAPI = repo;
