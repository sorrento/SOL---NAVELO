import {
  collection,
  doc,
  getDocs,
  setDoc,
  onSnapshot,
  query,
  orderBy
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { ProjectNotificationConfig } from '../types/projectNotification';

const COLLECTION_NAME = 'project_notifications';

export const projectNotificationService = {
  /**
   * Subscribe to real-time notification settings for all projects
   */
  subscribeSettings(callback: (settings: Record<string, ProjectNotificationConfig>) => void) {
    try {
      const q = query(collection(db, COLLECTION_NAME));
      return onSnapshot(
        q,
        (snapshot) => {
          const map: Record<string, ProjectNotificationConfig> = {};
          snapshot.docs.forEach((d) => {
            map[d.id] = {
              id: d.id,
              ...(d.data() as Omit<ProjectNotificationConfig, 'id'>)
            };
          });
          callback(map);
        },
        (err) => {
          console.warn('Error subscribing to project_notifications:', err);
          callback({});
        }
      );
    } catch (e) {
      console.warn('Fallback error subscribing project_notifications:', e);
      callback({});
      return () => {};
    }
  },

  /**
   * Fetch all configs once
   */
  async getAllSettings(): Promise<Record<string, ProjectNotificationConfig>> {
    try {
      const snapshot = await getDocs(collection(db, COLLECTION_NAME));
      const map: Record<string, ProjectNotificationConfig> = {};
      snapshot.forEach((d) => {
        map[d.id] = {
          id: d.id,
          ...(d.data() as Omit<ProjectNotificationConfig, 'id'>)
        };
      });
      return map;
    } catch (e) {
      console.warn('Error loading project_notifications:', e);
      return {};
    }
  },

  /**
   * Update CC emails for a specific project / company
   */
  async updateProjectCcEmails(
    companyName: string,
    ccEmails: string[],
    updatedByEmail?: string
  ): Promise<void> {
    const cleanId = companyName.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
    const docRef = doc(db, COLLECTION_NAME, cleanId);

    const payload: ProjectNotificationConfig = {
      id: cleanId,
      companyName: companyName.trim(),
      ccEmails: Array.from(new Set(ccEmails.map((e) => e.toLowerCase().trim()))),
      updatedAt: new Date().toISOString(),
      updatedBy: updatedByEmail || 'system'
    };

    await setDoc(docRef, payload, { merge: true });
  }
};
