import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env'));

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || 'artbpo.firebaseapp.com',
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'artbpo',
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || 'navelo1',
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '531866499459',
  appId: process.env.VITE_FIREBASE_APP_ID
};

const databaseId = process.env.VITE_FIREBASE_DATABASE_ID || 'navelo';

if (!firebaseConfig.apiKey) {
  console.error('❌ Missing VITE_FIREBASE_API_KEY in .env');
  process.exit(1);
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, databaseId);

const INITIAL_VESSELS = [
  'Ledra Ena',
  'Ledra II',
  'Ledra III',
  'Pavlos T',
  'Ledra Express',
  'Ledra Pride',
  'Ledra Explorer',
  'Ledra Pioneer',
  'Othello'
];

const now = Date.now();
const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

const SEED_TICKETS = [
  {
    id: 'NAV-0101',
    title: 'Starboard towing winch hydraulic hose leak',
    description: 'High-pressure hose near starboard drum showing steady weeping during STS fender deployment. Needs replacement before next tanker operation.',
    category: 'maintenance',
    priority: 'urgent',
    isUserUrgent: true,
    status: 'quote_approval',
    vesselName: 'Ledra Ena',
    companyName: 'Ledra Ena',
    initialTarget: 'tech',
    authorId: 'captain_1',
    authorName: 'Capt. Ledra Ena',
    authorEmail: 'capt.ledra.ena@navelo.fleet',
    waitingFor: 'owner',
    lastActorRole: 'tech',
    lastActorName: 'Technical Superintendent',
    lastActivityAt: hoursAgo(2),
    lastActivityType: 'quote',
    clipDuration: 38,
    commentCount: 2,
    createdAt: hoursAgo(14),
    updatedAt: hoursAgo(2),
    quotes: [
      {
        id: 'q_101_a',
        supplier: 'Limassol Marine Hydraulics',
        amount: 1450,
        currency: 'EUR',
        leadTime: '24 hours (on-site)',
        notes: 'Includes Parker SAE100R12 hose assembly + pressure test',
        submittedBy: 'Technical Superintendent',
        submittedAt: hoursAgo(2),
        status: 'pending'
      },
      {
        id: 'q_101_b',
        supplier: 'MedPort Engineering Ltd',
        amount: 1620,
        currency: 'USD',
        leadTime: '48 hours',
        notes: 'Full hose & fitting kit, OEM certified',
        submittedBy: 'Technical Superintendent',
        submittedAt: hoursAgo(2),
        status: 'pending'
      }
    ]
  },
  {
    id: 'NAV-0102',
    title: 'Main engine port turbocharger exhaust temp sensor',
    description: 'Sensor intermittent alarm at 1400 RPM. Requesting spare PT100 probe and calibration check.',
    category: 'spare_parts',
    priority: 'high',
    status: 'tech_review',
    vesselName: 'Pavlos T',
    companyName: 'Pavlos T',
    initialTarget: 'tech',
    authorId: 'captain_4',
    authorName: 'Capt. Pavlos T',
    authorEmail: 'capt.pavlos.t@navelo.fleet',
    waitingFor: 'tech',
    lastActorRole: 'owner',
    lastActorName: 'Fleet Owner',
    lastActivityAt: hoursAgo(4),
    lastActivityType: 'status_change',
    commentCount: 1,
    createdAt: hoursAgo(9),
    updatedAt: hoursAgo(4)
  },
  {
    id: 'NAV-0103',
    title: 'Weekly fresh provisions & galley potable water',
    description: 'Standard 7-day crew provisions for 6 crew members plus 40 cases bottled drinking water.',
    category: 'provisions',
    priority: 'normal',
    status: 'submitted',
    vesselName: 'Ledra Pride',
    companyName: 'Ledra Pride',
    initialTarget: 'owner',
    authorId: 'captain_6',
    authorName: 'Capt. Ledra Pride',
    authorEmail: 'capt.ledra.pride@navelo.fleet',
    waitingFor: 'owner',
    lastActorRole: 'captain',
    lastActorName: 'Capt. Ledra Pride',
    lastActivityAt: hoursAgo(3),
    lastActivityType: 'created',
    createdAt: hoursAgo(3),
    updatedAt: hoursAgo(3)
  },
  {
    id: 'NAV-0104',
    title: 'Bow fender chain shackle replacement (2x 35T)',
    description: 'Port bow Yokohama fender chain shackle showing pin wear. Need two 35T galvanized shackles.',
    category: 'spare_parts',
    priority: 'high',
    status: 'needs_info',
    vesselName: 'Ledra II',
    companyName: 'Ledra II',
    initialTarget: 'owner',
    authorId: 'captain_2',
    authorName: 'Capt. Ledra II',
    authorEmail: 'capt.ledra.ii@navelo.fleet',
    waitingFor: 'captain',
    lastActorRole: 'tech',
    lastActorName: 'Technical Superintendent',
    lastActivityAt: hoursAgo(5),
    lastActivityType: 'status_change',
    commentCount: 1,
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(5)
  },
  {
    id: 'NAV-0105',
    title: 'Radar X-Band magnetron & tuning service',
    description: 'Bridge X-band radar losing target echo beyond 6 NM. Technician scheduled for anchorage attendance.',
    category: 'maintenance',
    priority: 'high',
    status: 'in_execution',
    vesselName: 'Othello',
    companyName: 'Othello',
    initialTarget: 'tech',
    authorId: 'captain_9',
    authorName: 'Capt. Othello',
    authorEmail: 'capt.othello@navelo.fleet',
    waitingFor: 'tech',
    lastActorRole: 'owner',
    lastActorName: 'Fleet Owner',
    lastActivityAt: hoursAgo(6),
    lastActivityType: 'quote',
    approvedQuoteId: 'q_105_a',
    quotes: [
      {
        id: 'q_105_a',
        supplier: 'Aegean Navionics',
        amount: 2150,
        currency: 'EUR',
        leadTime: 'Tomorrow 08:00',
        notes: 'Furuno magnetron + attendance launch',
        submittedBy: 'Technical Superintendent',
        submittedAt: hoursAgo(10),
        status: 'approved'
      }
    ],
    createdAt: hoursAgo(26),
    updatedAt: hoursAgo(6)
  },
  {
    id: 'NAV-0106',
    title: 'Engine room bilge pump mechanical seal kit',
    description: 'Seal kit delivered to vessel by service launch. Please confirm installation and test.',
    category: 'spare_parts',
    priority: 'normal',
    status: 'captain_validation',
    vesselName: 'Ledra Express',
    companyName: 'Ledra Express',
    initialTarget: 'owner',
    authorId: 'captain_5',
    authorName: 'Capt. Ledra Express',
    authorEmail: 'capt.ledra.express@navelo.fleet',
    waitingFor: 'captain',
    lastActorRole: 'tech',
    lastActorName: 'Technical Superintendent',
    lastActivityAt: hoursAgo(1),
    lastActivityType: 'status_change',
    createdAt: hoursAgo(40),
    updatedAt: hoursAgo(1)
  },
  {
    id: 'NAV-0107',
    title: 'Crew PPE & mooring gloves restock',
    description: '12 pairs heavy-duty mooring gloves and 4 lifejacket strobe batteries.',
    category: 'provisions',
    priority: 'normal',
    status: 'closed',
    vesselName: 'Ledra Pioneer',
    companyName: 'Ledra Pioneer',
    initialTarget: 'owner',
    authorId: 'captain_8',
    authorName: 'Capt. Ledra Pioneer',
    authorEmail: 'capt.ledra.pioneer@navelo.fleet',
    waitingFor: 'none',
    lastActorRole: 'captain',
    lastActorName: 'Capt. Ledra Pioneer',
    lastActivityAt: hoursAgo(20),
    lastActivityType: 'status_change',
    finalResolvedAt: hoursAgo(20),
    createdAt: hoursAgo(72),
    updatedAt: hoursAgo(20)
  }
];

