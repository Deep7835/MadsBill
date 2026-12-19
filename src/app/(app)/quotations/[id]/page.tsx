import type { Metadata } from "next";
import { QuotationDetailView } from "@/components/quotations/quotation-detail-view";

export const metadata: Metadata = { title: "Document" };

export default async function QuotationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ share?: string }>;
}) {
  const { id } = await params;
  const { share } = await searchParams;
  return <QuotationDetailView quotationId={id} autoShare={share === "1"} />;
}
