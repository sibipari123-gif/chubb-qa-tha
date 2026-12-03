import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected an ISO date');
const isoDateTime = z.string().datetime({ offset: true });

export const claimStatusSchema = z.enum([
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'CLOSED',
]);

export const userResponseSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(['CLAIMANT', 'ADMIN']),
  createdAt: isoDateTime,
});

export const claimResponseSchema = z.object({
  claimId: z.string().uuid(),
  userId: z.string().uuid(),
  incidentDate: isoDate,
  incidentLocation: z.string().min(5).max(200),
  description: z.string().min(10).max(1000),
  claimAmount: z.number().positive(),
  status: claimStatusSchema,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});

export const claimSummaryResponseSchema = claimResponseSchema.pick({
  claimId: true,
  incidentDate: true,
  description: true,
  claimAmount: true,
  status: true,
  createdAt: true,
});

export const claimSummaryListSchema = z.array(claimSummaryResponseSchema);

export const problemDetailSchema = z.object({
  type: z.string().optional(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  instance: z.string().optional(),
});

export const dashboardStatsSchema = z.object({
  totalUsers: z.number().int().nonnegative(),
  totalClaims: z.number().int().nonnegative(),
  claimsByStatus: z.record(z.string(), z.number().int().nonnegative()),
  cacheHit: z.boolean(),
  queryTimeMs: z.number().int().nonnegative(),
});
