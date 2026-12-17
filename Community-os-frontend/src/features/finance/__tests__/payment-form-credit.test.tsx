import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PERMISSIONS } from '@/constants/permissions'
import { PaymentFormDialog } from '../components/payment-form-dialog'

const { permissions, mine, list, create, apply, onClose } = vi.hoisted(() => ({
  permissions: new Set<string>(),
  mine: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
  apply: vi.fn(),
  onClose: vi.fn(),
}))

vi.mock('@/store/auth-store', () => ({
  useHasPermission: (permission: string) => permissions.has(permission),
}))
vi.mock('@/features/features/hooks/use-enabled-features', () => ({
  useIsFeatureEnabled: () => true,
}))
vi.mock('@/features/finance/services/finance', async (importOriginal) => {
  const services = await importOriginal<typeof import('@/features/finance/services/finance')>()
  return {
    ...services,
    householdCreditsService: { ...services.householdCreditsService, mine, list, apply },
    paymentsService: { ...services.paymentsService, create },
  }
})
vi.mock('@/features/finance/hooks/use-finance', async (importOriginal) => {
  const hooks = await importOriginal<typeof import('@/features/finance/hooks/use-finance')>()
  return {
    ...hooks,
    useAssessments: () => ({
      data: { items: [{ id: 'dues-id', assessmentNumber: 'ASS-001', title: 'August dues', status: 'ISSUED', amount: 1200, paidAmount: 0 }] },
    }),
    useBillingPeriods: () => ({ data: { items: [] } }),
    useChargeTypes: () => ({ data: { items: [] } }),
  }
})
vi.mock('@/components/shared/date-time-picker', () => ({
  DateTimePicker: ({ onChange }: { onChange: (value: string) => void }) => (
    <button type="button" onClick={() => onChange('2026-12-17T17:00')}>Choose payment date</button>
  ),
}))
vi.mock('@/features/facilities/components/resident-select', () => ({
  ResidentSelect: ({ onSelect }: {
    onSelect: (resident: { id: string; householdId: string; firstName: string; lastName: string }) => void
  }) => (
    <button type="button" onClick={() => onSelect({
      id: 'resident-id', householdId: 'household-id', firstName: 'Test', lastName: 'Resident',
    })}>Choose test resident</button>
  ),
}))
vi.mock('@/features/finance/components/payment-receipt-dialog', () => ({
  PaymentReceiptDialog: () => null,
}))

const householdId = 'household-id'
const selfPay = { householdId, residentId: 'resident-id', residentLabel: 'Test Resident' }
const credit = (balance: number, id = householdId) => ({ householdId: id, balance })
const dues = [{ assessmentId: 'dues-id', amount: 1200 }]

function renderPayment(isSelfPay = true) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <PaymentFormDialog open onOpenChange={onClose} selfPay={isSelfPay ? selfPay : null} />
    </QueryClientProvider>,
  )
  return client
}

const amount = () => screen.getByRole('spinbutton', { name: 'Amount' })
const record = () => screen.getByRole('button', { name: 'Record payment' })
const creditCheckbox = () => screen.getByRole('checkbox', { name: /Apply household credit/ })

async function selectDues() {
  fireEvent.click(await screen.findByRole('checkbox', { name: /August dues/ }))
}

async function reviewPayment() {
  fireEvent.click(screen.getByRole('button', { name: 'Choose payment date' }))
  fireEvent.click(record())
  return screen.findByRole('alertdialog', { name: 'Confirm payment' })
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('ResizeObserver', class { observe() {}; unobserve() {}; disconnect() {} })
  permissions.clear()
  permissions.add(PERMISSIONS.creditViewOwn)
  mine.mockResolvedValue({ credits: [], availableBalance: 0 })
  list.mockResolvedValue([])
  create.mockResolvedValue({})
  apply.mockResolvedValue({ totalApplied: 1200, appliedByAssessment: [] })
})

