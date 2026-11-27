import { Questionnaire, QuestionnaireQuestion } from '../../types/questionnaire';

export interface PhaseGroup {
  phaseName: string;
  categories: {
    categoryName: string;
    total: number;
    answered: number;
    isComplete: boolean;
  }[];
  total: number;
  answered: number;
}

export function groupQuestionnairePhases(questionnaire: Questionnaire | null): {
  phases: PhaseGroup[];
  allCategories: string[];
  orderedQuestions: QuestionnaireQuestion[];
} {
  if (!questionnaire || !questionnaire.questions) {
    return { phases: [], allCategories: [], orderedQuestions: [] };
  }

  const hasExplicitPhases = questionnaire.questions.some((q) => !!(q.module || q.phase));
  const phaseOrder: string[] = [];
  const phaseToCategoriesMap = new Map<string, string[]>();

  questionnaire.questions.forEach((q) => {
    const cat = q.category || 'General';
    const phase = q.module || q.phase || (hasExplicitPhases ? 'Otras Secciones' : 'Alcance & Especificación');

    if (!phaseOrder.includes(phase)) {
      phaseOrder.push(phase);
      phaseToCategoriesMap.set(phase, []);
    }

    const catsInPhase = phaseToCategoriesMap.get(phase)!;
    if (!catsInPhase.includes(cat)) {
      catsInPhase.push(cat);
    }
  });

  const canonicalCategories: string[] = [];
  phaseOrder.forEach((phase) => {
    const cats = phaseToCategoriesMap.get(phase) || [];
    cats.forEach((cat) => {
      if (!canonicalCategories.includes(cat)) {
        canonicalCategories.push(cat);
      }
    });
  });

  const canonicalQuestions = [...questionnaire.questions].sort((a, b) => {
    const idxA = canonicalCategories.indexOf(a.category || 'General');
    const idxB = canonicalCategories.indexOf(b.category || 'General');
    return idxA - idxB;
  });

  const phasesList: PhaseGroup[] = phaseOrder.map((phase) => {
    const catsInThisPhase = phaseToCategoriesMap.get(phase) || [];
    const phaseCategories = catsInThisPhase.map((cat) => {
      const catQuestions = canonicalQuestions.filter((q) => (q.category || 'General') === cat);
      const answered = catQuestions.filter((q) => {
        const ans = questionnaire.answers?.[String(q.id)];
        return ans && ((ans.selectedOptionIndex !== undefined && ans.selectedOptionIndex !== null) || !!ans.customText);
      }).length;

      return {
        categoryName: cat,
        total: catQuestions.length,
        answered,
        isComplete: catQuestions.length > 0 && answered === catQuestions.length
      };
    });

    return {
      phaseName: phase,
      categories: phaseCategories,
      total: phaseCategories.reduce((acc, c) => acc + c.total, 0),
      answered: phaseCategories.reduce((acc, c) => acc + c.answered, 0)
    };
  });

  return {
    phases: phasesList,
    allCategories: canonicalCategories,
    orderedQuestions: canonicalQuestions
  };
}
