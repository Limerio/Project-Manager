import { Toggle as TogglePrimitive } from '@base-ui/react/toggle'
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group'
import { cn } from 'cn'

const ToggleGroup = ({ className, ...props }: ToggleGroupPrimitive.Props) => (
  <ToggleGroupPrimitive
    data-slot="toggle-group"
    className={cn('inline-flex min-w-0 flex-wrap items-center', className)}
    {...props}
  />
)

const ToggleGroupItem = ({ className, ...props }: TogglePrimitive.Props) => (
  <TogglePrimitive
    data-slot="toggle-group-item"
    className={cn(
      'inline-flex items-center gap-[0.4rem] rounded-sm bg-transparent px-[0.65rem] py-[0.32rem] text-[0.8rem] leading-[1.2] font-semibold whitespace-nowrap text-muted-foreground transition-colors duration-100 outline-none hover:bg-white/4 hover:text-foreground focus-visible:text-foreground focus-visible:ring-1 focus-visible:ring-ring aria-pressed:bg-secondary aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-[#2f373f] aria-pressed:ring-inset',
      className,
    )}
    {...props}
  />
)

export { ToggleGroup, ToggleGroupItem }
