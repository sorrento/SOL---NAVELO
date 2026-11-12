import React, { useRef, useEffect } from 'react';
import { User, ChevronDown } from 'lucide-react';
import { UserProfile } from '../../types/user';
import { UserAvatar } from '../common/UserAvatar';

interface UserSelectDropdownProps {
  currentUser: UserProfile | null;
  selectedUser: UserProfile | null;
  onSelectUser: (user: UserProfile) => void;
  selectableUsers: UserProfile[];
  userDropdownOpen: boolean;
  setUserDropdownOpen: (open: boolean) => void;
  userSearchTerm: string;
  setUserSearchTerm: (term: string) => void;
}

export const UserSelectDropdown: React.FC<UserSelectDropdownProps> = ({
  currentUser,
  selectedUser,
  onSelectUser,
  selectableUsers,
  userDropdownOpen,
  setUserDropdownOpen,
  userSearchTerm,
  setUserSearchTerm
}) => {
  const [highlightedUserIndex, setHighlightedUserIndex] = React.useState<number>(0);
  const userItemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const userDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHighlightedUserIndex(0);
  }, [userSearchTerm, userDropdownOpen]);

  useEffect(() => {
    if (highlightedUserIndex >= 0 && userItemRefs.current[highlightedUserIndex]) {
      userItemRefs.current[highlightedUserIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedUserIndex]);

  useEffect(() => {
    if (!userDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [userDropdownOpen, setUserDropdownOpen]);

  const handleUserSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedUserIndex((prev) => {
        if (selectableUsers.length === 0) return 0;
        return prev < selectableUsers.length - 1 ? prev + 1 : prev;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedUserIndex((prev) => {
        if (selectableUsers.length === 0) return 0;
        return prev > 0 ? prev - 1 : 0;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectableUsers.length > 0) {
        const indexToSelect =
          highlightedUserIndex >= 0 && highlightedUserIndex < selectableUsers.length
            ? highlightedUserIndex
            : 0;
        const userToSelect = selectableUsers[indexToSelect];
        if (userToSelect) {
          onSelectUser(userToSelect);
          setUserDropdownOpen(false);
        }
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setUserDropdownOpen(false);
    }
  };

  return (
    <div style={{
      backgroundColor: '#f8fafc',
      border: '1px solid #e2e8f0',
      borderRadius: '10px',
      padding: '0.75rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem',
      position: 'relative'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <User size={14} color="#0284c7" /> Crear a nombre de (Solicitante):
        </span>
        <span style={{ fontSize: '0.7rem', color: '#0369a1', fontWeight: 600, backgroundColor: '#e0f2fe', padding: '2px 6px', borderRadius: '4px' }}>
          Modo Dev
        </span>
      </div>

      <div ref={userDropdownRef} style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => setUserDropdownOpen(!userDropdownOpen)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.5rem 0.75rem',
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            cursor: 'pointer',
            textAlign: 'left'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', overflow: 'hidden' }}>
            <UserAvatar
              avatar={selectedUser?.avatar}
              name={selectedUser?.name || selectedUser?.email || ''}
              size={24}
            />
            <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {selectedUser ? (
                  selectedUser.id === currentUser?.id ? `Yo mismo (${selectedUser.name})` : selectedUser.name
                ) : 'Seleccionar usuario...'}
              </span>
              <span style={{ fontSize: '0.7rem', color: '#64748b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {selectedUser?.companyName || 'Sin empresa'} • {selectedUser?.email}
              </span>
            </div>
          </div>
          <ChevronDown size={16} color="#64748b" />
        </button>

        {userDropdownOpen && (
          <div style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '4px',
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            zIndex: 50,
            maxHeight: '260px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            {/* Buscador de usuario */}
            <div style={{ padding: '0.5rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
              <input
                type="text"
                autoFocus
                placeholder="Buscar por nombre, email o empresa..."
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                onKeyDown={handleUserSearchKeyDown}
                style={{
                  width: '100%',
                  padding: '0.4rem 0.6rem',
                  fontSize: '0.78rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ overflowY: 'auto', flex: 1 }}>
              {/* Opción Dev Actual */}
              {currentUser && (!userSearchTerm.trim() || currentUser.name.toLowerCase().includes(userSearchTerm.toLowerCase()) || currentUser.email.toLowerCase().includes(userSearchTerm.toLowerCase())) && (
                <div
                  ref={(el) => (userItemRefs.current[0] = el)}
                  onClick={() => {
                    onSelectUser(currentUser);
                    setUserDropdownOpen(false);
                  }}
                  style={{
                    padding: '0.5rem 0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    cursor: 'pointer',
                    backgroundColor: highlightedUserIndex === 0
                      ? '#f1f5f9'
                      : (selectedUser?.id === currentUser.id ? '#e0f2fe' : 'transparent'),
                    borderBottom: '1px solid #f1f5f9'
                  }}
                >
                  <UserAvatar
                    avatar={currentUser.avatar}
                    name={currentUser.name || currentUser.email}
                    size={22}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0369a1' }}>
                      Yo mismo ({currentUser.name}) [Dev]
                    </span>
                    <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                      {currentUser.companyName || 'Sin empresa'} • {currentUser.email}
                    </span>
                  </div>
                </div>
              )}

              {selectableUsers.length > 0 ? (
                selectableUsers
                  .filter((u) => u.id !== currentUser?.id)
                  .map((u, index) => {
                    const itemIndex = currentUser && (!userSearchTerm.trim() || currentUser.name.toLowerCase().includes(userSearchTerm.toLowerCase()) || currentUser.email.toLowerCase().includes(userSearchTerm.toLowerCase()))
                      ? index + 1
                      : index;
                    const isSelected = selectedUser?.id === u.id;
                    const isHighlighted = highlightedUserIndex === itemIndex;

                    return (
                      <div
                        key={u.id}
                        ref={(el) => (userItemRefs.current[itemIndex] = el)}
                        onClick={() => {
                          onSelectUser(u);
                          setUserDropdownOpen(false);
                        }}
                        style={{
                          padding: '0.5rem 0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.6rem',
                          cursor: 'pointer',
                          backgroundColor: isHighlighted ? '#f1f5f9' : (isSelected ? '#f0fdf4' : 'transparent'),
                          transition: 'background-color 0.1s'
                        }}
                      >
                        <UserAvatar
                          avatar={u.avatar}
                          name={u.name || u.email}
                          size={22}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                            {u.name || 'Sin nombre'}
                          </span>
                          <span style={{ fontSize: '0.68rem', color: '#64748b', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                            {u.companyName || 'Sin empresa'} • {u.email}
                          </span>
                        </div>
                      </div>
                    );
                  })
              ) : (
                <div style={{ padding: '0.75rem', fontSize: '0.75rem', color: '#94a3b8', textAlign: 'center' }}>
                  No se encontraron usuarios
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

