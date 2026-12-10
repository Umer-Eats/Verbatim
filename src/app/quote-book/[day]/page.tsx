import { notFound } from "next/navigation";
import { QuoteDetail } from "@/components/quote-detail";

export default async function QuotePage({
  params,
}: {
  params: Promise<{ day: string }>;
}) {
  const { day } = await params;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  )
    notFound();
  return <QuoteDetail day={day} />;
}
