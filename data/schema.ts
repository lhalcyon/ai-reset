import { z } from 'zod';

export const ProviderIdSchema = z.enum(['openai', 'anthropic', 'google']);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const SupportedLangSchema = z.enum(['zh-CN', 'zh-TW', 'en', 'ja']);
export type SupportedLang = z.infer<typeof SupportedLangSchema>;

export const EventTypeSchema = z.enum([
  'quota_reset',      // Direct quota reset (额度重置)
  'reset_card',       // Manual reset card / voucher (重置卡)
  'multiplier_boost', // Periodic / temporary 2x/3x or discounted burn rate (多倍额度/折扣)
  'bonus_credit',     // Standalone bonus pool or dollar credit (独立赠金/额外额度包)
  'promo_unlock',     // Free / cross-tier feature or model unlock (限时免费/跨档解锁)
  'policy_change',    // Reset cycle or quota policy update (周期与规则变更)
]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const DateBehaviorSchema = z.enum([
  'fixed',     // Locked original cycle, no shift (锁定不顺延)
  'shifted',   // Shifts/restarts next reset date from trigger/activation (重置后顺延)
  'rolling',   // Rolling window starts from next use (滑动窗口顺延)
  'recurring', // Periodic recurring window e.g. weekend/off-peak 2x (定期循环生效)
  'one_time',  // Standalone pool/unlock, does not alter cycle (独立池不改周期)
]);
export type DateBehavior = z.infer<typeof DateBehaviorSchema>;

export const TriggerTypeSchema = z.enum(['auto', 'manual']);
export type TriggerType = z.infer<typeof TriggerTypeSchema>;

export const VerificationSchema = z.enum(['official', 'community', 'baseline']);
export type Verification = z.infer<typeof VerificationSchema>;

export const EventStatusSchema = z.enum(['confirmed', 'upcoming']);
export type EventStatus = z.infer<typeof EventStatusSchema>;

export const ConsumptionOrderSchema = z.enum([
  'prioritize_bonus',
  'after_base',
  'replaces_current',
  'not_applicable',
]);
export type ConsumptionOrder = z.infer<typeof ConsumptionOrderSchema>;

export const LocalizedEventCopySchema = z.object({
  title: z.string().min(2).max(140),
  summary: z.string().min(4).max(400),
  shiftNote: z.string().min(4).max(320),
});

export const RecurrenceRuleSchema = z.object({
  frequency: z.enum(['weekly', 'daily']),
  byWeekday: z.array(z.number().int().min(0).max(6)).optional(), // 0=Sun..6=Sat
  untilUtc: z.string().datetime().optional(),
  windowLabel: z.record(SupportedLangSchema, z.string()).optional(),
});

export const CalendarEventSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  provider: ProviderIdSchema,
  eventType: EventTypeSchema,
  dateBehavior: DateBehaviorSchema,
  trigger: TriggerTypeSchema,
  verification: VerificationSchema,
  status: EventStatusSchema.optional().default('confirmed'),
  timeTbd: z.boolean().optional().default(false),
  startAtUtc: z.string().datetime(),
  endAtUtc: z.string().datetime().nullable().optional(),
  expiresAtUtc: z.string().datetime().nullable().optional(),
  plans: z.array(z.string().min(1)).min(1),
  benefitValue: z.string().max(48).nullable().optional(), // e.g., "2x", "0.5x", "$50", "100% Reset"
  consumptionOrder: ConsumptionOrderSchema.optional().default('not_applicable'),
  recurrence: RecurrenceRuleSchema.nullable().optional(),
  sources: z.array(z.string().url()).default([]),
  copy: z.object({
    'zh-CN': LocalizedEventCopySchema,
    'zh-TW': LocalizedEventCopySchema,
    en: LocalizedEventCopySchema,
    ja: LocalizedEventCopySchema,
  }),
});
export type CalendarEvent = z.infer<typeof CalendarEventSchema>;

export const MonthlyEventsFileSchema = z.object({
  month: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/),
  events: z.array(CalendarEventSchema),
});
export type MonthlyEventsFile = z.infer<typeof MonthlyEventsFileSchema>;

export const ProviderPlanRuleSchema = z.object({
  plan: z.string(),
  cycleHours: z.number().positive().nullable(),
  cycleDays: z.number().positive().nullable(),
  defaultBehavior: DateBehaviorSchema,
  ruleSummary: z.object({
    'zh-CN': z.string(),
    'zh-TW': z.string(),
    en: z.string(),
    ja: z.string(),
  }),
});

export const ProviderInfoSchema = z.object({
  id: ProviderIdSchema,
  name: z.string(),
  products: z.string(),
  officialStatusUrl: z.string().url(),
  officialPricingUrl: z.string().url(),
  regularRule: z.object({
    'zh-CN': z.string(),
    'zh-TW': z.string(),
    en: z.string(),
    ja: z.string(),
  }),
  plans: z.array(ProviderPlanRuleSchema),
});
export type ProviderInfo = z.infer<typeof ProviderInfoSchema>;

export const ProvidersFileSchema = z.object({
  providers: z.array(ProviderInfoSchema),
});

export const MetaSchema = z.object({
  trackingStartMonth: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/),
  syncIntervalHours: z.number().int().positive(),
  lastSyncedAtUtc: z.string().datetime(),
  lastSyncEngine: z.string(),
  monitoredSourcesCount: z.number().int().nonnegative(),
  repoUrl: z.string().url().optional(),
});
export type MetaInfo = z.infer<typeof MetaSchema>;
