import React from 'react';
import { UserProfile } from '../../types/user';

interface UserEditApprovalModalProps {
  user: UserProfile | null;
  editCompany: string;
  editDepartment: string;
  editRole: 'captain' | 'owner' | 'tech';
  isSaving: boolean;
  onChangeCompany: (value: string) => void;
  onChangeDepartment: (value: string) => void;
  onChangeRole: (value: 'captain' | 'owner' | 'tech') => void;
  onCancel: () => void;
  onSave: () => void;
}

export const UserEditApprovalModal: React.FC<UserEditApprovalModalProps> = ({
  user,
  editCompany,
  editDepartment,
  editRole,
  isSaving,
  onChangeCompany,
  onChangeDepartment,
  onChangeRole,
  onCancel,
  onSave
}) => {
  if (!user) return null;

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.7)',
      backdropFilter: 'blur(3px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
      zIndex: 10
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        padding: '1.75rem',
        maxWidth: '480px',
        width: '100%',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
      }}>
        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.5rem 0' }}>
          Approve / Edit User
        </h3>
        <p style={{ fontSize: '0.825rem', color: '#64748b', marginBottom: '1.25rem' }}>
          Configure access permissions and organization for <strong>{user.name}</strong> ({user.email}).
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Company / Organization:
            </label>
            <input
              type="text"
              placeholder="e.g. One Shipping, ArtBPO, Billing..."
              value={editCompany}
              onChange={(e) => onChangeCompany(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Department / Area:
            </label>
            <input
              type="text"
              placeholder="e.g. Operations, Logistics, Sales..."
              value={editDepartment}
              onChange={(e) => onChangeDepartment(e.target.value)}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.875rem'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
              Platform Role:
            </label>
            <select
              value={editRole}
              onChange={(e) => onChangeRole(e.target.value as 'captain' | 'owner' | 'tech')}
              style={{
                width: '100%',
                padding: '0.6rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.875rem',
                backgroundColor: '#ffffff'
              }}
            >
              <option value="captain">Captain (Own vessel requests)</option>
              <option value="owner">Owner (Fleet overview & quote approval)</option>
              <option value="tech">Tech Dept (Technical review & quotes)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '0.6rem 1rem',
              backgroundColor: '#f1f5f9',
              color: '#475569',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={isSaving}
            style={{
              padding: '0.6rem 1.25rem',
              backgroundColor: '#0284c7',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: isSaving ? 'not-allowed' : 'pointer'
            }}
          >
            {isSaving ? 'Saving...' : 'Save & Approve'}
          </button>
        </div>
      </div>
    </div>
  );
};
