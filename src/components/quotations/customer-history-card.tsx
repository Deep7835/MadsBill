"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  LinkSquare02Icon,
} from "@hugeicons/core-free-icons";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DocStatusBadge, PaymentStatusBadge } from "@/components/shared/status-badge";
import { useAsyncData } from "@/hooks/use-async-data";
import { fetchCustomerHistory } from "@/lib/queries";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import type { QuotationItem } from "@/lib/types/database";

interface CustomerHistoryCardProps {
  customerId: string;
  /** The document being edited, left out of its own history. */
  excludeId?: string;
  /** Copies past lines into the document being built. */
  onUseItems: (items: QuotationItem[]) => void;
}

function sizeLabel(item: QuotationItem): string | null {
  if (!item.width || !item.height) return null;
  return `${formatNumber(Number(item.width))} × ${formatNumber(Number(item.height))} ft`;
}

/** The customer's earlier quotations and invoices, so repeat jobs can be priced the same way. */
export function CustomerHistoryCard({ customerId, excludeId, onUseItems }: CustomerHistoryCardProps) {
  const { data, loading } = useAsyncData(() => fetchCustomerHistory(customerId, 11), [customerId], {
    errorMessage: "Could not load previous work",
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const docs = (data ?? []).filter((d) => d.id !== excludeId).slice(0, 10);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between border-b border-border py-3.5">
        <CardTitle className="flex items-center gap-2">
          Previous work
          {!loading ? (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {docs.length}
            </span>
          ) : null}
        </CardTitle>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/customers/${customerId}`} target="_blank">
            Customer ledger
            <HugeiconsIcon icon={LinkSquare02Icon} />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="pt-3">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : docs.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">
            No earlier quotations or invoices for this customer.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {docs.map((doc) => {
              const open = openId === doc.id;
              return (
                <li key={doc.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : doc.id)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  >
                    <span className="w-20 shrink-0 font-medium tabular-nums">{doc.quote_number}</span>
                    <span className="w-24 shrink-0 text-muted-foreground tabular-nums">
                      {formatDate(doc.date)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                      <DocStatusBadge status={doc.status} />
                      {doc.status === "invoice" ? (
                        <PaymentStatusBadge status={doc.payment_status} />
                      ) : null}
                      <span className="hidden truncate text-xs text-muted-foreground md:inline">
                        {doc.items.map((i) => i.description).join(", ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {formatCurrency(Number(doc.grand_total))}
                    </span>
                    <HugeiconsIcon
                      icon={open ? ArrowUp01Icon : ArrowDown01Icon}
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </button>

                  {open ? (
                    <div className="mb-3 ml-2 rounded-lg border border-border bg-muted/30">
                      <ul className="divide-y divide-border text-sm">
                        {doc.items.map((item) => (
                          <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{item.description}</p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                {[
                                  sizeLabel(item),
                                  `${formatNumber(Number(item.qty), 0)} ${item.rate_type === "piece" ? "pcs" : "qty"}`,
                                  `${formatCurrency(Number(item.base_rate ?? item.rate))} / ${item.rate_type === "piece" ? "piece" : "sq.ft."}`,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <span className="shrink-0 tabular-nums">
                              {formatCurrency(Number(item.amount))}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 shrink-0"
                              onClick={() => onUseItems([item])}
                              aria-label={`Add ${item.description} to this document`}
                            >
                              <HugeiconsIcon icon={Add01Icon} className="size-4" />
                            </Button>
                          </li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-3 py-2">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/quotations/${doc.id}`} target="_blank">
                            Open {doc.quote_number}
                            <HugeiconsIcon icon={LinkSquare02Icon} />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!doc.items.length}
                          onClick={() => onUseItems(doc.items)}
                        >
                          <HugeiconsIcon icon={Add01Icon} />
                          Add all {doc.items.length} items
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
