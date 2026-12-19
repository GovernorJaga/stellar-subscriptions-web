"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAsync } from "@/hooks/useAsync";
import { useWallet } from "@/hooks/useWallet";
import {
  getSubscription,
  getSubscriptionsByMerchantPage,
  getSubscriptionsBySubscriberPage,
} from "@/lib/contracts";

/** How long cached subscription data is considered fresh before a revalidation is forced. */
const SUBSCRIPTIONS_TTL_MS = 30_000;

type CacheEntry<T> = { data: T; updatedAt: number };

const SUBSCRIPTIONS_CACHE = new Map<string, CacheEntry<unknown>>();
const SUBSCRIPTIONS_INFLIGHT = new Map<string, Promise<unknown>>();

function cacheKey(scope: string, network: string, id: string | number): string {
  return `${scope}:${network}:${id}`;
}

function readCache<T>(key: string): T | undefined {
  const entry = SUBSCRIPTIONS_CACHE.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.updatedAt > SUBSCRIPTIONS_TTL_MS) return undefined;
  return entry.data as T;
}

function writeCache<T>(key: string, data: T): void {
  SUBSCRIPTIONS_CACHE.set(key, { data, updatedAt: Date.now() });
}

function fetchOnce<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const existing = SUBSCRIPTIONS_INFLIGHT.get(key);
  if (existing) return existing as Promise<T>;
  const promise = fetcher().finally(() => {
    SUBSCRIPTIONS_INFLIGHT.delete(key);
  });
  SUBSCRIPTIONS_INFLIGHT.set(key, promise);
  return promise;
}

/** Clears all cached subscription data and any in-flight requests. */
export function invalidateSubscriptions(): void {
  SUBSCRIPTIONS_CACHE.clear();
  SUBSCRIPTIONS_INFLIGHT.clear();
}

type PageFetcher<T> = (offset: number) => Promise<{ items: T[]; hasMore: boolean }>;

/**
 * Loads a paged history: the first page goes through the shared cache/in-flight
 * dedupe, subsequent pages are appended on demand via `loadMore`.
 */
function usePagedHistory<T>(key: string | null, fetcher: PageFetcher<T> | null, deps: unknown[]) {
  const firstPage = useAsync(
    key && fetcher ? () => fetchOnce(key, () => fetcher(0)) : null,
    deps,
    key
      ? {
          cacheKey: key,
          readCache: <R>() => readCache<R>(key),
          writeCache: <R>(data: R) => writeCache(key, data),
        }
      : undefined,
  );

  const [extraItems, setExtraItems] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const offsetRef = useRef(0);
  const loadingRef = useRef(false);
  const generationRef = useRef(0);

  // Reset pagination whenever the first page (or its identity) changes.
  useEffect(() => {
    generationRef.current += 1;
    offsetRef.current = 0;
    loadingRef.current = false;
    setExtraItems([]);
    setLoadingMore(false);
    const page = firstPage.data as { items: T[]; hasMore: boolean } | null | undefined;
    if (page) {
      offsetRef.current = page.items.length;
      setHasMore(page.hasMore);
    } else {
      setHasMore(false);
    }
  }, [firstPage.data, key]);

  const loadMore = useCallback(async () => {
    if (!fetcher || !key || loadingRef.current) return;
    const page = firstPage.data as { items: T[]; hasMore: boolean } | null | undefined;
    if (!page || !hasMore) return;
    loadingRef.current = true;
    setLoadingMore(true);
    const generation = generationRef.current;
    try {
      const next = await fetcher(offsetRef.current);
      if (generation !== generationRef.current) return;
      offsetRef.current += next.items.length;
      setExtraItems((prev) => [...prev, ...next.items]);
      setHasMore(next.hasMore && next.items.length > 0);
    } finally {
      if (generation === generationRef.current) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [fetcher, key, firstPage.data, hasMore]);

  const firstItems = (firstPage.data as { items: T[] } | null | undefined)?.items ?? [];
  const data = firstPage.data ? [...firstItems, ...extraItems] : firstPage.data;

  return { ...firstPage, data, hasMore, loadingMore, loadMore };
}

/** Subscriptions owned by `subscriber`; idle without a connected account. */
export function useSubscriptions(subscriber: string | null) {
  const { network } = useWallet();
  const key = subscriber ? cacheKey("subscriber", network, subscriber) : null;
  return usePagedHistory(
    key,
    subscriber
      ? (offset) => getSubscriptionsBySubscriberPage(network, subscriber, offset)
      : null,
    [network, subscriber],
  );
}

/** Subscriptions payable to `merchant`; idle without a connected account. */
export function useMerchantSubscriptions(merchant: string | null) {
  const { network } = useWallet();
  const key = merchant ? cacheKey("merchant", network, merchant) : null;
  return usePagedHistory(
    key,
    merchant ? (offset) => getSubscriptionsByMerchantPage(network, merchant, offset) : null,
    [network, merchant],
  );
}

/** One subscription, read fresh from the contract. */
export function useSubscription(id: number | null) {
  const { network } = useWallet();
  const key = id === null ? null : cacheKey("subscription", network, id);
  return useAsync(
    id !== null && key ? () => fetchOnce(key, () => getSubscription(network, id)) : null,
    [network, id],
    key
      ? {
          cacheKey: key,
          readCache: <T>() => readCache<T>(key),
          writeCache: <T>(data: T) => writeCache(key, data),
        }
      : undefined,
  );
}