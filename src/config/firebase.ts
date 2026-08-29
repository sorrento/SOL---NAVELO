// Configuración de Firebase Client SDK para proyecto 'artbpo' y recursos 'ticketator'
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDemoTicketatorKey1234567890",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "artbpo.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "artbpo",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "ticketator",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:ticketatorapp"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Conexión explícita a la base de datos 'ticketator' en Firestore
export const db = getFirestore(app, 'ticketator');

// Conexión explícita al bucket 'ticketator' (o gs://ticketator)
export const storage = getStorage(app, 'gs://ticketator');

export default app;