async function runSeed() {
  console.log(`🚢 Seeding Navelo Firestore database "${databaseId}" in project "${firebaseConfig.projectId}"...`);

  try {
    // 1. Seed Vessels
    for (const vessel of INITIAL_VESSELS) {
      const id = vessel.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await setDoc(doc(db, 'companies', id), {
        id,
        name: vessel,
        createdAt: new Date().toISOString()
      }, { merge: true });
    }
    console.log(`✅ Seeded ${INITIAL_VESSELS.length} vessels into "companies".`);

    // 2. Seed Sample Tickets
    for (const ticket of SEED_TICKETS) {
      await setDoc(doc(db, 'tickets', ticket.id), ticket, { merge: true });
    }
    console.log(`✅ Seeded ${SEED_TICKETS.length} sample requests into "tickets".`);

    // 3. Set Ticket Counter
    await setDoc(doc(db, 'system', 'ticket_counter'), {
      current: 107,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    console.log('✅ Updated "system/ticket_counter" to 107 (next ticket: NAV-0108).');

    process.exit(0);
  } catch (err) {
    console.error('❌ Failed to seed Firestore:', err.message || err);
    if (err?.code === 'permission-denied') {
      console.error('💡 Tip: Firestore rules blocked unauthenticated write. Temporarily allow writes or deploy rules for the "navelo" database.');
    }
    process.exit(1);
  }
}

runSeed();
