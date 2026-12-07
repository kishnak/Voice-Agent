// server/db/seed.js — CLI: `npm run seed`
import { seedIfEmpty } from './mockData.js';

const seeded = await seedIfEmpty();
console.log(
  seeded
    ? '✓ Seeded demo data (Apollo Dental Clinic). Login: demo@apollodental.in / demo1234'
    : 'ℹ Nothing seeded — real database in use, or store already populated.'
);
process.exit(0);
