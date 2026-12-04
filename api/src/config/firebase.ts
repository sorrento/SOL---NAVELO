import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import dotenv from 'dotenv';

dotenv.config();

let app: admin.app.App;
const projectId = process.env.FIREBASE_PROJECT_ID || 'artbpo';

if (!admin.apps.length) {
  try {
    app = admin.initializeApp({
      projectId
    });
    console.log(`[Firebase Admin] Inicializado para el proyecto: ${projectId}`);
  } catch (err) {
    console.warn('[Firebase Admin] Advertencia en inicialización:', err);
    app = admin.app();
  }
} else {
  app = admin.app();
}

// Conectar a la base de datos 'navelo' (idéntico al frontend)
const databaseId = process.env.FIRESTORE_DATABASE || 'navelo';
export const db = getFirestore(app, databaseId);
export const auth = admin.auth(app);
export const storage = admin.storage(app);
export default admin;

