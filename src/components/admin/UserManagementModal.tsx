import React, { useState, useEffect } from 'react';
import { userService } from '../../services/userService';
import { UserProfile, DEV_ADMIN_EMAIL } from '../../types/user';
import {
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Shield,
  Building2,
  Mail,
  X,
  Search,
  Check,
  Edit2,
  AlertCircle,
  UserPlus,
  Eye
} from 'lucide-react';
import { UserAvatar } from '../common/UserAvatar';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

interface UserManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserManagementModal: React.FC<UserManagementModalProps> = ({ isOpen, onClose }) => {
  const { confirm } = useConfirm();
  const { toast } = useToast();
  const { startImpersonation, currentUser, realUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'rejected'>('approved');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<UserProfile | null>(null);

  // Edit / Approval fields
  const [editCompany, setEditCompany] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editRole, setEditRole] = useState<'user' | 'dev'>('user');
  const [isSaving, setIsSaving] = useState(false);

  // Whitelist pre-registration
  const [showPreRegModal, setShowPreRegModal] = useState(false);
  const [preRegEmail, setPreRegEmail] = useState('');
  const [preRegCompany, setPreRegCompany] = useState('One Shipping');
  const [preRegDepartment, setPreRegDepartment] = useState('');
  const [preRegRole, setPreRegRole] = useState<'user' | 'dev'>('user');
  const [preRegLoading, setPreRegLoading] = useState(false);
  const [preRegError, setPreRegError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = userService.subscribeAllUsers((list) => {
      setUsers(list);
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePreRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preRegEmail || !preRegEmail.includes('@')) {
      setPreRegError('Please enter a valid corporate email');
      return;
    }

    try {
      setPreRegLoading(true);
      setPreRegError(null);
      await userService.preRegisterUser({
        email: preRegEmail.trim(),
        role: preRegRole,
        companyName: preRegCompany.trim() || 'One Shipping',
        department: preRegDepartment.trim()
      });
      setPreRegEmail('');
      setPreRegDepartment('');
      setShowPreRegModal(false);
      setActiveTab('approved');
    } catch (err: any) {
      console.error('Error pre-registering user:', err);
      setPreRegError(err.message || 'Error creating user pre-registration');
    } finally {
      setPreRegLoading(false);
    }
  };

  const pendingUsers = users.filter((u) => u.status === 'pending');
  const approvedUsers = users.filter((u) => u.status === 'approved');
  const rejectedUsers = users.filter((u) => u.status === 'rejected');

  const currentList =
    activeTab === 'pending'
      ? pendingUsers
      : activeTab === 'approved'
      ? approvedUsers
      : rejectedUsers;

  const filteredUsers = currentList.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.companyName && u.companyName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const startApprovalOrEdit = (user: UserProfile) => {
    setSelectedUserForEdit(user);
    setEditCompany(user.companyName || '');
    setEditDepartment(user.department || '');
    setEditRole(user.role || 'user');
  };

  const handleSaveApproval = async () => {
    if (!selectedUserForEdit) return;
    try {
      setIsSaving(true);
      await userService.approveUser(selectedUserForEdit.id, {
        role: editRole,
        companyName: editCompany,
        department: editDepartment,
        approvedBy: DEV_ADMIN_EMAIL
      });
      setSelectedUserForEdit(null);
    } catch (err) {
      console.error('Error approving user:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReject = async (uid: string) => {
    const ok = await confirm({
      title: 'Reject User Access',
      message: 'Are you sure you want to reject or revoke access for this user?',
      confirmText: 'Revoke Access',
      cancelText: 'Cancel',
      type: 'danger'
    });
    if (ok) {
      try {
        await userService.rejectUser(uid);
        toast.info('User access status updated', 'Access Revoked');
      } catch (err) {
        console.error('Error rejecting user:', err);
        toast.error('Failed to update user status', 'Error');
      }
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      backdropFilter: 'blur(4px)',
      zIndex: 9999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: '#ffffff',
        width: '100%',
        maxWidth: '900px',
        maxHeight: '90vh',
        borderRadius: '16px',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: '#f8fafc'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#e0e7ff',
              color: '#4338ca',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Users size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                User Management & Approvals
              </h2>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Access control, roles, and company assignment
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#64748b',
              cursor: 'pointer',
              padding: '0.5rem',
              borderRadius: '8px'
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs and Search */}
        <div style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              onClick={() => setActiveTab('pending')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: activeTab === 'pending' ? '#fef3c7' : '#f1f5f9',
                color: activeTab === 'pending' ? '#b45309' : '#64748b'
              }}
            >
              <Clock size={16} /> Pending ({pendingUsers.length})
            </button>
            <button
              onClick={() => setActiveTab('approved')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: activeTab === 'approved' ? '#dcfce7' : '#f1f5f9',
                color: activeTab === 'approved' ? '#15803d' : '#64748b'
              }}
            >
              <CheckCircle size={16} /> Approved ({approvedUsers.length})
            </button>
            <button
              onClick={() => setActiveTab('rejected')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: activeTab === 'rejected' ? '#fee2e2' : '#f1f5f9',
                color: activeTab === 'rejected' ? '#b91c1c' : '#64748b'
              }}
            >
              <XCircle size={16} /> Rejected ({rejectedUsers.length})
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={() => {
                setPreRegEmail('');
                setPreRegDepartment('');
                setPreRegCompany('One Shipping');
                setPreRegError(null);
                setShowPreRegModal(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                fontSize: '0.825rem',
                fontWeight: 700,
                cursor: 'pointer',
                backgroundColor: '#0284c7',
                color: 'white',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
            >
              <UserPlus size={15} /> + Add User (Whitelist)
            </button>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '0.35rem 0.75rem',
              width: '220px'
            }}>
              <Search size={16} color="#94a3b8" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  border: 'none',
                  outline: 'none',
                  backgroundColor: 'transparent',
                  fontSize: '0.825rem',
                  width: '100%'
                }}
              />
            </div>
          </div>
        </div>

