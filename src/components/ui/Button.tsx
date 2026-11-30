import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { sfx } from '../../lib/sound';
import s from './Button.module.css';

export type ButtonVariant = 'primary' | 'success' | 'danger' | 'gold' | 'sea' | 'white' | 'ghost';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'lg' | 'sm';
  block?: boolean;
  icon?: ReactNode;
  silent?: boolean;
}

export function Button({ variant = 'primary', size = 'lg', block, icon, silent, className, children, onClick, ...rest }: Props) {
  return (
    <button
      {...rest}
      className={[s.btn, s[variant], s[size], block ? s.block : '', className ?? ''].join(' ')}
      onClick={(e) => {
        if (!silent && !rest.disabled) sfx.tap();
        onClick?.(e);
      }}
    >
      <span className={s.face}>
        {icon && <span className={s.icon}>{icon}</span>}
        {children}
      </span>
    </button>
  );
}
