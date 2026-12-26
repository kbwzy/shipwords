import { openBillingPortal, useAccount } from '@shipwords/core/react/account';
import { getRouteApi, Link } from '@tanstack/react-router';
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { authClient } from '~/lib/auth';
import { m } from '~/paraglide/messages.js';
import { openPricing } from '~/site/pricing';
import site from '../../site.config';

// Account is a dialog like pricing: it only holds credits, my creations, orders and sign out, not worth leaving the page for.
// The /account page stays for no-JS visitors and direct links, sharing AccountPanel.

const OPEN_EVENT = 'site:account';
/** With credit packs only there is no subscription to manage, so the Customer Portal link is hidden. */
const SELLS_SUBSCRIPTIONS = site.products.some((p) => p.kind === 'subscription');

export function openAccount() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/** Link to the account: opens the dialog with JS, falls back to /account without. */
export function AccountLink({
  className,
  title,
  children,
}: {
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <a
      href="/account"
      className={className}
      aria-label={m.common_account_label()}
      title={title}
      onClick={(e: MouseEvent) => {
        e.preventDefault();
        openAccount();
      }}
    >
      {children}
    </a>
  );
}

const root = getRouteApi('__root__');
const date = (ms: number) => new Date(ms).toLocaleDateString();
const productName = (productId: string) => site.products.find((p) => p.id === productId)?.name ?? productId;
const money = (amount: number, currency: string) => `${(amount / 100).toFixed(2)} ${currency.toUpperCase()}`;

type Order = NonNullable<ReturnType<typeof useAccount>['data']>['orders'][number];

/** Status of a paid order: dispute first, then refund; a won dispute shows as paid. */
function orderStatus(order: Order) {
  if (order.dispute === 'open') return m.common_account_status_disputed();
  if (order.dispute === 'lost') return m.common_account_status_charged_back();
  if (order.amountPaid > 0 && order.amountRefunded >= order.amountPaid)
    return m.common_account_status_refunded();
  if (order.amountRefunded > 0) {
    return m.common_account_status_partly_refunded({ amount: money(order.amountRefunded, order.currency) });
  }
  return m.common_account_status_paid();
}

type PoseResult = {
  id: string;
  status: string;
  createdAt: number;
  resultUrl?: string;
};

const POSE_PENDING = new Set([
  'accepted',
  'preparing',
  'quoted',
  'submitting',
  'submitted',
  'result_pending',
]);
const isPosePending = (status: string) => POSE_PENDING.has(status);

