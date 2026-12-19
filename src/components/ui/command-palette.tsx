"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LayoutDashboard,
  Calculator,
  FileText,
  Users,
  User,
  Package,
  Boxes,
  Receipt,
  BarChart3,
  Settings,
  Plus,
  X,
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  BadgeCheck,
  Loader2,
} from "lucide-react";

import { fetchCustomers, fetchQuotations } from "@/lib/queries";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Customer, QuotationWithCustomer } from "@/lib/types/database";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ResultItem =
  | { kind: "page"; key: string; label: string; category: string; icon: typeof Search; path: string }
  | { kind: "customer"; key: string; customer: Customer; path: string }
  | { kind: "document"; key: string; doc: QuotationWithCustomer; path: string };

const PAGES = [
  { label: "Dashboard", category: "Navigation", icon: LayoutDashboard, path: "/dashboard" },
  { label: "Price Calculator", category: "Navigation", icon: Calculator, path: "/calculator" },
  { label: "Quotations & Bills", category: "Navigation", icon: FileText, path: "/quotations" },
  { label: "GST Bills", category: "Navigation", icon: Receipt, path: "/gst-bills" },
  { label: "Customers Ledger", category: "Navigation", icon: Users, path: "/customers" },
  { label: "Products & Rates", category: "Navigation", icon: Package, path: "/products" },
  { label: "Inventory", category: "Navigation", icon: Boxes, path: "/inventory" },
  { label: "Expenses (Soon)", category: "Navigation", icon: Receipt, path: "/expenses" },
  { label: "Reports & GST", category: "Navigation", icon: BarChart3, path: "/reports" },
  { label: "Company Settings", category: "Navigation", icon: Settings, path: "/settings" },
  { label: "Create New Quotation", category: "Quick Actions", icon: Plus, path: "/quotations/new" },
];

const MAX_CUSTOMERS = 6;
const MAX_DOCUMENTS = 6;

/** Mobile numbers match with or without spaces, dashes or +91. */
const digits = (value: string | null | undefined) => (value ?? "").replace(/\D/g, "");

