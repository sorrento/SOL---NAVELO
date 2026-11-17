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
  orderBy,
  where,
  serverTimestamp
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../config/firebase';
import {
  Questionnaire,
  QuestionAnswer,
  QuestionnaireAttachment,
  QuestionnaireImportJson,
  QuestionnaireQuestion
} from '../types/questionnaire';

const COLLECTION_NAME = 'questionnaires';

function generateToken(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let token = '';
  for (let i = 0; i < 16; i++) {
    if (i > 0 && i % 4 === 0) token += '-';
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

export const questionnaireService = {
  /**
   * Suscribirse a todos los cuestionarios (para administradores / devs)
   */
  subscribeQuestionnaires(callback: (questionnaires: Questionnaire[]) => void): () => void {
    const q = query(collection(db, COLLECTION_NAME), orderBy('updatedAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: Questionnaire[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Questionnaire);
        });
        callback(list);
      },
      (error) => {
        console.error('Error suscribiendo cuestionarios:', error);
        callback([]);
      }
    );
  },

  /**
   * Obtener cuestionario por ID
   */
  async getQuestionnaireById(id: string): Promise<Questionnaire | null> {
    try {
      const snap = await getDoc(doc(db, COLLECTION_NAME, id));
      if (!snap.exists()) return null;
      return { id: snap.id, ...snap.data() } as Questionnaire;
    } catch (error) {
      console.error('Error al obtener cuestionario:', error);
      return null;
    }
  },

  /**
   * Obtener cuestionario por Token público (usado por la vista del cliente)
   */
  async getQuestionnaireByToken(token: string): Promise<Questionnaire | null> {
    try {
      const q = query(collection(db, COLLECTION_NAME), where('token', '==', token));
      const snap = await getDocs(q);
      if (snap.empty) return null;
      const firstDoc = snap.docs[0];
      return { id: firstDoc.id, ...firstDoc.data() } as Questionnaire;
    } catch (error) {
      console.error('Error buscando cuestionario por token:', error);
      return null;
    }
  },

  /**
   * Suscribirse en tiempo real a un cuestionario por Token público
   */
  subscribeByToken(token: string, callback: (q: Questionnaire | null) => void): () => void {
    const q = query(collection(db, COLLECTION_NAME), where('token', '==', token));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          callback(null);
          return;
        }
        const firstDoc = snapshot.docs[0];
        callback({ id: firstDoc.id, ...firstDoc.data() } as Questionnaire);
      },
      (error) => {
        console.error('Error suscribiendo cuestionario por token:', error);
        callback(null);
      }
    );
  },

  /**
   * Crear un nuevo cuestionario desde datos estructurados / JSON
   */
  async createQuestionnaire(params: {
    title: string;
    company: string;
    description?: string;
    questions: QuestionnaireQuestion[];
    user?: { uid: string; email: string; name?: string };
  }): Promise<Questionnaire> {
    const docRef = doc(collection(db, COLLECTION_NAME));
    const token = generateToken();
    const now = new Date().toISOString();

    const newQuestionnaire: Questionnaire = {
      id: docRef.id,
      token,
      title: params.title.trim() || 'Definición de Producto',
      company: params.company.trim() || 'General',
      description: params.description?.trim() || '',
      status: 'published',
      questions: params.questions,
      answers: {},
      createdAt: now,
      updatedAt: now,
      lastActivityAt: now,
      createdBy: params.user
    };

    await setDoc(docRef, newQuestionnaire);
    return newQuestionnaire;
  },

  /**
   * Parsear e importar un JSON (soporta tanto un array directo como un objeto con preguntas)
   */
  parseImportJson(rawJson: string): QuestionnaireImportJson {
    const parsed = JSON.parse(rawJson);

    // Caso 1: Array directo de preguntas (como preguntas.json de SAMU - DUDAS)
    if (Array.isArray(parsed)) {
      return {
        title: 'Cuestionario de Requisitos',
        company: '',
        questions: parsed.map((item, index) => ({
          id: item.id || `q_${index + 1}`,
          ...(item.module ? { module: item.module } : {}),
          ...(item.phase ? { phase: item.phase } : {}),
          category: item.category || 'General',
          question: item.question || item.title || '',
          allowCustom: true,
          options: Array.isArray(item.options)
            ? item.options.map((opt: any) => ({
                title: typeof opt === 'string' ? opt : opt.title || '',
                description: opt.description || '',
                recommended: !!opt.recommended
              }))
            : []
        }))
      };
    }

    // Caso 2: Objeto estructurado
    if (parsed && typeof parsed === 'object') {
      const questionsArray = Array.isArray(parsed.questions) ? parsed.questions : [];
      return {
        title: parsed.title || 'Cuestionario de Requisitos',
        company: parsed.company || '',
        description: parsed.description || '',
        questions: questionsArray.map((item: any, index: number) => ({
          id: item.id || `q_${index + 1}`,
          ...(item.module ? { module: item.module } : {}),
          ...(item.phase ? { phase: item.phase } : {}),
          category: item.category || 'General',
          question: item.question || item.title || '',
          allowCustom: item.allowCustom !== false,
          options: Array.isArray(item.options)
            ? item.options.map((opt: any) => ({
                title: typeof opt === 'string' ? opt : opt.title || '',
                description: opt.description || '',
                recommended: !!opt.recommended
              }))
            : []
        }))
      };
    }

    throw new Error('Formato JSON no reconocido. Debe ser un array o un objeto con preguntas.');
  },

  /**
   * Guardar o actualizar la respuesta de una pregunta por parte del cliente
   */
  async saveAnswer(
    questionnaireId: string,
    questionId: string | number,
    answer: Partial<QuestionAnswer>
  ): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, questionnaireId);
    const now = new Date().toISOString();

    const qKey = String(questionId);
    const updatePayload: Record<string, any> = {
      [`answers.${qKey}.selectedOptionIndex`]: answer.selectedOptionIndex !== undefined ? answer.selectedOptionIndex : null,
      [`answers.${qKey}.customText`]: answer.customText ?? '',
      [`answers.${qKey}.clarification`]: answer.clarification ?? '',
      [`answers.${qKey}.answeredAt`]: now,
      updatedAt: now,
      lastActivityAt: now
    };

    if (answer.selectedOptionIndices !== undefined) {
      updatePayload[`answers.${qKey}.selectedOptionIndices`] = answer.selectedOptionIndices;
    }

    if (answer.attachments !== undefined) {
      updatePayload[`answers.${qKey}.attachments`] = answer.attachments;
    }

    await updateDoc(docRef, updatePayload);
  },

  /**
   * Subir archivo o captura de una pregunta
   */
  async uploadAttachment(
    questionnaireToken: string,
    questionId: string | number,
    file: Blob | File,
    originalFileName?: string
  ): Promise<QuestionnaireAttachment> {
    const ext = originalFileName ? originalFileName.split('.').pop() || 'png' : 'png';
    const fileName = originalFileName || `attachment_${Date.now()}.${ext}`;
    const storagePath = `questionnaires/${questionnaireToken}/${questionId}/${Date.now()}_${fileName}`;
    const storageRef = ref(storage, storagePath);

    const snapshot = await uploadBytes(storageRef, file);
    const url = await getDownloadURL(snapshot.ref);

    return {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      name: fileName,
      url,
      storagePath,
      size: file.size,
      type: file.type,
      createdAt: new Date().toISOString()
    };
  },

  /**
   * Marcar cuestionario como completado por el cliente
   */
  async markAsCompleted(questionnaireId: string): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, questionnaireId);
    const now = new Date().toISOString();
    await updateDoc(docRef, {
      status: 'completed',
      completedAt: now,
      updatedAt: now
    });
  },

  /**
   * Eliminar un cuestionario
   */
  async deleteQuestionnaire(questionnaireId: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION_NAME, questionnaireId));
  },

  /**
   * Generar texto en formato Markdown para copiar directamente al prompt de la IA
   */
  exportAnswersToMarkdown(q: Questionnaire): string {
    const lines: string[] = [];
    lines.push(`# Respuestas de Definición: ${q.title}`);
    lines.push(`**Empresa / Cliente:** ${q.company}`);
    lines.push(`**Fecha de actualización:** ${new Date(q.updatedAt).toLocaleDateString()}`);
    lines.push('');

    // Agrupar por categoría
    const categories = Array.from(new Set(q.questions.map((item) => item.category)));

    for (const cat of categories) {
      lines.push(`## ${cat}`);
      const catQuestions = q.questions.filter((item) => item.category === cat);

      for (const item of catQuestions) {
        const qId = String(item.id);
        const ans = q.answers?.[qId];
        const globalNum = q.questions.indexOf(item) + 1;
        lines.push(`### [Pregunta ${globalNum}/${q.questions.length}] ${item.question}`);

        if (!ans || (ans.selectedOptionIndex === null && !ans.customText && !ans.clarification)) {
          lines.push(`*Sin respuesta aún*`);
        } else {
          const multiIndices =
            ans.selectedOptionIndices && ans.selectedOptionIndices.length > 0
              ? ans.selectedOptionIndices
              : typeof ans.selectedOptionIndex === 'number'
              ? [ans.selectedOptionIndex]
              : [];

          if (multiIndices.length > 0) {
            for (const optIdx of multiIndices) {
              const opt = item.options[optIdx];
              if (opt) {
                lines.push(`- **Opción elegida:** ${opt.title}`);
                if (opt.description) {
                  lines.push(`  *Detalle:* ${opt.description}`);
                }
              }
            }
          }
          if (ans.selectedOptionIndex === 'custom' || (ans.customText && ans.customText.trim())) {
            lines.push(`- **Opción elegida:** [Personalizada] ${ans.customText || 'N/A'}`);
          }

          if (ans.clarification && ans.clarification.trim()) {
            lines.push(`- **Aclaración / Notas del cliente:** ${ans.clarification.trim()}`);
          }

          if (ans.attachments && ans.attachments.length > 0) {
            lines.push(`- **Archivos / Capturas adjuntas:**`);
            for (const att of ans.attachments) {
              lines.push(`  - [${att.name}](${att.url})`);
            }
          }
        }
        lines.push('');
      }
    }

    return lines.join('\n');
  },

  /**
   * Generar el prompt para la IA que convierte un Markdown de dudas en JSON estructurado
   */
  getAiGeneratorPrompt(): string {
    return `Actúa como un analista funcional y consultor de producto experto.
A continuación te proporciono un documento o listado de dudas sobre un proyecto.

Tu tarea es transformar cada duda en un cuestionario estructurado en formato JSON estricto, pensado para que lo responda el cliente / equipo de negocio (personas NO técnicas) para aclarar sus necesidades y forma de trabajar.

REGLAS OBLIGATORIAS:
1. ESTRUCTURA EN DOS NIVELES (Módulo y Categoría):
   - "module": Agrupa el proyecto en módulos o áreas funcionales macro.
   - "category": Clasifica cada pregunta en una sección concreta dentro de ese módulo.
2. Para cada duda, formula de 2 a 4 opciones de respuesta claras, prácticas y realistas desde el punto de vista operativo y de negocio (aunque hayas analizado el proyecto para saber qué es viable, exprésalo siempre en términos de negocio, nunca de código).
3. Cada opción debe tener:
   - "title": Título corto, claro y comprensible para alguien de negocio.
   - "description": Explicación detallada pero en lenguaje cotidiano y de negocio: cómo funcionaría en el día a día del usuario, qué ventajas operativas aporta y qué limitaciones o esfuerzo manual implica. PROHIBIDO usar jerga técnica de programación (no menciones librerías, paquetes, protocolos, RFCs, APIs internas, nombres de tablas, "parsing", "fallback", etc.).
   - "recommended": Pon 'true' exactamente en UNA de las opciones (la que ofrezca el mejor equilibrio entre comodidad para el usuario, fiabilidad del proceso y operativa diaria). En las demás pon 'false' o no lo incluyas.
4. "allowCustom": Pon 'true' para permitir que el cliente pueda escribir una alternativa propia si ninguna le convence.
5. FORMATO MARKDOWN PARA CLARIDAD: Puedes usar Markdown (como **negritas** para resaltar conceptos clave, listas con viñetas en las explicaciones o \`comillas invertidas\` para nombres de archivos/estados visibles al usuario) tanto en "question", como en "title" y "description" de las opciones, siempre que ayude a leerlo más rápido y claro.
6. GUARDA EL RESULTADO DIRECTAMENTE EN UN ARCHIVO descargable llamado "cuestionario_dudas.json" o "dudas_proyecto.json". No hace falta que muestres todo el bloque de código en el chat.
7. El contenido del archivo debe ser ÚNICAMENTE JSON válido bajo la estructura especificada, sin texto adicional que rompa el parseo.
8. Las preguntas que vienen en el documento de origen no las resumas ni modifiques (como máximo puedes añadir formato Markdown ligero si mejora su lectura).

FORMATO JSON ESPERADO:
{
  "title": "Cuestionario de Dudas y Especificación",
  "questions": [
    {
      "id": 1,
      "module": "Acceso y Usuarios",
      "category": "Inicio de sesión",
      "question": "¿Cómo prefieren que accedan los usuarios a la plataforma?",
      "allowCustom": true,
      "options": [
        {
          "title": "Correo y contraseña habitual o cuenta de Google",
          "description": "Es la forma más **rápida y familiar** para la mayoría de personas: pueden entrar con su cuenta de Google en un clic o crear su propia contraseña. Reduce consultas de soporte por olvidos.",
          "recommended": true
        },
        {
          "title": "Enlace directo por correo (sin contraseña)",
          "description": "Cada vez que alguien quiera entrar recibe un enlace temporal en su bandeja de entrada. Evita tener que recordar contraseñas, aunque requiere abrir el correo en cada acceso."
        },
        {
          "title": "Acceso con el usuario corporativo de la empresa",
          "description": "Los empleados entran usando exactamente las mismas credenciales que utilizan para su correo o red interna de la empresa, centralizando las altas y bajas."
        }
      ]
    }
  ]
}

AQUÍ ESTÁ EL DOCUMENTO / MD CON LAS DUDAS:
`;
  }
};