/** Recent pose results for the signed-in user; running jobs keep polling and become links when done. */
function MyResults() {
  const jobs = usePoseResults();
  return (
    <div className="account-card">
      <h3>{m.common_results_title()}</h3>
      {jobs && jobs.length > 0 ? (
        <ul className="orders">
          {jobs.map((job) => (
            <li key={job.id}>
              {date(job.createdAt)} ·{' '}
              {job.status === 'succeeded' && job.resultUrl ? (
                <a href={job.resultUrl} target="_blank" rel="noopener">
                  {m.common_results_open()}
                </a>
              ) : job.status === 'failed' ? (
                m.common_results_failed()
              ) : job.status === 'canceled' ? (
                m.common_results_canceled()
              ) : isPosePending(job.status) ? (
                m.common_results_generating()
              ) : (
                m.common_results_attention()
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{m.common_results_none()}</p>
      )}
    </div>
  );
}

function usePoseResults(): PoseResult[] | null {
  const [jobs, setJobs] = useState<PoseResult[] | null>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const upsert = useRef((job: PoseResult) => {
    setJobs((list) => {
      if (!list) return list;
      const previous = list.find((item) => item.id === job.id);
      const merged: PoseResult = {
        ...previous,
        ...job,
        createdAt: Number.isFinite(job.createdAt) ? job.createdAt : (previous?.createdAt ?? Date.now()),
      };
      return [merged, ...list.filter((item) => item.id !== job.id)].sort((a, b) => b.createdAt - a.createdAt);
    });
  });

  useEffect(() => {
    let cancelled = false;
    const watch = (id: string) => {
      const tick = async () => {
        if (cancelled) return;
        try {
          const response = await fetch(`/api/pose/jobs/${id}`, { cache: 'no-store' });
          if (response.ok) {
            const next = (await response.json()) as PoseResult;
            upsert.current(next);
            if (!isPosePending(next.status)) {
              timers.current.delete(id);
              return;
            }
          }
        } catch {
          // Keep polling through network blips.
        }
        timers.current.set(id, setTimeout(tick, 2500));
      };
      timers.current.set(id, setTimeout(tick, 2500));
    };
    void fetch('/api/pose/jobs', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { jobs: [] }))
      .then((value) => {
        if (cancelled) return;
        const data = value as { jobs: PoseResult[] };
        setJobs(data.jobs);
        for (const job of data.jobs) if (isPosePending(job.status)) watch(job.id);
      })
      .catch(() => undefined);
    const pending = timers.current;
    return () => {
      cancelled = true;
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  return jobs;
}

/** Account content; in the dialog, onLeave closes it before opening the pricing dialog. */
export function AccountPanel({
  heading: Heading = 'h1',
  onLeave,
}: {
  heading?: 'h1' | 'h2';
  onLeave?: () => void;
}) {
  const config = root.useLoaderData() as unknown as { googleClientId?: string | null } | undefined;
  const googleClientId = config?.googleClientId ?? null;
  const { data, loading } = useAccount();

  if (loading) return <p className="muted">{m.common_account_loading()}</p>;
  if (!data) {
    return (
      <p>
        <Link to="/login" search={{ next: '/account' }}>
          {m.common_account_sign_in()}
        </Link>{' '}
        {m.common_account_sign_in_after()}
      </p>
    );
  }
  const subscription = data.subscription;
  return (
    <>
      <Heading id="account-title">{m.common_account_heading()}</Heading>
      <p className="muted">{m.common_account_signed_in_as({ email: data.user.email })}</p>

      <div className="account-card">
        <h3>{m.common_account_credits()}</h3>
        <p className="balance">{Math.max(0, data.balance.available).toLocaleString()}</p>
        {data.balance.debt > 0 && (
          <p className="muted">{m.common_account_debt({ debt: data.balance.debt })}</p>
        )}
        {data.balance.nextExpiry && (
          <p className="muted">
            {m.common_account_expiry({
              amount: data.balance.nextExpiry.amount,
              date: date(data.balance.nextExpiry.at),
            })}
          </p>
        )}
        <button
          type="button"
          className="primary"
          onClick={() => {
            onLeave?.();
            openPricing('account');
          }}
        >
          {m.common_account_get_more()}
        </button>
      </div>

      {SELLS_SUBSCRIPTIONS && (
        <div className="account-card">
          <h3>{m.common_account_subscription()}</h3>
          {subscription ? (
            <p>
              {productName(subscription.productId)} · {subscription.status}
              {subscription.currentPeriodEnd &&
                ` · ${(subscription.cancelAtPeriodEnd ? m.common_account_subscription_ends : m.common_account_subscription_renews)({ date: date(subscription.currentPeriodEnd) })}`}
            </p>
          ) : (
            <p className="muted">{m.common_account_no_subscription()}</p>
          )}
          {data.orders.length > 0 && (
            <button type="button" onClick={() => void openBillingPortal('/account')}>
              {m.common_account_manage_billing()}
            </button>
          )}
        </div>
      )}

      <MyResults />

      <div className="account-card">
        <h3>{m.common_account_orders()}</h3>
        {data.orders.length > 0 ? (
          <ul className="orders">
            {data.orders.map((order) => (
              <li key={order.id}>
                {date(order.createdAt)} · {productName(order.productId)} ·{' '}
                {money(order.amountPaid, order.currency)} · {orderStatus(order)}
                {data.receiptsSupported && (
                  <>
                    {' '}
                    ·{' '}
                    <a
                      href={`/api/billing/receipt?order=${encodeURIComponent(order.id)}`}
                      target="_blank"
                      rel="noopener"
                    >
                      {m.common_account_receipt()}
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{m.common_account_no_orders()}</p>
        )}
      </div>

      <button
        type="button"
        className="link-button account-signout"
        onClick={() =>
          void authClient(googleClientId)
            .signOut()
            .then(() => window.location.assign('/'))
        }
      >
        {m.common_account_sign_out()}
      </button>
    </>
  );
}

export function AccountDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  // Mount content only while open: each open refetches the balance, so it is current after generating or buying.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  function close() {
    dialog.current?.close();
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: clicking the backdrop is a mouse shortcut; keyboards close with native Esc.
    <dialog
      ref={dialog}
      className="dialog account-dialog"
      aria-labelledby="account-title"
      onClose={() => setOpen(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <button type="button" className="dialog-close" aria-label={m.common_close()} onClick={close}>
        ×
      </button>
      {open && <AccountPanel heading="h2" onLeave={close} />}
    </dialog>
  );
}
