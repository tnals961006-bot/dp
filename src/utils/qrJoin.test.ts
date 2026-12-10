import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoomJoinUrl, parseRoomJoinQuery } from './qrJoin';

describe('QR auto-join URL helpers', () => {
  it('uses one role-free URL for both phones on GitHub Pages', () => {
    const link = buildRoomJoinUrl('https://devils.example.com', '/dp/', ' 4829 ');
    assert.equal(link, 'https://devils.example.com/dp/?room=4829');
    assert.deepEqual(parseRoomJoinQuery(new URL(link).search), { roomCode: '4829' });
    assert.equal(parseRoomJoinQuery('?room=12'), null);
    assert.equal(parseRoomJoinQuery('?room=4829&role='), null);
  });

  it('supports older StandbyME QR URLs with explicit roles', () => {
    assert.equal(
      buildRoomJoinUrl('https://devils.example.com', '/', '4829', 'p1'),
      'https://devils.example.com/?room=4829&role=p1'
    );
    assert.equal(
      buildRoomJoinUrl('http://localhost:3000', '/app', '1055', 'p2'),
      'http://localhost:3000/app?room=1055&role=p2'
    );
  });

  it('parses valid room+role query strings and rejects malformed inputs', () => {
    assert.deepEqual(parseRoomJoinQuery('?room=4829&role=p1'), {
      roomCode: '4829',
      role: 'p1',
    });
    assert.deepEqual(parseRoomJoinQuery('?foo=bar&room=9901&role=P2'), {
      roomCode: '9901',
      role: 'p2',
    });
    assert.equal(parseRoomJoinQuery('?room=123&role=p1'), null); // not 4 digits
    assert.equal(parseRoomJoinQuery('?room=4829&role=display'), null); // only p1/p2
    assert.equal(parseRoomJoinQuery('?role=p1'), null);
    assert.equal(parseRoomJoinQuery(''), null);
  });
});
