// Simulated phones against the real API: 75% look around, 20% refresh their visibility, 5% wave at someone they see.
// Needs the commonground_bench database from seed.sql, where simulated person n signs in with token "n".
import http from 'k6/http';
import { check } from 'k6';

const BASE = __ENV.BASE || 'http://127.0.0.1:8100';
const RATE = Number(__ENV.RATE || 100);
export const options = {
  scenarios: { phones: { executor: 'constant-arrival-rate', rate: RATE, timeUnit: '1s', duration: __ENV.TIME || '60s', preAllocatedVUs: 50, maxVUs: 400 } },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  thresholds: { 'http_req_failed': ['rate<0.01'], 'http_req_duration{name:nearby}': ['p(95)<5000'], 'http_req_duration{name:presence}': ['p(95)<5000'], 'http_req_duration{name:wave}': ['p(95)<5000'] },
};

export default function () {
  const headers = { Authorization: `Bearer ${1 + Math.floor(Math.random() * 100000)}`, 'Content-Type': 'application/json' };
  const x = Math.random();
  if (x < 0.2) {
    const r = http.put(`${BASE}/presence`, JSON.stringify({ cell_row: 8130 + Math.floor(Math.random() * 32), cell_col: Number(__ENV.COL0) + Math.floor(Math.random() * 32), minutes: 240 }), { headers, tags: { name: 'presence' } });
    check(r, { 'visible': (r) => r.status === 200 });
    return;
  }
  const r = http.get(`${BASE}/nearby`, { headers, tags: { name: 'nearby' } });
  check(r, { 'found people': (r) => r.status === 200 && r.json().length > 0 });
  if (x > 0.95 && r.status === 200 && r.json().length) {
    const w = http.post(`${BASE}/people/${r.json()[0].user_id}/wave`, null, { headers, tags: { name: 'wave' } });
    check(w, { 'waved': (r) => r.status === 200 });
  }
}
