import React, { useId } from 'react';

interface InputFieldProps {
  label: string;
  type?: 'text' | 'date' | 'email' | 'tel';
  value: string | null | undefined;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  name?: string;
  autoComplete?: string;
}

export default function InputField({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  className = '',
  name,
  autoComplete,
}: InputFieldProps) {
  const inputId = useId();
  const cleanLabel = label.replace(/:\s*$/, '');

  return (
    <div className={`flex flex-col ${className}`}>
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold leading-5 text-tertiary"
      >
        {cleanLabel}
      </label>
      <input
        id={inputId}
        name={name}
        type={type}
        value={value ?? ''}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-white px-3 text-base text-default-text placeholder:text-placeholder transition-colors duration-150 ease-out hover:border-primary-light focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary-lighter/45"
      />
    </div>
  );
}
