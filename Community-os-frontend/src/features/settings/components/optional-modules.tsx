import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { enabledFeatureKeys } from '@/features/features/hooks/use-enabled-features'
import api, { apiErrorMessage } from '@/lib/api'
import type { ApiEnvelope } from '@/types/api'

interface ModuleOption {
  id: string
  name: string
  description: string | null
  enabled: boolean
}

const moduleKey = ['features', 'optional'] as const

export function OptionalModules() {
  const client = useQueryClient()
  const modules = useQuery({
    queryKey: moduleKey,
    queryFn: async () => {
      const { data } = await api.get<ApiEnvelope<ModuleOption[]>>('/features/optional')
      return data.data
    },
  })
  const toggle = useMutation({
    mutationFn: (item: ModuleOption) =>
      api.patch(`/features/optional/${item.id}`, { enabled: !item.enabled }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: moduleKey }),
        client.invalidateQueries({ queryKey: enabledFeatureKeys.all }),
      ])
    },
  })
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>HOA modules</CardTitle>
        <p className="text-sm text-muted-foreground">
          Choose which tools your HOA uses. Turning a module off hides it from
          the menu and keeps its records for when you turn it back on.
          Each member’s role still controls what they can do.
        </p>
      </CardHeader>
      <CardContent>
        {modules.isLoading && <p>Loading modules…</p>}
        {modules.isError && (
          <Button onClick={() => void modules.refetch()}>Retry loading modules</Button>
        )}
        {modules.data?.length === 0 && <p>No optional modules are available.</p>}
        {toggle.isError && (
          <p role="alert">{apiErrorMessage(toggle.error, 'Could not update the module.')}</p>
        )}
        <ul className="divide-y">
          {modules.data?.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 py-4">
              <div>
                <h3 className="font-medium">{item.name}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </div>
              <Button
                type="button"
                role="switch"
                aria-label={item.name}
                aria-checked={item.enabled}
                variant={item.enabled ? 'default' : 'outline'}
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(item)}
              >
                {item.enabled ? 'On' : 'Off'}
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
