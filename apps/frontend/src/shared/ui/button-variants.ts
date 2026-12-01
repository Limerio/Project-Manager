import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent font-semibold transition-[color,background-color,border-color,transform] duration-[160ms] ease-[var(--ease-out)] outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-colors motion-reduce:duration-100 motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        default: 'border-0 bg-primary text-primary-foreground hover:bg-primary-hover',
        outline:
          'border-border bg-transparent text-foreground hover:bg-secondary aria-expanded:border-border-strong aria-expanded:bg-secondary aria-pressed:border-border-strong aria-pressed:bg-secondary',
        ghost:
          'border-0 bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground',
        destructive:
          'border-destructive/35 bg-transparent text-destructive hover:bg-destructive/10',
      },
      size: {
        default: 'px-[0.85rem] py-2',
        sm: 'px-[0.45rem] py-[0.4rem] text-[0.8rem]',
        xs: 'px-[0.35rem] py-[0.1rem] text-xs',
        icon: 'size-[1.35rem] p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)
