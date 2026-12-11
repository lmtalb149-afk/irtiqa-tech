import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  className?: string;
  ariaLabel?: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  value,
  onChange,
  placeholder = '••••••',
  required = false,
  minLength,
  className = '',
  ariaLabel,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        aria-label={ariaLabel}
        className={`w-full pl-11 pr-3.5 py-2.5 rounded-xl border border-[#0A1931]/25 text-sm text-[#0A1931] focus:outline-none focus:border-[#7C5CFF] bg-white ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
        title={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#0A1931]/65 hover:text-[#0A1931] hover:bg-[#F5C518]/25 transition-colors cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
};
