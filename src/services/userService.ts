import {
  collection,
  doc,
  DocumentReference,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { UserProfile, DEV_ADMIN_EMAIL, isDevAdminEmail } from '../types/user';

const USERS_COLLECTION = 'users';

interface AuthUserInput {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

async function syncExistingUserDoc(
  userRef: DocumentReference,
  data: UserProfile,
  authUser: AuthUserInput,
  email: string,
  isDevAdmin: boolean
): Promise<UserProfile> {
  const updates: Partial<UserProfile> = {};

  if (data.status === 'rejected') {
    const qEmail = query(collection(db, USERS_COLLECTION), where('email', '==', email));
    const qSnap = await getDocs(qEmail);
    const approvedDoc = qSnap.docs.find((d) => d.data().status === 'approved');

    if (approvedDoc || isDevAdmin) {
      const preData = approvedDoc?.data() as UserProfile | undefined;
      updates.status = 'approved';
      updates.role = isDevAdmin ? 'tech' : (preData?.role || 'captain');
      updates.companyName = isDevAdmin ? 'Ticketator Dev' : (preData?.companyName || data.companyName || 'One Shipping');
      updates.department = preData?.department || data.department || '';
      updates.approvedAt = new Date().toISOString();
      updates.approvedBy = DEV_ADMIN_EMAIL;

      if (approvedDoc && approvedDoc.id !== authUser.uid) {
        try {
          await deleteDoc(doc(db, USERS_COLLECTION, approvedDoc.id));
        } catch (e) {
          console.warn('Error limpiando doc temporal de whitelist:', e);
        }
      }
    }
  }

  const hasPlaceholderName =
    !data.name || data.name === 'Usuario' || data.name === 'Usuario no autorizado' || data.name === email.split('@')[0];
  if (authUser.displayName && hasPlaceholderName) {
    updates.name = authUser.displayName;
  }
  if (authUser.photoURL && (!data.avatar || data.avatar === '👤')) {
    updates.avatar = authUser.photoURL;
  }
  if (isDevAdmin && (data.role !== 'tech' || data.status !== 'approved')) {
    updates.role = 'tech';
    updates.status = 'approved';
  }

  if (Object.keys(updates).length === 0) return data;

  updates.updatedAt = new Date().toISOString();
  await updateDoc(userRef, updates);
  return { ...data, ...updates };
}

async function registerUserFromWhitelistOrReject(
  userRef: DocumentReference,
  authUser: AuthUserInput,
  email: string,
  isDevAdmin: boolean
): Promise<UserProfile> {
  const qEmail = query(collection(db, USERS_COLLECTION), where('email', '==', email));
  const querySnap = await getDocs(qEmail);

  let preRegisteredData: UserProfile | null = null;
  let oldDocIdToDelete: string | null = null;

  if (!querySnap.empty) {
    const foundDoc = querySnap.docs.find((d) => d.data().status === 'approved') || querySnap.docs[0];
    preRegisteredData = foundDoc.data() as UserProfile;
    if (foundDoc.id !== authUser.uid) {
      oldDocIdToDelete = foundDoc.id;
    }
  }

  if ((preRegisteredData && preRegisteredData.status === 'approved') || isDevAdmin) {
    const now = new Date().toISOString();
    const authorizedUser: UserProfile = {
      id: authUser.uid,
      email,
      name: authUser.displayName || preRegisteredData?.name || email.split('@')[0] || 'Usuario',
      avatar: authUser.photoURL || preRegisteredData?.avatar || '👤',
      role: isDevAdmin ? 'tech' : (preRegisteredData?.role || 'captain'),
      status: 'approved',
      companyName: isDevAdmin ? 'Ticketator Dev' : (preRegisteredData?.companyName || 'One Shipping'),
      department: preRegisteredData?.department || '',
      phone: preRegisteredData?.phone || '',
      createdAt: preRegisteredData?.createdAt || now,
      updatedAt: now,
      approvedAt: preRegisteredData?.approvedAt || now,
      approvedBy: preRegisteredData?.approvedBy || DEV_ADMIN_EMAIL
    };

    await setDoc(userRef, authorizedUser);

    if (oldDocIdToDelete) {
      try {
        await deleteDoc(doc(db, USERS_COLLECTION, oldDocIdToDelete));
      } catch (delErr) {
        console.warn('Error eliminando doc temporal de pre-alta:', delErr);
      }
    }

    return authorizedUser;
  }

  const now = new Date().toISOString();
  const unauthorizedUser: UserProfile = {
    id: authUser.uid,
    email,
    name: authUser.displayName || email.split('@')[0] || 'Usuario no autorizado',
    avatar: authUser.photoURL || '👤',
    role: 'captain',
    status: 'rejected',
    companyName: '',
    department: '',
    createdAt: now,
    updatedAt: now
  };

  await setDoc(userRef, unauthorizedUser);
  return unauthorizedUser;
}

export const userService = {
  /**
   * Obtiene o sincroniza el perfil del usuario autenticado con Microsoft o Google.
   * Sistema de Whitelist (Pre-alta):
   * 1. Si el usuario ya existe por UID -> devuelve perfil (actualizando foto/nombre si procede).
   * 2. Si existe un registro de pre-alta por EMAIL con status 'approved' -> vincula el UID, toma el nombre de MS y da acceso directo.
   * 3. Si es Administrador / Dev (brain@npr.cl, milenko@halat.cl) -> acceso directo como 'dev'.
   * 4. Si NO está en la lista blanca -> queda registrado como 'rejected' (acceso denegado).
   */
  async syncAuthUser(authUser: AuthUserInput): Promise<UserProfile> {
    const userRef = doc(db, USERS_COLLECTION, authUser.uid);
    const snap = await getDoc(userRef);
    const email = (authUser.email || '').toLowerCase().trim();
    const isDevAdmin = isDevAdminEmail(email);

    if (snap.exists()) {
      return syncExistingUserDoc(userRef, snap.data() as UserProfile, authUser, email, isDevAdmin);
    }

    return registerUserFromWhitelistOrReject(userRef, authUser, email, isDevAdmin);
  },

  /**
   * Da de alta previamente (Whitelist) a un usuario por email con su rol y empresa.
   */
  async preRegisterUser(params: {
    email: string;
    role: 'captain' | 'owner' | 'tech';
    companyName: string;
    department?: string;
  }): Promise<void> {
    const cleanEmail = params.email.toLowerCase().trim();

    // Si ya existe algún documento con este email (incluso con UID previo o en rechazados), actualizarlo a 'approved'
    const qEmail = query(collection(db, USERS_COLLECTION), where('email', '==', cleanEmail));
    const querySnap = await getDocs(qEmail);

    if (!querySnap.empty) {
      for (const docSnap of querySnap.docs) {
        await updateDoc(doc(db, USERS_COLLECTION, docSnap.id), {
          status: 'approved',
          role: params.role,
          companyName: params.companyName || 'One Shipping',
          department: params.department || '',
          approvedAt: new Date().toISOString(),
          approvedBy: DEV_ADMIN_EMAIL,
          updatedAt: new Date().toISOString()
        });
      }
      return;
    }

    // Si no existía ninguno, crear el registro de pre-alta usando el email como ID para que firestore.rules pueda validarlo
    const tempId = cleanEmail;
    const userRef = doc(db, USERS_COLLECTION, tempId);

    const newUser: UserProfile = {
      id: tempId,
      email: cleanEmail,
      name: cleanEmail.split('@')[0],
      avatar: '👤',
      role: params.role,
      status: 'approved',
      companyName: params.companyName || 'One Shipping',
      department: params.department || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
      approvedBy: DEV_ADMIN_EMAIL
    };

    await setDoc(userRef, newUser);
  },

  /**
   * Suscribe en tiempo real a los cambios del perfil del usuario logueado.
   */
  subscribeUserProfile(uid: string, onUpdate: (user: UserProfile | null) => void) {
    const userRef = doc(db, USERS_COLLECTION, uid);
    return onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          onUpdate(snap.data() as UserProfile);
        } else {
          onUpdate(null);
        }
      },
      (error) => {
        console.error('Error suscribiendo al perfil de usuario:', error);
      }
    );
  },

  /**
   * Suscribe en tiempo real a la lista completa de usuarios (para el Dev).
   */
  subscribeAllUsers(onUpdate: (users: UserProfile[]) => void) {
    const usersCol = collection(db, USERS_COLLECTION);
    const q = query(usersCol, orderBy('createdAt', 'desc'));

    return onSnapshot(
      q,
      (snapshot) => {
        const users = snapshot.docs.map((docSnap) => docSnap.data() as UserProfile);
        onUpdate(users);
      },
      (error) => {
        console.error('Error suscribiendo a la colección de usuarios:', error);
      }
    );
  },

  /**
   * Aprueba a un usuario pendiente, asignándole empresa y opcionalmente rol.
   */
  async approveUser(
    uid: string,
    params: {
      role?: 'captain' | 'owner' | 'tech';
      companyName?: string;
      department?: string;
      approvedBy?: string;
    }
  ) {
    const userRef = doc(db, USERS_COLLECTION, uid);
    await updateDoc(userRef, {
      status: 'approved',
      role: params.role || 'captain',
      companyName: params.companyName || '',
      department: params.department || '',
      approvedAt: new Date().toISOString(),
      approvedBy: params.approvedBy || DEV_ADMIN_EMAIL,
      updatedAt: new Date().toISOString()
    });
  },

  /**
   * Rechaza o revoca el acceso de un usuario.
   */
  async rejectUser(uid: string) {
    const userRef = doc(db, USERS_COLLECTION, uid);
    await updateDoc(userRef, {
      status: 'rejected',
      updatedAt: new Date().toISOString()
    });
  },

  /**
   * Actualiza los datos de un usuario (empresa, rol, departamento, etc.).
   */
  async updateUserProfile(uid: string, partial: Partial<UserProfile>) {
    const userRef = doc(db, USERS_COLLECTION, uid);
    await updateDoc(userRef, {
      ...partial,
      updatedAt: new Date().toISOString()
    });
  }
};
