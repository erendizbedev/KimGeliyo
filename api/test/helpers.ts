/** Uç testleri için ortak yardımcılar: saat, veritabanı, hesap açma, takip ve etkinlik. */
import { expect } from 'vitest';

import { createApp } from '../src/index';
import { createTestDb } from './d1';

export type Json = Record<string, any>;
export type User = { id: string; token: string; username: string };

export const START = Date.UTC(2026, 11, 11, 12);
export const HOUR = 60 * 60_000;

export function harness() {
  const state = { clock: START, env: createTestDb(), ipSeq: 0 };
  const app = createApp(() => state.clock);

  function reset() {
    state.clock = START;
    state.env = createTestDb();
  }

  async function raw(method: string, path: string, token?: string, body?: unknown) {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '2.2.2.2' };
    if (token) headers.Authorization = `Bearer ${token}`;
    return app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, { DB: state.env.DB });
  }

  async function call(method: string, path: string, token?: string, body?: unknown) {
    const res = await raw(method, path, token, body);
    return { status: res.status, headers: res.headers, json: (await res.json()) as Json };
  }

  async function user(username: string, privacy?: 'public' | 'followers' | 'private'): Promise<User> {
    const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': `10.1.${Math.floor(++state.ipSeq / 200)}.${state.ipSeq % 200}` };
    const res = await app.request(
      '/auth/signup',
      { method: 'POST', headers, body: JSON.stringify({ fullName: `Kişi ${username}`, username, password: 'gizli-sifre1' }) },
      { DB: state.env.DB },
    );
    const json = (await res.json()) as Json;
    expect(res.status).toBe(201);
    if (privacy) expect((await call('PATCH', '/auth/me', json.token, { privacy })).status).toBe(200);
    return { id: json.user.id, token: json.token, username };
  }

  /** a, b'yi takip eder (istek + kabul). */
  async function follow(a: User, b: User) {
    const r = await call('POST', `/users/${b.id}/follow`, a.token);
    expect(r.status).toBe(200);
    // Herkese açık hesapta takip anında başlar; diğerlerinde istek kabul edilir.
    if (r.json.follow_status !== 'following') expect((await call('POST', `/me/follow-requests/${a.id}/accept`, b.token)).status).toBe(200);
  }

  /** Sahip etkinlik kurar (davetlileri önceden takip etmiş olmalı). */
  async function createEvent(owner: User, invitees: User[], extra: Json = {}) {
    return call('POST', '/events', owner.token, {
      reason: 'kahve',
      title: 'Kahve içelim',
      starts_at: state.clock + HOUR,
      invitee_ids: invitees.map((u) => u.id),
      ...extra,
    });
  }

  /** Hesabı eskitir (ilk 7 gün sınırlarından çıkar; yalnızca bellekteki test veritabanı). */
  function age(u: User, days = 30) {
    state.env.raw.prepare('UPDATE users SET created_at = created_at - ? WHERE id = ?').run(days * 24 * HOUR, u.id);
  }

  async function notifications(u: User) {
    const r = await call('GET', '/me/notifications', u.token);
    expect(r.status).toBe(200);
    return r.json as { notifications: Json[]; unread: number };
  }

  return { state, app, reset, raw, call, user, follow, createEvent, notifications, age };
}
