import api from '@/lib/api'
import type { ApiEnvelope, HoaSignupInput, HoaSignupResult } from '@/types/api'

export async function signupHoa(input: HoaSignupInput) {
  const { data } = await api.post<ApiEnvelope<HoaSignupResult>>(
    '/public/hoa/signup',
    input,
  )
  return data.data
}

export type InstallState = 'ready' | 'installed' | 'disabled'
export interface SetupModule {
  code: string
  name: string
  description: string
  dependencies: string[]
}
export async function getSetupStatus(): Promise<InstallState> {
  const { data } =
    await api.get<ApiEnvelope<{ state: InstallState }>>('/public/hoa/setup')
  return data.data.state
}
export async function verifySetupKey(setupKey: string): Promise<SetupModule[]> {
  const { data } = await api.post<ApiEnvelope<{ modules: SetupModule[] }>>(
    '/public/hoa/verify-key',
    { setupKey },
  )
  return data.data.modules
}
