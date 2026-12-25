import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { OwnerRepairOrders } from "@/features/owner/owner-repair-orders";

export default function OwnerRepairOrdersPage() {
  return <Suspense fallback={<LoadingBlock />}><OwnerRepairOrders /></Suspense>;
}
