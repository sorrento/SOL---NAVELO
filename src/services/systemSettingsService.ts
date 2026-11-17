import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  SystemSettings,
  DEFAULT_SYSTEM_SETTINGS
} from '../types/systemConfig';

const SYSTEM_COLLECTION = 'system';
const SETTINGS_DOC_ID = 'settings';

export const systemSettingsService = {
  /**
   * Suscribe en tiempo real a la configuración del sistema (duración máxima de vídeo, etc.)
   */
  subscribeSettings(callback: (settings: SystemSettings) => void) {
    try {
      const docRef = doc(db, SYSTEM_COLLECTION, SETTINGS_DOC_ID);
      return onSnapshot(
        docRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            callback({
              videoMaxDurationSeconds:
                typeof data.videoMaxDurationSeconds === 'number' && data.videoMaxDurationSeconds > 0
                  ? data.videoMaxDurationSeconds
                  : DEFAULT_SYSTEM_SETTINGS.videoMaxDurationSeconds,
              copyPromptPrefix:
                typeof data.copyPromptPrefix === 'string'
                  ? data.copyPromptPrefix
                  : DEFAULT_SYSTEM_SETTINGS.copyPromptPrefix,
              hourlyRateEur:
                typeof data.hourlyRateEur === 'number' && data.hourlyRateEur >= 0
                  ? data.hourlyRateEur
                  : DEFAULT_SYSTEM_SETTINGS.hourlyRateEur,
              updatedAt: data.updatedAt,
              updatedBy: data.updatedBy
            });
          } else {
            callback(DEFAULT_SYSTEM_SETTINGS);
          }
        },
        (err) => {
          console.warn('Error subscribing to system settings:', err);
          callback(DEFAULT_SYSTEM_SETTINGS);
        }
      );
    } catch (e) {
      console.warn('Fallback error subscribing to system settings:', e);
      callback(DEFAULT_SYSTEM_SETTINGS);
      return () => {};
    }
  },

  /**
   * Obtiene la configuración del sistema una única vez
   */
  async getSettings(): Promise<SystemSettings> {
    try {
      const docRef = doc(db, SYSTEM_COLLECTION, SETTINGS_DOC_ID);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        return {
          videoMaxDurationSeconds:
            typeof data.videoMaxDurationSeconds === 'number' && data.videoMaxDurationSeconds > 0
              ? data.videoMaxDurationSeconds
              : DEFAULT_SYSTEM_SETTINGS.videoMaxDurationSeconds,
          copyPromptPrefix:
            typeof data.copyPromptPrefix === 'string'
              ? data.copyPromptPrefix
              : DEFAULT_SYSTEM_SETTINGS.copyPromptPrefix,
          hourlyRateEur:
            typeof data.hourlyRateEur === 'number' && data.hourlyRateEur >= 0
              ? data.hourlyRateEur
              : DEFAULT_SYSTEM_SETTINGS.hourlyRateEur,
          updatedAt: data.updatedAt,
          updatedBy: data.updatedBy
        };
      }
      return DEFAULT_SYSTEM_SETTINGS;
    } catch (e) {
      console.warn('Error reading system settings:', e);
      return DEFAULT_SYSTEM_SETTINGS;
    }
  },

  /**
   * Actualiza la duración máxima de grabación de vídeo (en segundos)
   */
  async updateVideoMaxDuration(
    seconds: number,
    updatedByEmail?: string
  ): Promise<void> {
    const validSeconds = Math.max(10, Math.min(600, Math.round(seconds)));
    const docRef = doc(db, SYSTEM_COLLECTION, SETTINGS_DOC_ID);

    await setDoc(
      docRef,
      {
        videoMaxDurationSeconds: validSeconds,
        updatedAt: new Date().toISOString(),
        updatedBy: updatedByEmail || 'admin'
      },
      { merge: true }
    );
  },

  /**
   * Actualiza las opciones completas de configuración del sistema
   */
  async updateSettings(
    updates: Partial<Pick<SystemSettings, 'videoMaxDurationSeconds' | 'copyPromptPrefix' | 'hourlyRateEur'>>,
    updatedByEmail?: string
  ): Promise<void> {
    const docRef = doc(db, SYSTEM_COLLECTION, SETTINGS_DOC_ID);
    const dataToUpdate: Record<string, any> = {
      updatedAt: new Date().toISOString(),
      updatedBy: updatedByEmail || 'admin'
    };

    if (typeof updates.videoMaxDurationSeconds === 'number') {
      dataToUpdate.videoMaxDurationSeconds = Math.max(10, Math.min(600, Math.round(updates.videoMaxDurationSeconds)));
    }
    if (typeof updates.copyPromptPrefix === 'string') {
      dataToUpdate.copyPromptPrefix = updates.copyPromptPrefix;
    }
    if (typeof updates.hourlyRateEur === 'number' && Number.isFinite(updates.hourlyRateEur)) {
      dataToUpdate.hourlyRateEur = Math.max(0, Math.round(updates.hourlyRateEur * 100) / 100);
    }

    await setDoc(docRef, dataToUpdate, { merge: true });
  }
};
