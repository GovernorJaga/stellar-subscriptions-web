'use client';

import { useCallback } from 'react';
import RequireWallet from '@/components/wallet/RequireWallet';
import ErrorState from '@/components/ui/ErrorState';
import EmptyState from '@/components/ui/EmptyState';
import SubscriberTable from '@/components/merchant/SubscriberTable';
import ChargeAllButton from '@/components/merchant/ChargeAllButton';
import { useMerchantSubscriptions } from '@/hooks/useSubscriptions';

function MerchantSubscriptionsContent({ address }: { address: string }) {
  const {
    subscriptions,
    loading,
    loadingMore,
    hasMore,
    error,
    reload,
    loadMore,
  } = useMerchantSubscriptions(address);

  const handleReload = useCallback(() => {
    reload();
  }, [reload]);

  const handleLoadMore = useCallback(() => {
    loadMore();
  }, [loadMore]);

  if (loading) {
    return <div className="p-8 text-center text-muted">Loading your subscribers…</div>;
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load subscribers"
        message={error}
        onRetry={handleReload}
      />
    );
  }

  if (!subscriptions || subscriptions.length === 0) {
    return (
      <EmptyState
        title="No subscribers yet"
        description="When someone subscribes to one of your plans they will appear here. You can only charge within the cap and schedule they authorized."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Your subscribers</h2>
        <ChargeAllButton subscriptions={subscriptions} onCharged={handleReload} />
      </div>
      <p className="text-sm text-gray-600">
        Charges are limited to the cap and schedule each subscriber authorized. You cannot charge
        more than the cap or off schedule.
      </p>
      <SubscriberTable subscriptions={subscriptions} onChanged={handleReload} />
      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loadingMore ? 'Loading more…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function MerchantSubscriptionsPage() {
  return (
    <RequireWallet purpose="see your subscribers and charge them">
      {({ address }) => <MerchantSubscriptionsContent address={address} />}
    </RequireWallet>
  );
}