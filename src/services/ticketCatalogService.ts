import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ticket } from '../types/ticket';
import { uniqueCompanyNames } from '../utils/companyUtils';
import { getLocalTickets, isFirebaseConnected, saveLocalTickets } from './ticketLocalStore';

export const ticketCatalogService = {
  async getRecentProjects(authorId: string): Promise<string[]> {
    let tickets: Ticket[];

    if (isFirebaseConnected()) {
      try {
        const q = query(
          collection(db, 'tickets'),
          where('authorId', '==', authorId),
          orderBy('createdAt', 'desc'),
          limit(50)
        );
        const snapshot = await getDocs(q);
        tickets = snapshot.docs.map((ticketDoc) => ({
          ...ticketDoc.data(),
          id: ticketDoc.id
        } as Ticket));
      } catch (error) {
        console.error('Error obteniendo proyectos recientes del usuario:', error);
        tickets = getLocalTickets().filter((ticket) => ticket.authorId === authorId);
      }
    } else {
      tickets = getLocalTickets().filter((ticket) => ticket.authorId === authorId);
    }

    const seen = new Set<string>();
    return tickets
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .flatMap((ticket) => {
        const project = ticket.companyName?.trim();
        if (!project || seen.has(project.toLowerCase())) return [];
        seen.add(project.toLowerCase());
        return [project];
      })
      .slice(0, 3);
  },

  async getCompanies(): Promise<string[]> {
    const defaultCompanies = ['ArtBPO', 'Ticketator', 'CRM Comercial', 'Portal Clientes', 'Facturación'];
    const deletedCompanies = new Set<string>();
    try {
      const storedDeleted = JSON.parse(localStorage.getItem('ticketator_deleted_companies') || '[]');
      if (Array.isArray(storedDeleted)) {
        storedDeleted.forEach((d) => {
          if (d) deletedCompanies.add(d.toLowerCase().trim());
        });
      }
    } catch (e) {
      console.warn('Error leyendo ticketator_deleted_companies de localStorage:', e);
    }

    const filterActive = (names: string[]): string[] =>
      names.filter((n) => n && !deletedCompanies.has(n.toLowerCase().trim()));

    if (isFirebaseConnected()) {
      try {
        const q = query(collection(db, 'companies'), orderBy('name', 'asc'));
        const snapshot = await getDocs(q);
        const list: string[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.name) list.push(data.name);
        });
        if (list.length > 0) {
          return uniqueCompanyNames(filterActive([...defaultCompanies, ...list]));
        }
      } catch (e) {
        console.warn('Error obteniendo empresas de Firestore:', e);
      }
    }

    const local = localStorage.getItem('ticketator_companies');
    if (local) {
      try {
        const parsed = JSON.parse(local);
        return uniqueCompanyNames(filterActive([...defaultCompanies, ...parsed]));
      } catch (e) {
      console.warn('Error leyendo ticketator_deleted_companies de localStorage:', e);
    }
    }
    return uniqueCompanyNames(filterActive(defaultCompanies));
  },

  async addCompany(name: string): Promise<void> {
    const cleanName = name.trim();
    if (!cleanName) return;

    if (isFirebaseConnected()) {
      const companyDocId = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await setDoc(doc(db, 'companies', companyDocId), {
        id: companyDocId,
        name: cleanName,
        createdAt: new Date().toISOString()
      }, { merge: true });
    }

    try {
      const storedDeleted: string[] = JSON.parse(localStorage.getItem('ticketator_deleted_companies') || '[]');
      const updatedDeleted = storedDeleted.filter((d) => d.toLowerCase().trim() !== cleanName.toLowerCase());
      localStorage.setItem('ticketator_deleted_companies', JSON.stringify(updatedDeleted));
    } catch (e) {
      console.warn('Error leyendo ticketator_deleted_companies de localStorage:', e);
    }

    const companies = await ticketCatalogService.getCompanies();
    localStorage.setItem('ticketator_companies', JSON.stringify(uniqueCompanyNames([...companies, cleanName])));
  },

  async deleteCompany(name: string, unassignFromTickets: boolean = false): Promise<void> {
    const cleanName = name.trim();
    if (!cleanName) return;
    const norm = cleanName.toLowerCase();

    if (isFirebaseConnected()) {
      const companyDocId = norm.replace(/[^a-z0-9]/g, '_');
      await deleteDoc(doc(db, 'companies', companyDocId));
    }

    try {
      const storedDeleted: string[] = JSON.parse(localStorage.getItem('ticketator_deleted_companies') || '[]');
      if (!storedDeleted.some((d) => d.toLowerCase().trim() === norm)) {
        storedDeleted.push(cleanName);
        localStorage.setItem('ticketator_deleted_companies', JSON.stringify(storedDeleted));
      }
    } catch (e) {
      console.warn('Error leyendo ticketator_deleted_companies de localStorage:', e);
    }

    try {
      const local = localStorage.getItem('ticketator_companies');
      if (local) {
        const parsed: string[] = JSON.parse(local);
        const filtered = parsed.filter((c) => c.toLowerCase().trim() !== norm);
        localStorage.setItem('ticketator_companies', JSON.stringify(filtered));
      }
    } catch (e) {
      console.warn('Error leyendo ticketator_companies de localStorage:', e);
    }

    if (unassignFromTickets) {
      const updatedAt = new Date().toISOString();
      if (isFirebaseConnected()) {
        const ticketsSnap = await getDocs(collection(db, 'tickets'));
        const batch = writeBatch(db);
        let count = 0;
        ticketsSnap.forEach((snap) => {
          const data = snap.data();
          if ((data.companyName || '').toLowerCase().trim() === norm) {
            batch.update(snap.ref, { companyName: null, updatedAt });
            count++;
          }
        });
        if (count > 0) {
          await batch.commit();
        }
      }

      const tickets = getLocalTickets().map((t) => {
        if ((t.companyName || '').toLowerCase().trim() === norm) {
          return { ...t, companyName: undefined, updatedAt };
        }
        return t;
      });
      saveLocalTickets(tickets);
    }
  },

  async getSubSections(projectName: string): Promise<string[]> {
    const cleanProject = projectName.trim();
    if (!cleanProject) return [];

    const norm = cleanProject.toLowerCase();
    const subSet = new Set<string>();

    if (isFirebaseConnected()) {
      try {
        const companyDocId = cleanProject.toLowerCase().replace(/[^a-z0-9]/g, '_');
        const companySnap = await getDoc(doc(db, 'companies', companyDocId));
        if (companySnap.exists()) {
          const data = companySnap.data();
          if (Array.isArray(data?.subSections)) {
            data.subSections.forEach((s: any) => {
              if (typeof s === 'string' && s.trim()) subSet.add(s.trim());
            });
          }
        }
      } catch (e) {
        console.warn('Error obteniendo subsecciones de Firestore company:', e);
      }
    }

    try {
      const localMap = JSON.parse(localStorage.getItem('ticketator_subsections') || '{}');
      if (Array.isArray(localMap[norm])) {
        localMap[norm].forEach((s: string) => {
          if (s && s.trim()) subSet.add(s.trim());
        });
      }
    } catch (e) {
      console.warn('Error leyendo ticketator_deleted_companies de localStorage:', e);
    }

    try {
      let tickets: Ticket[] = [];
      if (isFirebaseConnected()) {
        const snap = await getDocs(query(collection(db, 'tickets'), where('companyName', '==', cleanProject)));
        tickets = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Ticket));
      } else {
        tickets = getLocalTickets();
      }
      tickets.forEach((t) => {
        if ((t.companyName || '').trim().toLowerCase() === norm && t.subSection && t.subSection.trim()) {
          subSet.add(t.subSection.trim());
        }
      });
    } catch (e) {
      console.warn('Error leyendo subsecciones desde tickets:', e);
      getLocalTickets().forEach((t) => {
        if ((t.companyName || '').trim().toLowerCase() === norm && t.subSection && t.subSection.trim()) {
          subSet.add(t.subSection.trim());
        }
      });
    }

    return Array.from(subSet).sort((a, b) => a.localeCompare(b));
  },

  async addSubSection(projectName: string, subSection: string): Promise<void> {
    const cleanProject = projectName.trim();
    const cleanSub = subSection.trim();
    if (!cleanProject || !cleanSub) return;

    const norm = cleanProject.toLowerCase();

    if (isFirebaseConnected()) {
      const companyDocId = cleanProject.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await setDoc(doc(db, 'companies', companyDocId), {
        id: companyDocId,
        name: cleanProject,
        subSections: arrayUnion(cleanSub),
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }

    try {
      const localMap = JSON.parse(localStorage.getItem('ticketator_subsections') || '{}');
      const existing: string[] = Array.isArray(localMap[norm]) ? localMap[norm] : [];
      if (!existing.some((s) => s.toLowerCase() === cleanSub.toLowerCase())) {
        localMap[norm] = [...existing, cleanSub];
        localStorage.setItem('ticketator_subsections', JSON.stringify(localMap));
      }
    } catch (e) {
      console.warn('Error guardando ticketator_subsections en localStorage:', e);
    }

    window.dispatchEvent(new CustomEvent('ticketator_subsections_updated', {
      detail: { projectName: cleanProject, subSection: cleanSub }
    }));
  },

  async deleteSubSection(projectName: string, subSection: string): Promise<void> {
    const cleanProject = projectName.trim();
    const cleanSub = subSection.trim();
    if (!cleanProject || !cleanSub) return;

    const norm = cleanProject.toLowerCase();

    if (isFirebaseConnected()) {
      const companyDocId = cleanProject.toLowerCase().replace(/[^a-z0-9]/g, '_');
      await updateDoc(doc(db, 'companies', companyDocId), {
        subSections: arrayRemove(cleanSub),
        updatedAt: new Date().toISOString()
      });
    }

    try {
      const localMap = JSON.parse(localStorage.getItem('ticketator_subsections') || '{}');
      if (Array.isArray(localMap[norm])) {
        localMap[norm] = localMap[norm].filter((s: string) => s.toLowerCase() !== cleanSub.toLowerCase());
        localStorage.setItem('ticketator_subsections', JSON.stringify(localMap));
      }
    } catch (e) {
      console.warn('Error eliminando subsección en localStorage:', e);
    }

    window.dispatchEvent(new CustomEvent('ticketator_subsections_updated', {
      detail: { projectName: cleanProject, subSection: cleanSub, deleted: true }
    }));
  }
};
