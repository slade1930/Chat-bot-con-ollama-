import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-accent text-white shadow-[0_1px_0_rgb(255_255_255/0.08)_inset,0_8px_24px_-8px_color-mix(in_srgb,var(--color-accent)_60%,transparent)] hover:brightness-110 active:scale-[0.98]',
        secondary:
          'bg-surface-2 text-fg border border-border hover:bg-surface hover:border-border-soft active:scale-[0.98]',
        ghost: 'text-fg-muted hover:text-fg hover:bg-surface-2 active:scale-[0.98]',
        outline:
          'border border-border bg-transparent text-fg hover:bg-surface-2 hover:border-border active:scale-[0.98]',
        danger:
          'bg-danger/10 text-danger border border-danger/25 hover:bg-danger/20 active:scale-[0.98]',
        link: 'text-accent underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-base',
        icon: 'h-9 w-9',
        'icon-sm': 'h-7 w-7 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
