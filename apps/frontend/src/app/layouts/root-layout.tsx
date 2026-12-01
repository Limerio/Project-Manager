import { Outlet } from '@tanstack/react-router'

import { ConfirmProvider } from '@/shared/ui/confirm'

export const RootLayout = () => (
  <ConfirmProvider>
    <Outlet />
  </ConfirmProvider>
)
