import React, { useEffect, useState } from 'react';
import { Member } from '../types/brisafolio';

interface MemberAvatarProps {
  member: Pick<Member, 'name' | 'initials' | 'avatarBg' | 'photoUrl'>;
  className?: string;
}

/**
 * Renders a member's uploaded profile photo when available and valid,
 * gracefully falling back to their color badge and initials.
 */
export const MemberAvatar: React.FC<MemberAvatarProps> = ({ member, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [member.photoUrl]);

  const safePhoto =
    !imgError && member.photoUrl && /^(https?:\/\/|data:image\/(jpeg|jpg|png|webp|gif);base64,)/i.test(member.photoUrl.trim())
      ? member.photoUrl.trim()
      : '';

  return (
    <div
      className={`${member.avatarBg} text-white font-bold flex items-center justify-center overflow-hidden ${className}`}
    >
      {safePhoto ? (
        <img
          src={safePhoto}
          alt={member.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        member.initials
      )}
    </div>
  );
};
