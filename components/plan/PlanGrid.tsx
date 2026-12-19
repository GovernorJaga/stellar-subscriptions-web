import type { ReactNode } from "react";
import type { Plan } from "@/types";
import { PlanCard } from "./PlanCard";
import { normalizeTo30Days } from "@/lib/format";

export type SortBy = "price" | "interval" | "newest";
export type SortOrder = "asc" | "desc";

interface PlanGridProps {
  plans: Plan[];
  empty: ReactNode;
  sortBy?: SortBy;
  sortOrder?: SortOrder;
  page?: number;
  pageSize?: number;
}

function getSortKey(plan: Plan, sortBy: SortBy): string | number | bigint {
  switch (sortBy) {
    case "price":
      return normalizeTo30Days(plan.amountPerPeriod, plan.intervalLedgers);
    case "interval":
      return plan.intervalLedgers;
    case "newest":
      return plan.createdAt;
  }
}

function compareCost(a: Plan, b: Plan, sortOrder: SortOrder): number {
  const costA = normalizeTo30Days(a.amountPerPeriod, a.intervalLedgers);
  const costB = normalizeTo30Days(b.amountPerPeriod, b.intervalLedgers);
  const cmp = costA < costB ? -1 : costA > costB ? 1 : 0;
  return sortOrder === "desc" ? -cmp : cmp;
}

function comparePlans(a: Plan, b: Plan, sortBy: SortBy, sortOrder: SortOrder): number {
  const keyA = getSortKey(a, sortBy);
  const keyB = getSortKey(b, sortBy);

  let cmp = 0;
  if (typeof keyA === "number" && typeof keyB === "number") {
    cmp = keyA - keyB;
  } else if (typeof keyA === "bigint" && typeof keyB === "bigint") {
    cmp = keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
  }

  return sortOrder === "desc" ? -cmp : cmp;
}

export function PlanGrid({
  plans,
  empty,
  sortBy = "newest",
  sortOrder = "desc",
  page = 0,
  pageSize = 12,
}: PlanGridProps) {
  if (plans.length === 0) return <>{empty}</>;

  const start = page * pageSize;
  const end = start + pageSize;

  if (sortBy === "price") {
    // Group by token contract id in a stable order that does not depend on sort direction.
    const groups = new Map<string, Plan[]>();
    for (const plan of plans) {
      const existing = groups.get(plan.token);
      if (existing) {
        existing.push(plan);
      } else {
        groups.set(plan.token, [plan]);
      }
    }

    const orderedGroups = [...groups.entries()]
      .sort(([tokenA], [tokenB]) => tokenA.localeCompare(tokenB))
      .map(([token, groupPlans]) => ({
        token,
        plans: [...groupPlans].sort((a, b) => compareCost(a, b, sortOrder)),
      }));

    // Flatten groups in order, then paginate while keeping group boundaries.
    const flat: { token: string; plan: Plan }[] = [];
    for (const group of orderedGroups) {
      for (const plan of group.plans) {
        flat.push({ token: group.token, plan });
      }
    }
    const paginated = flat.slice(start, end);

    const renderedGroups: { token: string; plans: Plan[] }[] = [];
    for (const item of paginated) {
      const last = renderedGroups[renderedGroups.length - 1];
      if (last && last.token === item.token) {
        last.plans.push(item.plan);
      } else {
        renderedGroups.push({ token: item.token, plans: [item.plan] });
      }
    }

    return (
      <div className="flex flex-col gap-6">
        {renderedGroups.map((group) => (
          <section key={group.token} aria-label={`Token ${group.token}`}>
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
              {group.token}
            </h3>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.plans.map((plan) => (
                <li key={plan.id} className="flex">
                  <div className="flex w-full flex-col [&>a]:flex-1">
                    <PlanCard plan={plan} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  const sorted = [...plans].sort((a, b) => comparePlans(a, b, sortBy, sortOrder));
  const paginated = sorted.slice(start, end);

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {paginated.map((plan) => (
        <li key={plan.id} className="flex">
          <div className="flex w-full flex-col [&>a]:flex-1">
            <PlanCard plan={plan} />
          </div>
        </li>
      ))}
    </ul>
  );
}
