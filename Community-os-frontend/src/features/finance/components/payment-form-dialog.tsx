import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DateTimePicker } from '@/components/shared/date-time-picker'
import { ResidentSelect } from '@/features/facilities/components/resident-select'
import { documentsService } from '@/features/documents/services/documents'
import { useHasPermission } from '@/store/auth-store'
import { PERMISSIONS } from '@/constants/permissions'
import { useIsFeatureEnabled } from '@/features/features/hooks/use-enabled-features'
import {
  useApplyHouseholdCredit,
  useCreatePayment,
  useUpdatePayment,
  useAssessments,
  useBillingPeriods,
  useChargeTypes,
  useFinanceResidentOptions,
  useHouseholdCredits,
  useMyHouseholdCredits,
} from '@/features/finance/hooks/use-finance'
import {
  paymentSchema,
  PAYMENT_METHODS,
  type PaymentFormValues,
} from '@/features/finance/validation/finance'
import type {
  CreatePaymentInput,
  HouseholdCreditApplyInput,
  Payment,
  PaymentMethod,
} from '@/features/finance/types/finance'
import { formatCurrency, formatDateTime, toTitleCase } from '@/lib/format'
import { SummaryConfirmDialog } from '@/components/shared/summary-confirm-dialog'
import { toast } from '@/components/ui/sonner'
import { paymentMethodsService } from '@/features/finance/services/finance'
import { ActivePaymentMethods } from '@/features/finance/components/payment-methods-manager'
import { PaymentReceiptDialog } from '@/features/finance/components/payment-receipt-dialog'

interface PaymentFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  payment?: Payment | null
  preselectAssessmentId?: string | null
  selfPay?: SelfPayInfo | null
}

export interface SelfPayInfo {
  residentId: string
  residentLabel: string
  householdId: string | null
}

interface PayableItem {
  key: string
  kind: 'assessment' | 'billing-period'
  id: string
  label: string
  amount: number
}

interface PendingPayment {
  input: CreatePaymentInput
  itemLabels: string[]
  creditAmount?: number
  creditSettlement?: HouseholdCreditApplyInput
}

const PAYABLE_STATUSES = new Set(['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'])

export function PaymentFormDialog({
  open,
  onOpenChange,
  payment,
  preselectAssessmentId,
  selfPay,
}: PaymentFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <PaymentFormDialogContent
          payment={payment}
          preselectAssessmentId={preselectAssessmentId}
          selfPay={selfPay}
          onOpenChange={onOpenChange}
        />
      ) : null}
    </Dialog>
  )
}

