import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

const app = admin.initializeApp();
export const db = getFirestore(app, 'ticketator');
export { admin };
