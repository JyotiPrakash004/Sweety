const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { pool, query } = require('../src/db');

const app = createApp();

async function canReachDb() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

describe('API integration', () => {
  let token;
  let userId;
  let doctorToken;
  let doctorId;
  let dbReady = false;
  const email = `test_${Date.now()}@example.com`;
  const doctorEmail = `doctor_${Date.now()}@example.com`;

  beforeAll(async () => {
    dbReady = await canReachDb();
    if (!dbReady) {
      console.warn(
        'Skipping API integration tests: PostgreSQL is not reachable. Start Docker (`docker compose up -d`) and re-run.'
      );
      return;
    }

    const fs = require('fs');
    const path = require('path');
    const schema = fs.readFileSync(
      path.join(__dirname, '..', 'schema.sql'),
      'utf8'
    );
    await query(schema);

    const hash = await bcrypt.hash('secret123', 10);
    const user = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ('Test User', $1, $2, 'patient')
       RETURNING id`,
      [email, hash]
    );
    userId = user.rows[0].id;

    const doctor = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ('Dr Test', $1, $2, 'doctor')
       RETURNING id`,
      [doctorEmail, hash]
    );
    doctorId = doctor.rows[0].id;

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'secret123' });
    token = login.body.token;

    const doctorLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: doctorEmail, password: 'secret123' });
    doctorToken = doctorLogin.body.token;
  });

  afterAll(async () => {
    if (doctorId) {
      await query('DELETE FROM users WHERE id = $1', [doctorId]).catch(() => {});
    }
    if (userId) {
      await query('DELETE FROM users WHERE id = $1', [userId]).catch(() => {});
    }
    await pool.end().catch(() => {});
  });

  test('rejects unauthenticated reading access', async () => {
    if (!dbReady) return;
    const res = await request(app).get('/api/readings');
    expect(res.status).toBe(401);
  });

  test('creates a reading and blocks duplicate slots', async () => {
    if (!dbReady) return;
    const payload = {
      date: '2026-10-15',
      slot: 'morning_fasting',
      value: 95,
    };

    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(created.status).toBe(201);
    expect(created.body.reading.value).toBe(95);

    const duplicate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(duplicate.status).toBe(400);
    expect(duplicate.body.error).toMatch(/Morning \(fasting\)/);
  });

  test('paginates readings list', async () => {
    if (!dbReady) return;
    const res = await request(app)
      .get('/api/readings')
      .query({ page: 1, limit: 20 })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.pagination).toMatchObject({
      page: 1,
      limit: 20,
    });
    expect(typeof res.body.pagination.total).toBe('number');
    expect(Array.isArray(res.body.readings)).toBe(true);
  });

  test('returns daily report stats', async () => {
    if (!dbReady) return;
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'after_breakfast', value: 140 });

    const res = await request(app)
      .get('/api/reports')
      .query({ type: 'daily', date: '2026-10-15' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(2);
    expect(res.body.range.label).toBe('15 Oct 2026');
    expect(Array.isArray(res.body.readings)).toBe(true);
  });

  test('doctor can assign patient and view their report', async () => {
    if (!dbReady) return;

    const assign = await request(app)
      .post('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ email });

    expect(assign.status).toBe(201);
    expect(assign.body.patient.email).toBe(email);

    const report = await request(app)
      .get('/api/reports')
      .query({ type: 'daily', date: '2026-10-15', patientId: userId })
      .set('Authorization', `Bearer ${doctorToken}`);

    expect(report.status).toBe(200);
    expect(report.body.count).toBeGreaterThanOrEqual(1);
  });
});