        {/* User List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.5rem' }}>
          {filteredUsers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94a3b8' }}>
              <AlertCircle size={36} style={{ margin: '0 auto 0.75rem auto', opacity: 0.5 }} />
              <p style={{ fontWeight: 600, fontSize: '0.95rem', margin: 0 }}>
                No users found in this section
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {filteredUsers.map((user) => (
                <div
                  key={user.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    gap: '1rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <UserAvatar
                      avatar={user.avatar}
                      name={user.name || user.email}
                      size={44}
                      fontSize="1.25rem"
                    />

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                          {user.name}
                        </span>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '6px',
                          backgroundColor: user.role === 'dev' ? '#ede9fe' : '#e0f2fe',
                          color: user.role === 'dev' ? '#6d28d9' : '#0369a1'
                        }}>
                          {user.role === 'dev' ? 'Developer' : 'User'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                          <Mail size={13} /> {user.email}
                        </span>
                        {user.companyName && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600, color: '#334155' }}>
                            <Building2 size={13} /> {user.companyName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {activeTab === 'pending' ? (
                      <>
                        <button
                          onClick={() => startApprovalOrEdit(user)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.45rem 0.85rem',
                            backgroundColor: '#0284c7',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Check size={14} /> Approve & Configure
                        </button>
                        <button
                          onClick={() => handleReject(user.id)}
                          style={{
                            padding: '0.45rem 0.75rem',
                            backgroundColor: '#fee2e2',
                            color: '#b91c1c',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <>
                        {user.status === 'approved' && user.id !== (realUser?.id || currentUser?.id) && (
                          <button
                            onClick={() => {
                              startImpersonation(user);
                              toast.info(`Impersonando a ${user.name || user.email}`);
                              onClose();
                            }}
                            title={`Ver la aplicación como ${user.name || user.email}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.4rem 0.75rem',
                              backgroundColor: '#e0f2fe',
                              color: '#0369a1',
                              border: '1px solid #bae6fd',
                              borderRadius: '8px',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                              cursor: 'pointer'
                            }}
                          >
                            <Eye size={13} /> Impersonar
                          </button>
                        )}
                        <button
                          onClick={() => startApprovalOrEdit(user)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.4rem 0.75rem',
                            backgroundColor: '#f1f5f9',
                            color: '#475569',
                            border: '1px solid #cbd5e1',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                        {user.status === 'approved' && user.email !== DEV_ADMIN_EMAIL && (
                          <button
                            onClick={() => handleReject(user.id)}
                            style={{
                              padding: '0.4rem 0.65rem',
                              backgroundColor: '#fee2e2',
                              color: '#b91c1c',
                              border: 'none',
                              borderRadius: '8px',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              cursor: 'pointer'
                            }}
                          >
                            Revoke
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Edit / Approve Modal */}
        {selectedUserForEdit && (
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
                Configure access permissions and organization for <strong>{selectedUserForEdit.name}</strong> ({selectedUserForEdit.email}).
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
                    onChange={(e) => setEditCompany(e.target.value)}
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
                    onChange={(e) => setEditDepartment(e.target.value)}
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
                    onChange={(e) => setEditRole(e.target.value as 'user' | 'dev')}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.875rem',
                      backgroundColor: '#ffffff'
                    }}
                  >
                    <option value="user">User (Create & track tickets)</option>
                    <option value="dev">Developer / Dev Team (Full Kanban & ticket resolution)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setSelectedUserForEdit(null)}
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
                  onClick={handleSaveApproval}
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
        )}

        {/* Pre-registration Modal */}
        {showPreRegModal && (
          <div style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            zIndex: 10001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}>
            <div style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              maxWidth: '480px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    backgroundColor: '#e0f2fe',
                    color: '#0284c7',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <UserPlus size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                      Pre-register User (Whitelist)
                    </h3>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Authorize access prior to first sign-in
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setShowPreRegModal(false)}
                  style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>

              {preRegError && (
                <div style={{
                  backgroundColor: '#fee2e2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  padding: '0.6rem 0.85rem',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  marginBottom: '1rem'
                }}>
                  {preRegError}
                </div>
              )}

              <form onSubmit={handlePreRegister} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Corporate Email (Microsoft 365 / Google): <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. user@oneshipping.com"
                    value={preRegEmail}
                    onChange={(e) => setPreRegEmail(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.875rem'
                    }}
                  />
                  <span style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                    ℹ️ The full name will be automatically retrieved from Microsoft/Google upon their first sign-in.
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Company / Organization:
                  </label>
                  <input
                    type="text"
                    value={preRegCompany}
                    onChange={(e) => setPreRegCompany(e.target.value)}
                    placeholder="One Shipping"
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
                    Department:
                  </label>
                  <input
                    type="text"
                    value={preRegDepartment}
                    onChange={(e) => setPreRegDepartment(e.target.value)}
                    placeholder="e.g. Operations, Logistics, Billing..."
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
                    value={preRegRole}
                    onChange={(e) => setPreRegRole(e.target.value as 'user' | 'dev')}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.875rem',
                      backgroundColor: '#ffffff'
                    }}
                  >
                    <option value="user">User (Create & track tickets)</option>
                    <option value="dev">Developer / Dev Team (Full access & Kanban)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowPreRegModal(false)}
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
                    type="submit"
                    disabled={preRegLoading}
                    style={{
                      padding: '0.6rem 1.25rem',
                      backgroundColor: '#0284c7',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: preRegLoading ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {preRegLoading ? 'Saving...' : 'Authorize User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
