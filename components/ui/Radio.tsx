import { forwardRef, InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export const Radio = forwardRef<HTMLInputElement, RadioProps>(({ className, ...props }, ref) => (
  <input
    {...props}
    ref={ref}
    type="radio"
    className={cn('h-4 w-4 accent-current focus:ring-2 focus:ring-offset-2', className)}
  />
));

Radio.displayName = 'Radio';