function PaymentFormDialogContent({
  onOpenChange,
  payment,
  preselectAssessmentId,
  selfPay,
}: {
  onOpenChange: (open: boolean) => void
  payment?: Payment | null
  preselectAssessmentId?: string | null
  selfPay?: SelfPayInfo | null
}) {
  const isEdit = Boolean(payment)
  const createPayment = useCreatePayment()
  const updatePayment = useUpdatePayment()
  const applyCreditMutation = useApplyHouseholdCredit()
  const creditsEnabled = useIsFeatureEnabled('household-credit')
  const canViewCredits = useHasPermission(PERMISSIONS.creditView)
  const canViewOwnCredits = useHasPermission(PERMISSIONS.creditViewOwn)
  const [applyCredit, setApplyCredit] = useState(!isEdit)

  const initialHouseholdId =
    payment?.resident?.householdId ?? selfPay?.householdId ?? null
  const [householdId, setHouseholdId] = useState<string | null>(
    initialHouseholdId,
  )
  const [residentLabel, setResidentLabel] = useState<string>(() => {
    const resident = payment?.resident
    if (resident) {
      return (
        [resident.firstName, resident.lastName].filter(Boolean).join(' ') || ''
      )
    }
    return selfPay?.residentLabel ?? ''
  })
  const [selected, setSelected] = useState<Set<string>>(() => {
    const ids = new Set<string>()
    payment?.allocations?.forEach((allocation) => {
      if (!allocation.reversedAt) ids.add(allocation.assessmentId)
    })
    if (preselectAssessmentId) ids.add(preselectAssessmentId)
    return ids
  })
  const [uploading, setUploading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pending, setPending] = useState<PendingPayment | null>(null)
  const [receiptId, setReceiptId] = useState<string | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [proof, setProof] = useState<{
    fileId: string
    url: string
    name: string
  } | null>(
    payment?.proofFileId && payment.proofUrl
      ? {
          fileId: payment.proofFileId,
          url: payment.proofUrl,
          name: 'Payment proof',
        }
      : null,
  )

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      residentId: payment?.resident?.id ?? selfPay?.residentId ?? '',
      amount: payment ? Number(payment.amount) : 0,
      paymentDate: payment?.paymentDate
        ? new Date(payment.paymentDate).toISOString().slice(0, 16)
        : '',
      method: payment?.method ?? 'CASH',
      referenceNumber: payment?.referenceNumber ?? '',
      remarks: payment?.remarks ?? '',
      chargeTypeId: payment?.chargeType?.id ?? '',
      assessmentId: '',
      billingPeriodIds:
        payment?.allocations
          ?.filter((allocation) => !allocation.reversedAt)
          .map((allocation) => allocation.assessmentId) ?? [],
      allocations:
        payment?.allocations
          ?.filter((allocation) => !allocation.reversedAt)
          .map((allocation) => ({
            assessmentId: allocation.assessmentId,
            amount: Number(allocation.allocatedAmount),
          })) ?? [],
      proofFileId: payment?.proofFileId ?? '',
      proofUrl: payment?.proofUrl ?? '',
      advanceMonths: undefined,
    },
  })

  const selectedMethod = form.watch('method')
  const advanceMonths = form.watch('advanceMonths')

  const showTransferInstructions =
    selectedMethod === 'GCASH' ||
    selectedMethod === 'MAYA' ||
    selectedMethod === 'BANK_TRANSFER'

  const { data: walletMethods } = useQuery({
    queryKey: ['payment-methods', 'active'],
    queryFn: () => paymentMethodsService.listActive(),
    enabled: showTransferInstructions,
  })

  // Eligible items for the resident's household
  const { data: assessmentData } = useAssessments({
    page: 1,
    limit: 100,
    ...(householdId ? { householdId } : {}),
  })

  const { data: periodData } = useBillingPeriods({ page: 1, limit: 100 })
  const { data: chargeTypeData } = useChargeTypes({ page: 1, limit: 100 })

  const advanceChargeTypes = useMemo(
    () =>
      new Set(
        (chargeTypeData?.items ?? [])
          .filter((item) => item.isActive && item.allowAdvancePayment)
          .map((item) => item.id),
      ),
    [chargeTypeData],
  )

  const items: PayableItem[] = useMemo(() => {
    const assessmentItems: PayableItem[] = (assessmentData?.items ?? [])
      .filter((assessment) => PAYABLE_STATUSES.has(assessment.status))
      .map((assessment) => ({
        key: `assessment:${assessment.id}`,
        kind: 'assessment' as const,
        id: assessment.id,
        label: `${assessment.assessmentNumber} · ${assessment.title}`,
        amount: Math.max(
          Number(assessment.amount) - Number(assessment.paidAmount ?? 0),
          0,
        ),
      }))
      .filter((item) => item.amount > 0)

    const periodItems: PayableItem[] = (periodData?.items ?? [])
      .filter(
        (period) =>
          period.status === 'OPEN' &&
          advanceChargeTypes.has(period.chargeType.id),
      )
      .map((period) => ({
        key: `period:${period.id}`,
        kind: 'billing-period' as const,
        id: period.id,
        label: `${period.label} (advance)`,
        amount: Number(period.amount),
      }))

    return [...assessmentItems, ...periodItems]
  }, [assessmentData, periodData, advanceChargeTypes])

  const selectedItems = items.filter((item) => selected.has(item.key))
  const totalAmount = selectedItems.reduce((sum, item) => sum + item.amount, 0)

  const canReadOwnCredits =
    canViewOwnCredits && selfPay != null && selfPay.householdId === householdId
  const canUseCredit =
    creditsEnabled && !isEdit && Boolean(householdId) &&
    (canReadOwnCredits || canViewCredits) && !advanceMonths &&
    selectedItems.every((item) => item.kind === 'assessment')
  const readOwnCredits = canUseCredit && canReadOwnCredits
  const ownCredits = useMyHouseholdCredits({ enabled: readOwnCredits })
  const officerCredits = useHouseholdCredits(
    { householdId: householdId ?? undefined },
    { enabled: canUseCredit && !readOwnCredits && canViewCredits },
  )
  const creditQuery = readOwnCredits ? ownCredits : officerCredits
  const creditLoading = canUseCredit && (creditQuery.isPending || creditQuery.isFetching)
  const creditError = canUseCredit && creditQuery.isError
  const waitingForCredit = applyCredit && selectedItems.length > 0 &&
    (creditLoading || creditError)
  const creditRecords = readOwnCredits ? ownCredits.data?.credits : officerCredits.data
  const availableCredit = (creditRecords ?? [])
    .filter((credit) => credit.householdId === householdId)
    .reduce((sum, credit) => sum + Math.max(0, Number(credit.balance)), 0)
  const effectiveApplyCredit = canUseCredit && applyCredit
  const creditApplied = effectiveApplyCredit
    ? Math.min(availableCredit, totalAmount)
    : 0
  const payable = Math.max(totalAmount - creditApplied, 0)
  const settleByCredit =
    effectiveApplyCredit && selectedItems.length > 0 && payable <= 0.005

  useEffect(() => {
    if (!isEdit) {
      form.setValue('amount', payable, { shouldValidate: true })
    }
  }, [totalAmount, form, isEdit, payable])

  const toggleItem = (key: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const handleProofUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    setUploading(true)
    try {
      const result = await documentsService.upload(file)
      const next = {
        fileId: result.id,
        url: result.url,
        name: result.originalName,
      }
      setProof(next)
      form.setValue('proofFileId', next.fileId, { shouldValidate: true })
      form.setValue('proofUrl', next.url, { shouldValidate: true })
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = (values: PaymentFormValues) => {
    if (settleByCredit || waitingForCredit) return
    const assessments = selectedItems
      .filter((item) => item.kind === 'assessment')
      .map((item) => ({ assessmentId: item.id, amount: item.amount }))
    const billingPeriodIds = selectedItems
      .filter((item) => item.kind === 'billing-period')
      .map((item) => item.id)

    const input = {
      residentId: values.residentId,
      amount: values.amount,
      paymentDate: new Date(values.paymentDate).toISOString(),
      method: values.method as PaymentMethod,
      referenceNumber: values.referenceNumber || undefined,
      remarks: values.remarks || undefined,
      allocations: assessments.length > 0 ? assessments : undefined,
      billingPeriodIds:
        billingPeriodIds.length > 0 ? billingPeriodIds : undefined,
      proofFileId: values.proofFileId || undefined,
      proofUrl: values.proofUrl || undefined,
      advanceMonths: values.advanceMonths || undefined,
      applyCredit: creditApplied > 0 || undefined,
    }

    setPending({
      input,
      itemLabels: selectedItems.map((item) => item.label),
      creditAmount: effectiveApplyCredit ? creditApplied : undefined,
    })
    setConfirmOpen(true)
  }

  const handleSettleSubmit = () => {
    if (!householdId || !settleByCredit || waitingForCredit) return
    const assessments = selectedItems
      .filter((item) => item.kind === 'assessment')
      .map((item) => ({ assessmentId: item.id, amount: item.amount }))
    setPending({
      itemLabels: selectedItems.map((item) => item.label),
      creditAmount: creditApplied,
      creditSettlement: { householdId, allocations: assessments },
      input: {
        residentId: form.getValues('residentId'),
        amount: totalAmount,
        paymentDate: new Date(
          form.getValues('paymentDate') || Date.now(),
        ).toISOString(),
        method: form.getValues('method') as PaymentMethod,
        allocations: assessments.length > 0 ? assessments : undefined,
      },
    })
    setConfirmOpen(true)
  }

  const confirmSave = () => {
    if (!pending) return
    if (pending.creditAmount !== undefined && (
      waitingForCredit || pending.creditAmount !== creditApplied
    )) {
      setConfirmOpen(false)
      toast.error('Check the household credit and review the amount again.')
      return
    }
    if (pending.creditSettlement) {
      applyCreditMutation.mutate(
        pending.creditSettlement,
        {
          onSuccess: ({ totalApplied }) => {
            setConfirmOpen(false)
            onOpenChange(false)
            if (Number(totalApplied) + 0.005 < pending.input.amount) {
              toast.warning(
                `${formatCurrency(totalApplied)} in credit applied. Check your remaining balance.`,
              )
            } else {
              toast.success('Household credit was applied to the selected items.')
            }
          },
        },
      )
    } else if (isEdit && payment) {
      updatePayment.mutate(
        { id: payment.id, input: pending.input },
        {
          onSuccess: () => {
            setConfirmOpen(false)
            onOpenChange(false)
          },
        },
      )
    } else {
      createPayment.mutate(pending.input, {
        onSuccess: (createdPayment) => {
          setConfirmOpen(false)
          onOpenChange(false)
          if (createdPayment?.id) {
            setReceiptId(createdPayment.id)
            toast.success('Payment recorded and awaiting verification.', {
              action: {
                label: 'View receipt',
                onClick: () => setReceiptOpen(true),
              },
            })
          } else {
            toast.success('Payment recorded and awaiting verification.')
          }
        },
      })
    }
  }

  const isSubmitting =
    createPayment.isPending || updatePayment.isPending || applyCreditMutation.isPending

  return (
    <>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Edit payment' : 'Record payment'}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update payment metadata. Items can only be changed while pending verification.'
              : 'Select the assessments or billing periods this payment covers.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Method</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PAYMENT_METHODS.map((method) => (
                          <SelectItem key={method} value={method}>
                            {method.replace(/_/g, ' ')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {creditsEnabled ? (
                <FormField
                  control={form.control}
                  name="advanceMonths"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Advance months (optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          placeholder="e.g. 3"
                          value={field.value || ''}
                          onChange={(event) => field.onChange(event.target.valueAsNumber || undefined)}
                        />
                      </FormControl>
                      <FormDescription>
                        Enter months with an amount to submit an advance payment. An officer will verify it.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </div>
            {showTransferInstructions && (
              <div className="rounded-lg border bg-muted/30 p-3">
                <p className="mb-2 text-sm font-medium">
                  How to pay via{' '}
                  {selectedMethod === 'GCASH'
                    ? 'GCash'
                    : selectedMethod === 'MAYA'
                      ? 'Maya'
                      : 'bank transfer'}
                </p>
                <ActivePaymentMethods methods={walletMethods} />
              </div>
            )}
            <FormField
              control={form.control}
              name="residentId"
              render={({ field }) =>
                selfPay && !isEdit ? (
                  <FormItem>
                    <FormLabel>Resident</FormLabel>
                    <FormControl>
                      <div className="flex min-h-9 items-center rounded-md border bg-muted/40 px-3 text-sm font-medium">
                        {residentLabel}
                      </div>
                    </FormControl>
                    <FormDescription>
                      This payment is applied to your household&apos;s billing
                      on behalf of {residentLabel}, so no selection is needed.
                    </FormDescription>
                  </FormItem>
                ) : (
                  <FormItem>
                    <FormLabel>Resident</FormLabel>
                    <FormControl>
                      <ResidentSelect
                        value={field.value}
                        onChange={field.onChange}
                        useOptions={useFinanceResidentOptions}
                        onSelect={(resident) => {
                          setHouseholdId(resident.householdId)
                          setResidentLabel(
                            [resident.firstName, resident.lastName]
                              .filter(Boolean)
                              .join(' '),
                          )
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )
              }
            />

            {!isEdit && householdId ? (
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">What is this payment for?</p>
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"
                    >
                      <span className="flex items-center gap-2">
                        <Checkbox
                          checked={selected.has(item.key)}
                          onCheckedChange={() => toggleItem(item.key)}
                        />
                        <span>{item.label}</span>
                      </span>
                      <span className="font-medium">
                        {formatCurrency(item.amount)}
                      </span>
                    </label>
                  ))}
                  {items.length === 0 ? (
                    <p className="px-2 py-3 text-sm text-muted-foreground">
                      No outstanding assessments or advance billing periods
                      found for this household.
                    </p>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  Total selected:{' '}
                  <span className="font-semibold text-foreground">
                    {formatCurrency(totalAmount)}
                  </span>
                </p>
                {creditsEnabled ? (
                  <div className="space-y-1.5 border-t pt-2">
                    {canUseCredit ? (
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <Checkbox
                          checked={applyCredit}
                          onCheckedChange={(checked) =>
                            setApplyCredit(checked === true)
                          }
                        />
                        Apply household credit
                        {!creditLoading && !creditError
                          ? ` (${formatCurrency(availableCredit)} available)`
                          : null}
                      </label>
                    ) : selectedItems.some((item) => item.kind === 'billing-period') || advanceMonths ? (
                      <p className="text-xs text-muted-foreground">
                        Household credit can&apos;t be applied while an advance
                        billing period is selected.
                      </p>
                    ) : null}
                    {creditLoading ? (
                      <p role="status" className="text-xs text-muted-foreground">
                        Checking household credit…
                      </p>
                    ) : creditError ? (
                      <div className="flex items-center gap-2 text-sm" role="alert">
                        <span>Couldn&apos;t check household credit.</span>
                        <Button type="button" variant="outline" size="sm" onClick={() => void creditQuery.refetch()}>
                          Retry
                        </Button>
                      </div>
                    ) : null}
                    {!creditLoading && !creditError && creditApplied > 0 ? (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          Credit applied
                        </span>
                        <span className="font-medium text-emerald-600">
                          −{formatCurrency(creditApplied)}
                        </span>
                      </div>
                    ) : null}
                    {!creditLoading && !creditError && creditApplied > 0 ? (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          Net to pay
                        </span>
                        <span className="font-semibold">
                          {formatCurrency(payable)}
                        </span>
                      </div>
                    ) : null}
                    {settleByCredit && !waitingForCredit ? (
                      <p className="text-xs text-muted-foreground">
                        The full amount is covered by household credit.
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="0.00"
                        value={field.value || ''}
                        onChange={(event) =>
                          field.onChange(event.target.valueAsNumber)
                        }
                      />
                    </FormControl>
<FormDescription>
                {creditApplied > 0
                  ? `In PHP. Equals your selected items after applying household credit (${formatCurrency(creditApplied)}).`
                  : 'In PHP. Must equal the total of selected items (' +
                    formatCurrency(totalAmount) +
                    ').'}
              </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paymentDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment date</FormLabel>
                    <FormControl>
                      <DateTimePicker
                        value={field.value}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="referenceNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reference number</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. GCash receipt no. (optional)"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="remarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Remarks</FormLabel>
                  <FormControl>
                    <Input placeholder="Optional notes" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>Proof of payment</FormLabel>
              {proof ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                  <span className="truncate text-muted-foreground">
                    <Upload className="mr-1 inline h-4 w-4" />
                    {proof.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setProof(null)
                      form.setValue('proofFileId', '', { shouldValidate: true })
                      form.setValue('proofUrl', '', { shouldValidate: true })
                    }}
                  >
                    <X className="h-4 w-4" />
                    <span className="sr-only">Remove proof</span>
                  </Button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground hover:bg-accent">
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {uploading ? 'Uploading…' : 'Upload receipt or screenshot'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="sr-only"
                    onChange={handleProofUpload}
                    disabled={uploading}
                  />
                </label>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type={settleByCredit ? 'button' : 'submit'}
                onClick={settleByCredit ? handleSettleSubmit : undefined}
                disabled={
                  createPayment.isPending ||
                  updatePayment.isPending ||
                  applyCreditMutation.isPending ||
                  waitingForCredit ||
                  uploading
                }
              >
                {applyCreditMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Applying credit…
                  </>
                ) : settleByCredit ? (
                  'Settle with household credit'
                ) : isEdit ? (
                  'Save changes'
                ) : (
                  'Record payment'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>

      <SummaryConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={isEdit ? 'Confirm payment changes' : 'Confirm payment'}
        description={
          isEdit
            ? 'Review the details before saving. Allocated items can only change while the payment is pending verification.'
            : pending?.creditSettlement
              ? 'Review the dues covered by household credit before applying it.'
              : 'Review the payment details before recording. This payment will wait for verification.'
        }
        loading={isSubmitting}
        confirmLabel={isEdit ? 'Save changes' : pending?.creditSettlement ? 'Apply household credit' : 'Record payment'}
        onConfirm={confirmSave}
        rows={[
          {
            label: 'Resident',
            value: residentLabel || pending?.input.residentId || '—',
          },
          {
            label: 'Amount to pay',
            value: formatCurrency(pending?.creditSettlement ? 0 : pending?.input.amount),
          },
          {
            label: 'Settlement',
            value: pending?.creditSettlement ? 'Household credit (full)' : 'Payment',
          },
          ...(pending?.creditAmount
            ? [{ label: 'Household credit applied', value: formatCurrency(pending.creditAmount) }]
            : []),
          {
            label: 'Method',
            value: pending?.input.method
              ? toTitleCase(pending.input.method)
              : '—',
          },
          {
            label: 'Payment date',
            value: pending?.input.paymentDate
              ? formatDateTime(pending.input.paymentDate)
              : '—',
          },
          {
            label: 'Covers',
            value:
              pending?.itemLabels.length
                ? pending.itemLabels.join(' · ')
                : 'No items allocated (unallocated payment)',
          },
          {
            label: 'Reference / remarks',
            value:
              [pending?.input.referenceNumber, pending?.input.remarks]
                .filter(Boolean)
                .join(' · ') || '—',
          },
          { label: 'Proof', value: pending?.input.proofFileId ? 'Attached' : 'None' },
        ]}
      />

      <PaymentReceiptDialog
        paymentId={receiptId}
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
      />
    </>
  )
}
