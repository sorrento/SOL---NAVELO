import {
  collection,
  doc,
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

export const userService = {
  /**
   * Obtiene o sincroniza el perfil del usuario autenticado con Microsoft o Google.
   * Sistema de Whitelist (Pre-alta):
   * 1. Si el usuario ya existe por UID -> devuelve perfil (actualizando foto/nombre si procede).
   * 2. Si existe un registro de pre-alta por EMAIL con status 'approved' -> vincula el UID, toma el nombre de MS y da acceso directo.
   * 3. Si es Administrador / Dev (brain@npr.cl, milenko@halat.cl) -> acceso directo como 'dev'.
   * 4. Si NO está en la lista blanca -> queda registrado como 'rejected' (acceso denegado).
   */
  async syncAuthUser(authUser: {
    uid: string;
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
  }): Promise<UserProfile> {
    const userRef = doc(db, USERS_COLLECTION, authUser.uid);
    const snap = await getDoc(userRef);

    const email = (authUser.email || '').toLowerCase().trim();
    const isDevAdmin = isDevAdminEmail(email);

    // 1. Si ya existe el documento con su UID de Firebase
    if (snap.exists()) {
      let data = snap.data() as UserProfile;
      const updates: Partial<UserProfile> = {};

      // Si estaba rechazado previamente, comprobar si ahora fue autorizado en la Whitelist
      if (data.status === 'rejected') {
        const qEmail = query(collection(db, USERS_COLLECTION), where('email', '==', email));
        const qSnap = await getDocs(qEmail);
        const approvedDoc = qSnap.docs.find(d => d.data().status === 'approved');
        
        if (approvedDoc || isDevAdmin) {
          const preData = approvedDoc?.data() as UserProfile | undefined;
          updates.status = 'approved';
          updates.role = isDevAdmin ? 'dev' : (preData?.role || 'user');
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

      // Si el nombre o avatar vienen de Microsoft/Google y no estaban completos, actualizarlos
      if (authUser.displayName && (!data.name || data.name === 'Usuario' || data.name === 'Usuario no autorizado' || data.name === email.split('@')[0])) {
        updates.name = authUser.displayName;
      }
      if (authUser.photoURL && (!data.avatar || data.avatar === '👤')) {
        updates.avatar = authUser.photoURL;
      }
      if (isDevAdmin && (data.role !== 'dev' || data.status !== 'approved')) {
        updates.role = 'dev';
        updates.status = 'approved';
      }

      if (Object.keys(updates).length > 0) {
        updates.updatedAt = new Date().toISOString();
        await updateDoc(userRef, updates);
        return { ...data, ...updates };
      }
      return data;
    }

    // 2. Buscar si existe en la Whitelist / Pre-alta por EMAIL
    const qEmail = query(collection(db, USERS_COLLECTION), where('email', '==', email));
    const querySnap = await getDocs(qEmail);

    let preRegisteredData: UserProfile | null = null;
    let oldDocIdToDelete: string | null = null;

    if (!querySnap.empty) {
      const foundDoc = querySnap.docs.find(d => d.data().status === 'approved') || querySnap.docs[0];
      preRegisteredData = foundDoc.data() as UserProfile;
      if (foundDoc.id !== authUser.uid) {
        oldDocIdToDelete = foundDoc.id;
      }
    }

    // Si estaba pre-registrado en la Whitelist o es el Dev Admin
    if ((preRegisteredData && preRegisteredData.status === 'approved') || isDevAdmin) {
      const authorizedUser: UserProfile = {
        id: authUser.uid,
        email: email,
        name: authUser.displayName || preRegisteredData?.name || email.split('@')[0] || 'Usuario',
        avatar: authUser.photoURL || preRegisteredData?.avatar || '👤',
        role: isDevAdmin ? 'dev' : (preRegisteredData?.role || 'user'),
        status: 'approved',
        companyName: isDevAdmin ? 'Ticketator Dev' : (preRegisteredData?.companyName || 'One Shipping'),
        department: preRegisteredData?.department || '',
        phone: preRegisteredData?.phone || '',
        createdAt: preRegisteredData?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        approvedAt: preRegisteredData?.approvedAt || new Date().toISOString(),
        approvedBy: preRegisteredData?.approvedBy || DEV_ADMIN_EMAIL
      };

      await setDoc(userRef, authorizedUser);

      // Limpiar el documento temporal de pre-alta si tenía un ID diferente al UID
      if (oldDocIdToDelete) {
        try {
          await deleteDoc(doc(db, USERS_COLLECTION, oldDocIdToDelete));
        } catch (delErr) {
          console.warn('Error eliminando doc temporal de pre-alta:', delErr);
        }
      }

      return authorizedUser;
    }

    // 3. Si NO está en la Whitelist -> Se rechaza automáticamente
    const unauthorizedUser: UserProfile = {
      id: authUser.uid,
      email: email,
      name: authUser.displayName || email.split('@')[0] || 'Usuario no autorizado',
      avatar: authUser.photoURL || '👤',
      role: 'user',
      status: 'rejected',
      companyName: '',
      department: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await setDoc(userRef, unauthorizedUser);
    return unauthorizedUser;
  },

  /**
   * Da de alta previamente (Whitelist) a un usuario por email con su rol y empresa.
   */
  async preRegisterUser(params: {
    email: string;
    role: 'user' | 'dev';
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

    // Si no existía ninguno, crear el registro de pre-alta
    const tempId = `whitelist_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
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
      role?: 'user' | 'dev';
      companyName?: string;
      department?: string;
      approvedBy?: string;
    }
  ) {
    const userRef = doc(db, USERS_COLLECTION, uid);
    await updateDoc(userRef, {
      status: 'approved',
      role: params.role || 'user',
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
  },

  /**
   * Corrige el rol de un usuario a 'user' y actualiza retroactivamente
   * todos sus comentarios en Firestore que hayan quedado guardados con role 'dev'.
   */
  async fixUserCommentsToUserRole(email: string): Promise<number> {
    const cleanEmail = email.toLowerCase().trim();
    let updatedCount = 0;

    // 1. Actualizar el perfil del usuario en la colección users si existe
    try {
      const qUser = query(collection(db, USERS_COLLECTION), where('email', '==', cleanEmail));
      const userSnap = await getDocs(qUser);
      for (const uDoc of userSnap.docs) {
        await updateDoc(doc(db, USERS_COLLECTION, uDoc.id), {
          role: 'user',
          updatedAt: new Date().toISOString()
        });
      }
    } catch (e) {
      console.warn('Error actualizando perfil a rol user:', e);
    }

    // 2. Buscar en todos los tickets los comentarios de este email
    try {
      const ticketsSnap = await getDocs(collection(db, 'tickets'));
      for (const tDoc of ticketsSnap.docs) {
        const commentsRef = collection(db, 'tickets', tDoc.id, 'comments');
        const cSnap = await getDocs(commentsRef);
        for (const cDoc of cSnap.docs) {
          const cData = cDoc.data();
          const authorEmail = (cData.authorEmail || '').toLowerCase().trim();
          const authorName = (cData.authorName || '').toLowerCase().trim();

          // Coincidencia por correo o por nombre conocido si no vino email
          const matches =
            authorEmail === cleanEmail ||
            (cleanEmail === 'boss@npr.cl' && authorName.includes('julio'));

          if (matches && cData.authorRole === 'dev') {
            await updateDoc(doc(db, 'tickets', tDoc.id, 'comments', cDoc.id), {
              authorRole: 'user'
            });
            updatedCount++;
          }
        }

        // Si el ticket tiene como lastActorEmail este usuario o el último comentario es de él, asegurar lastActorRole en el ticket
        const tData = tDoc.data();
        const lastActorEmail = (tData.lastActorEmail || '').toLowerCase().trim();
        const lastActorName = (tData.lastActorName || '').toLowerCase().trim();
        if (lastActorEmail === cleanEmail || (cleanEmail === 'boss@npr.cl' && lastActorName.includes('julio'))) {
          if (tData.lastActorRole !== 'user') {
            await updateDoc(doc(db, 'tickets', tDoc.id), {
              lastActorRole: 'user'
            });
          }
        }
      }
    } catch (err) {
      console.error('Error actualizando comentarios en Firestore:', err);
    }

    return updatedCount;
  }
};
