import React from 'react';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'icon';
  size?: 'sm' | 'md' | 'card';
  danger?: boolean;
  isDisabled?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  href?: string;
  download?: string | boolean;
  onClick?: React.MouseEventHandler<HTMLElement>;
  children?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
  'aria-label'?: string;
  title?: string;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-primary text-white border border-transparent hover:bg-primary-hover active:bg-primary-darken disabled:bg-btn-disabled disabled:text-tertiary',
  secondary:
    'bg-white border border-line text-primary hover:border-primary disabled:bg-ground disabled:text-tertiary',
  ghost:
    'bg-transparent border border-transparent text-primary hover:bg-primary-white disabled:text-tertiary',
  icon:
    'bg-transparent border border-transparent text-tertiary hover:bg-primary-white hover:text-primary disabled:text-btn-disabled',
};

const DANGER_VARIANT_CLASSES: Record<
  NonNullable<ButtonProps['variant']>,
  string
> = {
  primary:
    'bg-red text-white border border-transparent hover:opacity-90 disabled:bg-btn-disabled disabled:text-tertiary',
  secondary:
    'border border-line bg-white text-red hover:border-red hover:bg-red/10 disabled:opacity-50',
  ghost:
    'border border-transparent bg-transparent text-red hover:bg-red/10 disabled:opacity-50',
  icon:
    'border border-line bg-white text-tertiary hover:border-red/40 hover:bg-red/10 hover:text-red disabled:opacity-50',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  danger = false,
  isDisabled = false,
  disabled = false,
  type = 'button',
  href,
  download,
  onClick,
  children,
  className = '',
  ariaLabel,
  'aria-label': ariaLabelProp,
  title,
}: ButtonProps) {
  const isBtnDisabled = Boolean(isDisabled || disabled);
  const resolvedAriaLabel = ariaLabelProp ?? ariaLabel;

  const sizeClass =
    variant === 'icon'
      ? size === 'card'
        ? 'size-[34px] p-0'
        : 'size-9 p-0'
      : size === 'card'
        ? 'h-[34px] px-3 text-[13px] gap-1.5'
        : size === 'sm'
          ? 'h-9 px-3.5 text-sm gap-2'
          : 'h-10 px-4 text-sm gap-2';

  const variantClass = danger
    ? DANGER_VARIANT_CLASSES[variant]
    : VARIANT_CLASSES[variant];

  const classes = [
    'inline-flex items-center justify-center rounded-md font-medium transition-colors duration-150 ease-out whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
    isBtnDisabled ? 'cursor-not-allowed pointer-events-none' : 'cursor-pointer',
    sizeClass,
    variantClass,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (href && !isBtnDisabled) {
    return (
      <a
        href={href}
        download={download}
        onClick={onClick}
        aria-label={resolvedAriaLabel}
        title={title}
        className={classes}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={isBtnDisabled}
      onClick={isBtnDisabled ? undefined : onClick}
      aria-label={resolvedAriaLabel}
      title={title}
      className={classes}
    >
      {children}
    </button>
  );
}
