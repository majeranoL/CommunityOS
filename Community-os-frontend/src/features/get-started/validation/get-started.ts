import { z } from 'zod'
import { publicImage } from '@/features/branding/site-identity'
const optionalPhone = z
  .string()
  .trim()
  .regex(
    /^(?:\+?[0-9]{7,15})?$/,
    'Enter 7–15 digits, optionally starting with +',
  )
  .optional()
const image = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (v) => !v || !!publicImage(v),
    'Use a public HTTPS URL or a static path such as /logo.png',
  )
  .optional()
const color = z
  .string()
  .regex(/^(?:#[0-9a-f]{6})?$/i, 'Use a six-digit hex color')
  .optional()
const line = (limit: number) =>
  z
    .string()
    .trim()
    .max(limit)
    // eslint-disable-next-line no-control-regex -- reject non-printable characters
    .regex(/^[^\x00-\x1F\x7F]*$/, 'Use a single line')
    .optional()
const appearanceFields = {
  siteName: line(100),
  siteDescription: line(240),
  logoUrl: image,
  faviconUrl: image,
  primaryColor: color,
  accentColor: color,
  optionalModuleCodes: z.array(z.string()).optional(),
}

const communityFields = {
  setupKey: z
    .string()
    .min(32, 'Enter the installation key from your server.')
    .max(256),
  displayName: z.string().trim().min(2, 'Community name is required').max(100),
  description: z.string().optional(),
  email: z.string().trim().email('Invalid email address').max(100),
  contactNumber: optionalPhone,
  address: z
    .string()
    .trim()
    .min(
      10,
      'Please provide a complete community address (street, city, and province).',
    )
    .max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72)
    .regex(
      /^(?=.*[A-Za-z])(?=.*\d).+$/,
      'Password must contain at least one letter and one number',
    ),
  confirmPassword: z.string(),
} satisfies Record<string, z.ZodTypeAny>

const ownerFields = {
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  phoneNumber: optionalPhone,
  block: z.string().trim().max(20).optional().or(z.literal('')),
  lot: z.string().trim().max(20).optional().or(z.literal('')),
  unit: z.string().trim().max(20).optional().or(z.literal('')),
  homeAddress: z.string().trim().max(255).optional().or(z.literal('')),
} satisfies Record<string, z.ZodTypeAny>

export const communityStepSchema = z.object(communityFields)

// Phase 5: the initial Community Account is not automatically linked to a
// Household/Resident, so unit details are optional.
export const ownerInfoStepSchema = z.object(ownerFields)

export const getStartedSchema = z
  .object({ ...communityFields, ...ownerFields, ...appearanceFields })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type GetStartedValues = z.infer<typeof getStartedSchema>
