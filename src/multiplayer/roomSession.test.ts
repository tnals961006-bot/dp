import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseRoomEntry, roomUrl } from './roomSession';
import { isConnectionError } from './roomResume';
import type { SavedRoomSession } from './types';

const saved: SavedRoomSession = {
  role: 'display', roomCode: '4567', createdAt: 123456789, uid: 'device-A', playerName: 'TV',
};

test('같은 방 주소로 돌아오면 TV와 두 폰 모두 새 좌석 요청 없이 복구한다', () => {
  for (const role of ['display', 'p1', 'p2'] as const) {
    const session = { ...saved, role };
    for (const query of ['', '?room=4567', '?room=4567&role=p1']) {
      assert.deepEqual(chooseRoomEntry(session, query), { saved: session, qr: null });
    }
  }
});

test('새 기기로 링크를 열거나 다른 방 QR을 찍으면 새 방으로만 입장한다', () => {
  const entry = { saved: null, qr: { roomCode: '8901' } };
  assert.deepEqual(chooseRoomEntry(saved, '?room=8901'), entry);
  assert.deepEqual(chooseRoomEntry(null, '?room=8901'), entry);
  assert.deepEqual(chooseRoomEntry(null, '?room=8901&role=display'), { saved: null, qr: null });
});

test('방을 나가면 주소에서 방 정보만 제거하고 다른 쿼리와 해시는 보존한다', () => {
  const active = roomUrl('https://example.org/dp/?mode=test&room=1234&role=p1#join', '4567');
  assert.equal(active, 'https://example.org/dp/?mode=test&room=4567#join');
  assert.equal(roomUrl(active, null), 'https://example.org/dp/?mode=test#join');
});

test('복구 재시도 대상은 일시적 통신 실패로 한정한다', () => {
  assert.equal(isConnectionError(new Error('Client is offline.')), true);
  assert.equal(isConnectionError({ code: 'DISCONNECTED' }), true);
  assert.equal(isConnectionError(new Error('인증 실패', { cause: { code: 'auth/network-request-failed' } })), true);
  assert.equal(isConnectionError({ code: 'PERMISSION_DENIED' }), false);
  assert.equal(isConnectionError(new Error('TV에서 방을 닫았어요.')), false);
});
