import { Avatar as AvatarPrimitive } from '@base-ui/react/avatar'
import { cn } from 'cn'

export const Avatar = ({ className, ...props }: AvatarPrimitive.Root.Props) => (
  <AvatarPrimitive.Root
    data-slot="avatar"
    className={cn('inline-flex size-8 shrink-0 rounded-full select-none', className)}
    {...props}
  />
)

export const AvatarFallback = ({ className, ...props }: AvatarPrimitive.Fallback.Props) => (
  <AvatarPrimitive.Fallback
    data-slot="avatar-fallback"
    className={cn(
      'flex size-full items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground',
      className,
    )}
    {...props}
  />
)