describe('Pay Now household credit', () => {
  it('uses only the resident household credit, submits the net amount and refreshes both views', async () => {
    mine.mockResolvedValueOnce({ credits: [credit(300), credit(500, 'other-household')], availableBalance: 800 })
    const client = renderPayment()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    await selectDues()
    await waitFor(() => expect(amount()).toHaveValue(900))
    expect(screen.getByText(/₱300.00 available/)).toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()

    const summary = await reviewPayment()
    expect(within(summary).getByText('₱900.00')).toBeInTheDocument()
    fireEvent.click(within(summary).getByRole('button', { name: 'Record payment' }))
    await waitFor(() => expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 900, applyCredit: true, allocations: dues }),
    ))
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['finance', 'credits'] }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['households', 'me'] })
  })

  it('records the full charge normally when there is no credit', async () => {
    renderPayment()
    await selectDues()
    await screen.findByText(/₱0.00 available/)
    await waitFor(() => expect(record()).toBeEnabled())

    const summary = await reviewPayment()
    fireEvent.click(within(summary).getByRole('button', { name: 'Record payment' }))
    await waitFor(() => expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1200, applyCredit: undefined }),
    ))
  })

  it('uses the scoped officer query for a selected resident', async () => {
    permissions.add(PERMISSIONS.creditView)
    list.mockResolvedValue([credit(300)])
    renderPayment(false)
    fireEvent.click(screen.getByRole('button', { name: 'Choose test resident' }))
    await selectDues()

    await waitFor(() => expect(amount()).toHaveValue(900))
    expect(list).toHaveBeenCalledWith({ householdId })
    expect(mine).not.toHaveBeenCalled()
  })

  it('distinguishes loading and failure from zero with a retry and explicit opt-out', async () => {
    let fail!: (reason: Error) => void
    mine.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject }))
    mine.mockResolvedValueOnce({ credits: [credit(300)], availableBalance: 300 })
    renderPayment()
    await selectDues()
    expect(screen.getByRole('status')).toHaveTextContent('Checking household credit')
    expect(record()).toBeDisabled()
    expect(screen.queryByText(/₱0.00 available/)).not.toBeInTheDocument()

    fail(new Error('Credit unavailable'))
    expect(await screen.findByRole('alert')).toHaveTextContent('check household credit')
    expect(record()).toBeDisabled()
    fireEvent.click(creditCheckbox())
    expect(record()).toBeEnabled()
    fireEvent.click(creditCheckbox())
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(amount()).toHaveValue(900))
    expect(record()).toBeEnabled()
  })

  it('settles a fully covered assessment with credit instead of recording a payment', async () => {
    mine.mockResolvedValue({ credits: [credit(1500)], availableBalance: 1500 })
    renderPayment()
    await selectDues()
    fireEvent.click(await screen.findByRole('button', { name: 'Settle with household credit' }))

    const summary = await screen.findByRole('alertdialog', { name: 'Confirm payment' })
    expect(within(summary).getByText('₱0.00')).toBeInTheDocument()
    fireEvent.click(within(summary).getByRole('button', { name: 'Apply household credit' }))
    await waitFor(() => expect(apply).toHaveBeenCalledWith({ householdId, allocations: dues }))
    expect(create).not.toHaveBeenCalled()
  })

  it('requires a new review if the credit changes while confirmation is open', async () => {
    mine.mockResolvedValue({ credits: [credit(300)], availableBalance: 300 })
    const client = renderPayment()
    await selectDues()
    await waitFor(() => expect(amount()).toHaveValue(900))
    const summary = await reviewPayment()
    client.setQueryData(['finance', 'credits', 'mine'], {
      credits: [credit(1500)], availableBalance: 1500,
    })
    await screen.findByRole('button', { name: 'Settle with household credit', hidden: true })
    expect(within(summary).getByText('₱900.00')).toBeInTheDocument()
    fireEvent.click(within(summary).getByRole('button', { name: 'Record payment' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(create).not.toHaveBeenCalled()
    expect(apply).not.toHaveBeenCalled()
  })
})