function customerMatches(customer: Customer, q: string, qDigits: string): boolean {
  const text = [
    customer.business_name,
    customer.contact_person,
    customer.email,
    customer.gst_number,
    customer.city,
    customer.state,
    customer.address,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (text.includes(q)) return true;
  return qDigits.length >= 3 && digits(customer.mobile).includes(qDigits);
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [docs, setDocs] = useState<QuotationWithCustomer[] | null>(null);
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
      if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  // Load fresh customers and documents each time the palette opens, so a
  // customer added a minute ago is findable.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchCustomers(), fetchQuotations()])
      .then(([c, d]) => {
        if (cancelled) return;
        setCustomers(c);
        setDocs(d);
      })
      .catch(() => {
        // Pages still work without data; leave the lists empty.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  /** Per-customer totals for the details panel, from documents already loaded. */
  const statsByCustomer = useMemo(() => {
    const map = new Map<
      string,
      { documents: number; invoiced: number; unpaid: number; lastDate: string | null }
    >();
    for (const doc of docs ?? []) {
      const s = map.get(doc.customer_id) ?? { documents: 0, invoiced: 0, unpaid: 0, lastDate: null };
      s.documents += 1;
      if (doc.status === "invoice") {
        s.invoiced += Number(doc.grand_total) || 0;
        if (doc.payment_status !== "paid") s.unpaid += 1;
      }
      if (!s.lastDate || doc.date > s.lastDate) s.lastDate = doc.date;
      map.set(doc.customer_id, s);
    }
    return map;
  }, [docs]);

  const results = useMemo<ResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const qDigits = digits(q);

    const pages: ResultItem[] = PAGES.filter(
      (p) => !q || p.label.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    ).map((p) => ({ kind: "page", key: `page:${p.path}`, ...p }));

    if (!q) return pages;

    const customerResults: ResultItem[] = (customers ?? [])
      .filter((c) => customerMatches(c, q, qDigits))
      .slice(0, MAX_CUSTOMERS)
      .map((c) => ({ kind: "customer", key: `customer:${c.id}`, customer: c, path: `/customers/${c.id}` }));

    const docResults: ResultItem[] = (docs ?? [])
      .filter((d) =>
        [d.quote_number, d.bill_number, d.customer?.business_name]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q)),
      )
      .slice(0, MAX_DOCUMENTS)
      .map((d) => ({ kind: "document", key: `doc:${d.id}`, doc: d, path: `/quotations/${d.id}` }));

    return [...customerResults, ...docResults, ...pages];
  }, [query, customers, docs]);

  // Keep the highlight on the first result as the list changes.
  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const close = () => {
    onOpenChange(false);
    setQuery("");
  };

  const navigate = (path: string) => {
    close();
    router.push(path);
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[active];
      if (item) navigate(item.path);
    }
  };

  const activeItem = results[active];
  const activeCustomer = activeItem?.kind === "customer" ? activeItem.customer : null;
  const hasQuery = query.trim().length > 0;

  let lastGroup = "";
  const groupOf = (item: ResultItem) =>
    item.kind === "customer" ? "Customers" : item.kind === "document" ? "Documents" : "Pages";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/60 px-3 pt-20 backdrop-blur-sm animate-in fade-in-0 duration-200"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-[max-width] dark:border-slate-800 dark:bg-slate-900",
          activeCustomer ? "max-w-3xl" : "max-w-xl",
        )}
      >
        {/* Header Search Input */}
        <div className="flex items-center border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="mr-3 size-5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Search customers, mobile, GSTIN, invoice no. or pages…"
            autoFocus
            aria-label="Search"
            className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          {loading ? <Loader2 className="mr-1 size-4 animate-spin text-slate-400" /> : null}
          <button
            onClick={close}
            className="ml-2 rounded-lg p-1 text-slate-400 hover:bg-muted"
            aria-label="Close search"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex">
          {/* Results List */}
          <div ref={listRef} className="max-h-[26rem] min-w-0 flex-1 overflow-y-auto p-2">
            {results.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {loading ? "Searching…" : "No customers, documents or pages match."}
              </div>
            ) : (
              <div className="space-y-1">
                {results.map((item, idx) => {
                  const group = groupOf(item);
                  const heading =
                    hasQuery && group !== lastGroup ? (
                      <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        {group}
                      </div>
                    ) : null;
                  lastGroup = group;
                  const isActive = idx === active;

                  return (
                    <div key={item.key}>
                      {heading}
                      <button
                        data-index={idx}
                        onClick={() => navigate(item.path)}
                        onMouseMove={() => setActive(idx)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors dark:text-slate-300",
                          isActive && "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400",
                        )}
                      >
                        <ResultRow item={item} />
                        <ArrowRight className="size-3.5 shrink-0 opacity-60" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Details of the highlighted customer */}
          {activeCustomer ? (
            <CustomerDetails
              customer={activeCustomer}
              stats={statsByCustomer.get(activeCustomer.id)}
              onOpen={() => navigate(`/customers/${activeCustomer.id}`)}
              onNewQuotation={() => navigate(`/quotations/new?customer=${activeCustomer.id}`)}
            />
          ) : null}
        </div>

        {/* Footer shortcuts helper */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">↑↓</span>
            <span>Navigate</span>
            <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">Enter</span>
            <span>Open</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">ESC</span>
            <span>Close</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultRow({ item }: { item: ResultItem }) {
  if (item.kind === "customer") {
    const c = item.customer;
    const sub = [c.contact_person, c.mobile, c.city].filter(Boolean).join(" · ");
    return (
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted">
          <User className="size-4" />
        </div>
        <div className="min-w-0">
          <span className="block truncate font-semibold">{c.business_name}</span>
          <span className="block truncate text-[10px] text-slate-400">
            {sub || "Customer"}
            {c.gst_number ? ` · ${c.gst_number}` : ""}
          </span>
        </div>
      </div>
    );
  }

  if (item.kind === "document") {
    const d = item.doc;
    return (
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted">
          <FileText className="size-4" />
        </div>
        <div className="min-w-0">
          <span className="block truncate font-semibold">
            {d.quote_number}
            {d.bill_number ? ` · ${d.bill_number}` : ""} — {d.customer?.business_name ?? "Customer"}
          </span>
          <span className="block truncate text-[10px] text-slate-400">
            {d.status === "invoice" ? "Invoice" : "Quotation"} · {formatDate(d.date)} ·{" "}
            {formatCurrency(Number(d.grand_total))}
          </span>
        </div>
      </div>
    );
  }

  const Icon = item.icon;
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-7 items-center justify-center rounded-lg bg-muted">
        <Icon className="size-4" />
      </div>
      <div>
        <span className="block font-semibold">{item.label}</span>
        <span className="block text-[10px] text-slate-400">{item.category}</span>
      </div>
    </div>
  );
}

function CustomerDetails({
  customer,
  stats,
  onOpen,
  onNewQuotation,
}: {
  customer: Customer;
  stats?: { documents: number; invoiced: number; unpaid: number; lastDate: string | null };
  onOpen: () => void;
  onNewQuotation: () => void;
}) {
  const address = [customer.address, customer.city, customer.state].filter(Boolean).join(", ");
  const rows: { icon: typeof Phone; label: string; value: string | null }[] = [
    { icon: User, label: "Contact", value: customer.contact_person },
    { icon: Phone, label: "Mobile", value: customer.mobile },
    { icon: Mail, label: "Email", value: customer.email },
    { icon: BadgeCheck, label: "GSTIN", value: customer.gst_number },
    { icon: MapPin, label: "Address", value: address || null },
  ];

  return (
    <aside className="hidden w-72 shrink-0 flex-col border-l border-slate-200 bg-slate-50/60 p-4 text-xs sm:flex dark:border-slate-800 dark:bg-slate-900/40">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{customer.business_name}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">Customer since {formatDate(customer.created_at)}</p>

      <dl className="mt-3 space-y-2">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex gap-2">
            <Icon className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <dt className="text-[10px] uppercase tracking-wide text-slate-400">{label}</dt>
              <dd className="break-words text-slate-700 dark:text-slate-300">{value || "—"}</dd>
            </div>
          </div>
        ))}
      </dl>

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-400">Documents</p>
          <p className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">{stats?.documents ?? 0}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-400">Invoiced</p>
          <p className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
            {formatCurrency(stats?.invoiced ?? 0)}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-400">Unpaid invoices</p>
          <p
            className={cn(
              "font-semibold tabular-nums",
              stats?.unpaid ? "text-red-600 dark:text-red-400" : "text-slate-800 dark:text-slate-200",
            )}
          >
            {stats?.unpaid ?? 0}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-400">Last document</p>
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            {stats?.lastDate ? formatDate(stats.lastDate) : "—"}
          </p>
        </div>
      </div>

      <div className="mt-auto grid gap-1.5 pt-4">
        <button
          onClick={onOpen}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Open full ledger
        </button>
        <button
          onClick={onNewQuotation}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          New quotation for this customer
        </button>
      </div>
    </aside>
  );
}
