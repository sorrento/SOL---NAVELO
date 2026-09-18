import React, { useState } from 'react';

interface UserAvatarProps {
  avatar?: string;
  name?: string;
  size?: number;
  fontSize?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatar,
  name = '',
  size = 28,
  fontSize = '0.85rem'
}) => {
  const [imgError, setImgError] = useState(false);

  const getInitials = (userName: string) => {
    if (!userName) return '👤';
    const parts = userName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return userName.slice(0, 2).toUpperCase();
  };

  const isHttp = Boolean(avatar && (avatar.startsWith('http://') || avatar.startsWith('https://') || avatar.startsWith('data:image/')));

  if (isHttp && !imgError && avatar) {
    return (
      <img
        src={avatar}
        alt={name || 'Avatar'}
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setImgError(true)}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
          border: '1px solid rgba(0, 0, 0, 0.08)'
        }}
      />
    );
  }

  // Fallback con iniciales o emoji
  const hasEmoji = avatar && !isHttp && avatar.length <= 4;

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        backgroundColor: '#e0f2fe',
        color: '#0369a1',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: hasEmoji ? fontSize : `${Math.max(10, size * 0.4)}px`,
        fontWeight: 700,
        flexShrink: 0,
        border: '1px solid #bae6fd',
        userSelect: 'none'
      }}
    >
      {hasEmoji ? avatar : getInitials(name)}
    </div>
  );
};
