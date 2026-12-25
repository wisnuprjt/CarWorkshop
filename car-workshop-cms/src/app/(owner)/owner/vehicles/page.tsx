import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { OwnerVehicles } from "@/features/owner/owner-vehicles";

export default function OwnerVehiclesPage() {
  return <Suspense fallback={<LoadingBlock />}><OwnerVehicles /></Suspense>;
}
