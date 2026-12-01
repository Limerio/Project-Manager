import { Dialog as SheetPrimitive } from '@base-ui/react/dialog'
import { cn } from 'cn'

import { Button } from '@/shared/ui/button'

const Sheet = ({ ...props }: SheetPrimitive.Root.Props) => (
  <SheetPrimitive.Root data-slot="sheet" {...props} />
)

const SheetPortal = ({ ...props }: SheetPrimitive.Portal.Props) => (
  <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
)

const SheetOverlay = ({ className, ...props }: SheetPrimitive.Backdrop.Props) => (
  <SheetPrimitive.Backdrop
    data-slot="sheet-overlay"
    className={cn(
      'fixed inset-0 z-50 bg-black/55 data-open:animate-in data-open:duration-150 data-open:fade-in-0',
      className,
    )}
    {...props}
  />
)

const SheetClose = (props: SheetPrimitive.Close.Props) => (
  <SheetPrimitive.Close data-slot="sheet-close" render={<Button variant="outline" />} {...props} />
)

const SheetContent = ({ className, children, ...props }: SheetPrimitive.Popup.Props) => (
  <SheetPortal>
    <SheetOverlay />
    <SheetPrimitive.Popup
      data-slot="sheet-content"
      className={cn(
        'fixed inset-y-0 right-0 z-50 flex h-full w-[min(520px,100%)] flex-col border-l border-border bg-card text-card-foreground shadow-panel outline-none data-open:animate-in data-open:duration-200 data-open:fade-in-50 data-open:slide-in-from-right-5',
        className,
      )}
      {...props}
    >
      {children}
    </SheetPrimitive.Popup>
  </SheetPortal>
)

const SheetTitle = ({ className, ...props }: SheetPrimitive.Title.Props) => (
  <SheetPrimitive.Title
    data-slot="sheet-title"
    className={cn('text-base font-medium text-foreground', className)}
    {...props}
  />
)

export { Sheet, SheetClose, SheetContent, SheetTitle }
