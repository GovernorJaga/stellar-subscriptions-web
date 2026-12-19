"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { usePlans } from "@/hooks/usePlans";
import { PlanGrid, type SortBy, type SortOrder } from "@/components/plan/PlanGrid";
import { PlanSkeletonGrid } from "@/components/plan/PlanSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price", label: "Price" },
  { value: "interval", label: "Interval" },
];

const SORT_VALUES: SortBy[] = ["newest", "price", "interval"];
const ORDER_VALUES: SortOrder[] = ["asc", "desc"];

function parseSortBy(value: string | null): SortBy {
  return value && (SORT_VALUES as string[]).includes(value) ? (value as SortBy) : "newest";
}

function parseSortOrder(value: string | null): SortOrder {
  return value && (ORDER_VALUES as string[]).includes(value) ? (value as SortOrder) : "desc";
}

function parsePage(value: string | null): number {
  if (!value) return 0;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export default function PlansPage() {
  const plans = usePlans();
  const router = useRouter();
  const searchParams = useSearchParams();

  const sortBy = parseSortBy(searchParams.get("sort"));
  const sortOrder = parseSortOrder(searchParams.get("order"));
  const requestedPage = parsePage(searchParams.get("page"));

  const pageSize = 12;

  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("q") ?? "");

  useEffect(() => {
    setSearchTerm(searchParams.get("q") ?? "");
  }, [searchParams]);

  const filteredPlans = useMemo(() => {
    if (!plans.data) return [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return plans.data;
    return plans.data.filter((plan) => {
      const name = (plan.name ?? "").toLowerCase();
      const address = (plan.merchantAddress ?? "").toLowerCase();
      return name.includes(term) || address.includes(term);
    });
  }, [plans.data, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredPlans.length / pageSize));
  const page = Math.min(requestedPage, totalPages - 1);

  const updateUrl = (updates: { sort?: SortBy; order?: SortOrder; page?: number; q?: string }) => {
    const params = new URLSearchParams(searchParams);
    if (updates.sort !== undefined) {
      params.set("sort", updates.sort);
      params.delete("page");
    }
    if (updates.order !== undefined) params.set("order", updates.order);
    if (updates.page !== undefined) params.set("page", String(updates.page));
    if (updates.q !== undefined) {
      if (updates.q) {
        params.set("q", updates.q);
      } else {
        params.delete("q");
      }
      params.delete("page");
    }
    router.push(`?${params.toString()}`);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    updateUrl({ q: value });
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-fg">Plans</h1>
        <p className="max-w-2xl text-sm text-muted">
          Every plan currently accepting subscribers. Opening a plan shows exactly what you&apos;d authorize before you
          sign anything.
        </p>
      </header>

      {plans.error ? (
        <ErrorState error={plans.error} title="Couldn't load plans" onRetry={plans.reload} />
      ) : !plans.data ? (
        <PlanSkeletonGrid />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="plan-search" className="sr-only">
                Search plans
              </label>
              <input
                id="plan-search"
                type="search"
                placeholder="Search plans"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="rounded border border-border bg-surface px-3 py-2 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            <p aria-live="polite" className="text-sm text-muted">
              {filteredPlans.length} {filteredPlans.length === 1 ? "plan" : "plans"} found
            </p>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-by" className="text-sm font-medium text-muted">
                Sort by:
              </label>
              <select
                id="sort-by"
                value={sortBy}
                onChange={(e) => updateUrl({ sort: e.target.value as SortBy })}
                className="rounded border border-border bg-surface px-3 py-2 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-order" className="text-sm font-medium text-muted">
                Order:
              </label>
              <select
                id="sort-order"
                value={sortOrder}
                onChange={(e) => updateUrl({ order: e.target.value as SortOrder })}
                className="rounded border border-border bg-surface px-3 py-2 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>

            {filteredPlans.length > pageSize && (
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => updateUrl({ page: Math.max(0, page - 1) })}
                  disabled={page === 0}
                  className="rounded border border-border px-3 py-2 text-sm text-fg disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-muted">
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  onClick={() => updateUrl({ page: Math.min(totalPages - 1, page + 1) })}
                  disabled={page >= totalPages - 1}
                  className="rounded border border-border px-3 py-2 text-sm text-fg disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          <PlanGrid
            plans={filteredPlans}
            sortBy={sortBy}
            sortOrder={sortOrder}
            page={page}
            pageSize={pageSize}
            empty={
              searchTerm.trim() ? (
                <EmptyState
                  title="No matching plans"
                  description="No plans match your search. Try a different name or merchant address."
                />
              ) : (
                <EmptyState
                  title="No plans yet"
                  description="No merchant has published a plan on this network. Merchants can create one from their dashboard."
                  action={
                    <Link href="/merchant/plans/new" className="btn-secondary">
                      Create a plan
                    </Link>
                  }
                />
              )
            }
          />
        </>
      )}
    </div>
  );
}
