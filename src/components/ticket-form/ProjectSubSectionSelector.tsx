import React from 'react';
import { Building2, Layers, Plus, X } from 'lucide-react';

interface ProjectSubSectionSelectorProps {
  selectedProject: string;
  setSelectedProject: (project: string | ((prev: string) => string)) => void;
  recentProjects: string[];
  projectOptions: string[];
  projectsLoading: boolean;
  showNewProjectInput: boolean;
  setShowNewProjectInput: (show: boolean) => void;
  newProjectName: string;
  setNewProjectName: (name: string) => void;
  addNewProject: () => void;
  selectedSubSection: string;
  setSelectedSubSection: (sub: string | ((prev: string) => string)) => void;
  subSectionOptions: string[];
  subSectionsLoading: boolean;
  showNewSubSectionInput: boolean;
  setShowNewSubSectionInput: (show: boolean) => void;
  newSubSectionName: string;
  setNewSubSectionName: (name: string) => void;
  addNewSubSection: () => void;
}

export const ProjectSubSectionSelector: React.FC<ProjectSubSectionSelectorProps> = ({
  selectedProject,
  setSelectedProject,
  recentProjects,
  projectOptions,
  projectsLoading,
  showNewProjectInput,
  setShowNewProjectInput,
  newProjectName,
  setNewProjectName,
  addNewProject,
  selectedSubSection,
  setSelectedSubSection,
  subSectionOptions,
  subSectionsLoading,
  showNewSubSectionInput,
  setShowNewSubSectionInput,
  newSubSectionName,
  setNewSubSectionName,
  addNewSubSection
}) => {
  const otherProjectOptions = projectOptions.filter((project) =>
    !recentProjects.some((recent) => recent.toLocaleLowerCase() === project.toLocaleLowerCase())
  );

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem',
      padding: '0.6rem 0.75rem',
      border: '1px solid #e2e8f0',
      borderRadius: '10px',
      backgroundColor: '#f8fafc'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Building2 size={15} color="#0284c7" /> Proyecto:
        </label>
      </div>

      {/* Burbujas de proyectos + selector compacto "Otro / +" */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem' }}>
        {recentProjects.map((project) => {
          const isSelected = selectedProject.toLocaleLowerCase() === project.toLocaleLowerCase();
          return (
            <button
              key={project}
              type="button"
              disabled={projectsLoading}
              aria-pressed={isSelected}
              onClick={() => setSelectedProject(isSelected ? '' : project)}
              style={{
                border: `1px solid ${isSelected ? '#0284c7' : '#cbd5e1'}`,
                borderRadius: '999px',
                padding: '0.28rem 0.65rem',
                backgroundColor: isSelected ? '#e0f2fe' : '#fff',
                color: isSelected ? '#0369a1' : '#475569',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: projectsLoading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {project}
            </button>
          );
        })}

        {/* Si el proyecto seleccionado proviene de "Otro", mostrarlo también como burbuja seleccionada */}
        {selectedProject && !recentProjects.some((p) => p.toLocaleLowerCase() === selectedProject.toLocaleLowerCase()) && (
          <button
            type="button"
            aria-pressed={true}
            onClick={() => setSelectedProject('')}
            style={{
              border: '1px solid #0284c7',
              borderRadius: '999px',
              padding: '0.28rem 0.65rem',
              backgroundColor: '#e0f2fe',
              color: '#0369a1',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem'
            }}
          >
            {selectedProject}
            <X size={12} />
          </button>
        )}

        {/* Menú desplegable compacto "Otro..." con opciones y opción "+" */}
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <select
            aria-label="Otro proyecto o añadir nuevo"
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__NEW_PROJECT__') {
                setShowNewProjectInput(true);
              } else if (val) {
                setSelectedProject(val);
              }
            }}
            disabled={projectsLoading}
            style={{
              appearance: 'none',
              WebkitAppearance: 'none',
              border: '1px dashed #94a3b8',
              borderRadius: '999px',
              padding: '0.28rem 0.65rem',
              backgroundColor: '#ffffff',
              color: '#64748b',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: projectsLoading ? 'not-allowed' : 'pointer',
              outline: 'none',
              textAlign: 'center'
            }}
          >
            <option value="" disabled hidden>
              Otro... ▾
            </option>
            {otherProjectOptions.map((project) => (
              <option key={project} value={project}>
                {project}
              </option>
            ))}
            <option value="__NEW_PROJECT__">➕ + Nuevo proyecto...</option>
          </select>
        </div>
      </div>

      {/* Input inline si el usuario eligió crear nuevo proyecto */}
      {showNewProjectInput && (
        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.1rem', alignItems: 'center' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Nombre del nuevo proyecto"
            value={newProjectName}
            onChange={(event) => setNewProjectName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addNewProject();
              } else if (event.key === 'Escape') {
                setShowNewProjectInput(false);
              }
            }}
            autoFocus
            style={{ fontSize: '0.78rem', padding: '0.3rem 0.55rem' }}
          />
          <button
            type="button"
            onClick={addNewProject}
            disabled={!newProjectName.trim()}
            className="btn btn-primary"
            style={{ whiteSpace: 'nowrap', padding: '0.3rem 0.65rem', fontSize: '0.75rem' }}
          >
            Añadir
          </button>
          <button
            type="button"
            onClick={() => {
              setShowNewProjectInput(false);
              setNewProjectName('');
            }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px' }}
            title="Cancelar"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Subsección vinculada (sólo aparece si hay un proyecto elegido) */}
      {selectedProject && (
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.35rem',
          paddingTop: '0.4rem',
          borderTop: '1px solid #e2e8f0',
          marginTop: '0.1rem'
        }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0f766e', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginRight: '0.2rem' }}>
            <Layers size={13} color="#0d9488" /> Subsección:
          </span>

          {/* Burbujas de subsecciones existentes */}
          {subSectionOptions.map((sub) => {
            const isSelected = selectedSubSection.toLocaleLowerCase() === sub.toLocaleLowerCase();
            return (
              <button
                key={sub}
                type="button"
                disabled={subSectionsLoading}
                aria-pressed={isSelected}
                onClick={() => setSelectedSubSection(isSelected ? '' : sub)}
                style={{
                  border: `1px solid ${isSelected ? '#0d9488' : '#cbd5e1'}`,
                  borderRadius: '999px',
                  padding: '0.24rem 0.6rem',
                  backgroundColor: isSelected ? '#ccfbf1' : '#ffffff',
                  color: isSelected ? '#0f766e' : '#475569',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  cursor: subSectionsLoading ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {sub}
              </button>
            );
          })}

          {/* Si no se está mostrando el input de nueva subsección, mostrar el botón sutil "+ subsección" */}
          {!showNewSubSectionInput && (
            <button
              type="button"
              onClick={() => setShowNewSubSectionInput(true)}
              disabled={subSectionsLoading}
              style={{
                border: '1px dashed #99f6e4',
                borderRadius: '999px',
                padding: '0.24rem 0.55rem',
                backgroundColor: '#f0fdfa',
                color: '#0d9488',
                fontSize: '0.72rem',
                fontWeight: 600,
                cursor: subSectionsLoading ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.2rem'
              }}
            >
              <Plus size={11} /> {subSectionOptions.length > 0 ? 'Otra' : 'Subsección'}
            </button>
          )}

          {/* Input inline para crear nueva subsección */}
          {showNewSubSectionInput && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Nombre de subsección..."
                value={newSubSectionName}
                onChange={(event) => setNewSubSectionName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addNewSubSection();
                  } else if (event.key === 'Escape') {
                    setShowNewSubSectionInput(false);
                  }
                }}
                autoFocus
                style={{ fontSize: '0.74rem', padding: '0.25rem 0.45rem', width: '150px' }}
              />
              <button
                type="button"
                onClick={addNewSubSection}
                disabled={!newSubSectionName.trim()}
                className="btn btn-primary"
                style={{ whiteSpace: 'nowrap', padding: '0.25rem 0.5rem', fontSize: '0.72rem', backgroundColor: '#0d9488', borderColor: '#0d9488' }}
              >
                Añadir
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewSubSectionInput(false);
                  setNewSubSectionName('');
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px' }}
                title="Cancelar"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

