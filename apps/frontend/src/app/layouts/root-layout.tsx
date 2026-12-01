import { Outlet } from '@tanstack/react-router'

import { ConfirmProvider } from '@/shared/ui/confirm'
import { TooltipProvider } from '@/shared/ui/tooltip'

export const RootLayout = () => (
  <TooltipProvider>
    <ConfirmProvider>
      <Outlet />
    </ConfirmProvider>
  </TooltipProvider>
)
