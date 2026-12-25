import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { OwnerInspections } from "@/features/owner/owner-inspections";

export default function OwnerInspectionsPage() {
  return <Suspense fallback={<LoadingBlock />}><OwnerInspections /></Suspense>;
}
