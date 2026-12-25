import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { OwnerInvoices } from "@/features/owner/owner-invoices";

export default function OwnerInvoicesPage() {
  return <Suspense fallback={<LoadingBlock />}><OwnerInvoices /></Suspense>;
}
