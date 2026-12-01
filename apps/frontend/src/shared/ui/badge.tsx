import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-md border px-[0.35rem] py-[0.08rem] text-[0.68rem] font-semibold whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-border bg-white/4 text-muted-foreground',
        planned: 'border-[#2563eb]/40 bg-[#2563eb]/14 text-[#93c5fd]',
        active: 'border-[#0d9488]/40 bg-[#0d9488]/16 text-[#5eead4]',
        completed: 'border-border bg-white/4 text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

const Badge = ({
  className,
  variant = 'default',
  render,
  ...props
}: useRender.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) =>
  useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: 'badge',
      variant,
    },
  })

export { Badge }
