import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignSeat, permissionDenied } from './roomAccess';
import type { PlayerRole } from './types';

const shared = { role: 'auto', names: { p1: '플레이어 1', p2: '플레이어 2' } } as const;

test('공용 QR을 함께 찍어도 각 폰의 자리와 표시 이름이 일치한다', async () => {
  const occupied = new Set<PlayerRole>();
  const reserve = async (role: PlayerRole) => {
    if (occupied.has(role)) return false;
    occupied.add(role);
    return true;
  };
  const both = await Promise.all([assignSeat(shared, reserve), assignSeat(shared, reserve)]);
  assert.deepEqual(both, [
    { role: 'p1', name: '플레이어 1' },
    { role: 'p2', name: '플레이어 2' },
  ]);
  await assert.rejects(assignSeat(shared, reserve), /빈자리/);
});

test('수동 입장은 선택한 자리가 차 있어도 다른 자리로 넘어가지 않는다', async () => {
  const attempts: PlayerRole[] = [];
  await assert.rejects(assignSeat({ role: 'p1', name: '수민' }, async (role) => {
    attempts.push(role);
    return role === 'p2';
  }), /사용 중/);
  assert.deepEqual(attempts, ['p1']);
});

test('기존 QR은 지정된 자리를 먼저 시도하고 이미 찼을 때만 빈자리로 간다', async () => {
  const oldQr = { ...shared, preferred: 'p2' } as const;
  assert.equal((await assignSeat(oldQr, async () => true)).role, 'p2');
  assert.equal((await assignSeat(oldQr, async role => role === 'p1')).role, 'p1');
  assert.equal((await assignSeat({ ...shared, preferred: 'p1' }, async role => role === 'p2')).name, '플레이어 2');
});

test('서버의 권한 거부와 연결 실패를 구분하고 연결 실패 시 자리를 바꾸지 않는다', async () => {
  assert.equal(permissionDenied(new Error('permission_denied')), true);
  assert.equal(permissionDenied({ code: 'PERMISSION_DENIED' }), true);
  assert.equal(permissionDenied(new Error('disconnected')), false);
  const attempts: PlayerRole[] = [];
  await assert.rejects(assignSeat(shared, async role => {
    attempts.push(role);
    throw new Error('disconnected');
  }), /disconnected/);
  assert.deepEqual(attempts, ['p1']);
});
