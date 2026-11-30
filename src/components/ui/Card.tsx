import type { HTMLAttributes } from 'react';
import s from './Card.module.css';

interface Props extends HTMLAttributes<HTMLDivElement> {
  tone?: 'white' | 'soca' | 'gold' | 'alpine' | 'poppy' | 'sea';
  pressable?: boolean;
}

/** Flat card with a solid 2px border + chunky bottom edge (no soft drop shadows). */
export function Card({ tone = 'white', pressable, className, ...rest }: Props) {
  return <div {...rest} className={[s.card, s[tone], pressable ? s.pressable : '', className ?? ''].join(' ')} />;
}
