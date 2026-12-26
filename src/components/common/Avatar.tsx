import React from 'react';
import { isImageAvatar } from '../../utils/image';

interface AvatarProps {
  value: string;
  size?: number;
  ringColor?: string;
  bgColor?: string;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  value,
  size = 56,
  ringColor = '#EFEAE2',
  bgColor = '#FFFFFF',
  className = '',
}) => {
  const isImg = isImageAvatar(value);
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: bgColor,
        borderColor: ringColor,
        fontSize: Math.round(size * 0.48),
      }}
      className={`rounded-full border-2 flex items-center justify-center overflow-hidden shrink-0 shadow-[0_4px_14px_rgba(45,42,38,0.08)] select-none ${className}`}
    >
      {isImg ? (
        <img src={value} alt="头像" className="w-full h-full object-cover" />
      ) : (
        <span className="leading-none">{value}</span>
      )}
    </div>
  );
};
