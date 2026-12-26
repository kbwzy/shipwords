import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// A durable admission record, independent of browser retries and Worker instances.
export const poseRequests = sqliteTable(
  'pose_requests',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id').notNull(),
    requestKey: text('request_key').notNull(),
    inputDigest: text('input_digest').notNull(),
    day: text('day').notNull(),
    // Nullable for rows created before the IP-prefix quota was introduced.
    ipHash: text('ip_hash'),
    // Nullable for guest trial rows; set for credit-billed requests by a signed-in user.
    userId: text('user_id'),
    status: text('status', {
      enum: [
        'accepted',
        'preparing',
        'quoted',
        'submitting',
        'submitted',
        'result_pending',
        'succeeded',
        'failed',
        'unknown',
      ],
    })
      .notNull()
      .default('accepted'),
    createdAt: integer('created_at').notNull(),
    upstreamJobId: text('upstream_job_id'),
    outputKey: text('output_key'),
    errorCode: text('error_code'),
    updatedAt: integer('updated_at'),
  },
  (table) => [
    uniqueIndex('pose_requests_owner_key_idx').on(table.ownerId, table.requestKey),
    index('pose_requests_day_idx').on(table.day),
    index('pose_requests_owner_day_idx').on(table.ownerId, table.day),
    index('pose_requests_ip_day_idx').on(table.ipHash, table.day),
    index('pose_requests_user_day_idx').on(table.userId, table.day),
  ],
);

// Claims are leases: stale workers may still finish, so all completion writes are
// fenced by claimToken and recovery must only perform safe known-ID operations.
export const poseRecoverySchedule = sqliteTable('pose_recovery_schedule', {
  requestId: text('request_id')
    .primaryKey()
    .references(() => poseRequests.id, { onDelete: 'cascade' }),
  claimToken: text('claim_token'),
  claimExpiresAt: integer('claim_expires_at').notNull().default(0),
  attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: integer('next_attempt_at').notNull().default(0),
});

export const orderAnalytics = sqliteTable('order_analytics', {
  orderId: text('order_id').primaryKey(),
  gaClientId: text('ga_client_id'),
  gaSessionId: text('ga_session_id'),
  createdAt: integer('created_at').notNull(),
});
