import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  className = '',
  ...props
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative flex items-center">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`w-full min-h-[44px] pl-3.5 pr-12 py-2 rounded-lg border border-[#5C4028]/25 bg-white text-[#3B2818] ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-0.5 min-h-[40px] min-w-[44px] inline-flex items-center justify-center rounded-md text-[#5C4028]/80 hover:text-[#3B2818] hover:bg-[#EFE6D8] transition-colors"
      >
        {visible ? (
          <EyeOff className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Eye className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};
