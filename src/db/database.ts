/**
 * IndexedDB schema (Dexie). Database name 'spellary'.
 * books: primary key id. snapshots: compound primary key [bookId+version].
 */

import Dexie, { type Table } from 'dexie';
import type { Book, Snapshot } from '../domain/types';

export const DB_NAME = 'spellary';

export class SpellaryDB extends Dexie {
  books!: Table<Book, string>;
  snapshots!: Table<Snapshot, [string, number]>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      books: 'id, updatedAt',
      snapshots: '[bookId+version], bookId',
    });
  }
}
