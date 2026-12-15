import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(), title: text('title').notNull(),
  hostToken: text('host_token').notNull(), guestToken: text('guest_token'),
  hostName: text('host_name').notNull(), guestName: text('guest_name'),
  hostClub: text('host_club'), guestClub: text('guest_club'),
  hostReady: integer('host_ready').notNull().default(0), guestReady: integer('guest_ready').notNull().default(0),
  status: text('status').notNull().default('waiting'),
  hostSeen: integer('host_seen').notNull(), guestSeen: integer('guest_seen'),
  createdAt: integer('created_at').notNull(), updatedAt: integer('updated_at').notNull(),
  offer: text('offer'), answer: text('answer'), state: text('state'), input: text('input'),
}, t => [index('rooms_updated_idx').on(t.updatedAt)]);
