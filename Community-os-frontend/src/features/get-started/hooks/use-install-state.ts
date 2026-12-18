import { useQuery } from '@tanstack/react-query'
import { getSetupStatus } from '../services/get-started'
export const installKey = ['installation-state'] as const
export const useInstallState = () =>
  useQuery({
    queryKey: installKey,
    queryFn: getSetupStatus,
    staleTime: 0,
    retry: 1,
  })
