<?php

namespace App\Services\Inspections;

use App\Enums\ComplaintReviewResult;
use App\Enums\ComplaintStatus;
use App\Enums\InspectionResult;
use App\Enums\JobStatus;
use App\Enums\RepairOrderStatus;
use App\Exceptions\BusinessConflictException;
use App\Models\Complaint;
use App\Models\ComplaintInspectionReview;
use App\Models\Inspection;
use App\Models\Invoice;
use App\Models\RepairOrder;
use App\Services\Invoices\InvoiceIssuanceService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Collection as BaseCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Customer inspection, complaint and complaint-review workflow (BR-10 to BR-12).
 *
 * recordInspection() is the only write path for Inspections, Complaints and
 * Complaint Inspection Reviews, so one inspection session is stored atomically.
 * All queries are scoped to the Car Owner from the JWT; foreign IDs become 404.
 */
class InspectionService
{
    public function __construct(private readonly InvoiceIssuanceService $invoices) {}

    public function findRepairOrderForOwner(int $repairOrderId, int $ownerId): RepairOrder
    {
        return $this->ownedRepairOrders($ownerId)->findOrFail($repairOrderId);
    }

    /** @return Collection<int, Inspection> */
    public function inspectionsForRepairOrder(int $repairOrderId): Collection
    {
        return Inspection::query()
            ->where('repair_order_id', $repairOrderId)
            ->with(['inspectedBy:id,name', 'complaintReviews.reviewedBy:id,name'])
            ->orderByDesc('inspected_at')
            ->orderByDesc('id')
            ->get();
    }

    /** @return Collection<int, Complaint> */
    public function complaintsForRepairOrder(int $repairOrderId): Collection
    {
        return Complaint::query()
            ->where('repair_order_id', $repairOrderId)
            ->with(['jobs', 'inspectionReviews.inspection'])
            ->orderBy('id')
            ->get();
    }

    public function findComplaintForOwner(int $complaintId, int $ownerId): Complaint
    {
        return Complaint::query()
            ->whereHas('repairOrder.vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->with(['jobs', 'inspectionReviews.inspection', 'inspectionReviews.reviewedBy:id,name'])
            ->findOrFail($complaintId);
    }

    /** @return Collection<int, ComplaintInspectionReview> */
    public function reviewsForComplaint(int $complaintId): Collection
    {
        return ComplaintInspectionReview::query()
            ->where('complaint_id', $complaintId)
            ->with(['inspection', 'reviewedBy:id,name'])
            ->orderBy('reviewed_at')
            ->orderBy('id')
            ->get();
    }

    /** @return Collection<int, ComplaintInspectionReview> */
    public function reviewsForInspection(int $inspectionId, int $ownerId): Collection
    {
        $inspection = Inspection::query()
            ->whereHas('repairOrder.vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->findOrFail($inspectionId);

        return ComplaintInspectionReview::query()
            ->where('inspection_id', $inspection->id)
            ->with(['inspection', 'reviewedBy:id,name'])
            ->orderBy('id')
            ->get();
    }

    /**
     * Records one customer inspection session atomically (contract §6.8).
     *
     * The client never sends the inspection result: it is derived here from the
     * submitted reviews and new complaints. A satisfied inspection completes the
     * Repair Order and issues its Invoice in the same transaction.
     *
     * @param  array{notes?: ?string, complaint_reviews?: array<int, array{complaint_id: int, result: string, notes?: ?string}>, new_complaints?: array<int, array{description: string}>}  $data
     * @return array{inspection: Inspection, repair_order: RepairOrder, invoice: ?Invoice}
     */
    public function recordInspection(int $repairOrderId, int $ownerId, array $data): array
    {
        return DB::transaction(function () use ($repairOrderId, $ownerId, $data): array {
            $repairOrder = $this->ownedRepairOrders($ownerId)->lockForUpdate()->findOrFail($repairOrderId);

            if ($repairOrder->status !== RepairOrderStatus::READY_FOR_INSPECTION) {
                throw new BusinessConflictException('Only a Repair Order ready for inspection can be inspected.');
            }

            $hasUnfinishedRework = $repairOrder->complaints()
                ->whereIn('status', [ComplaintStatus::OPEN->value, ComplaintStatus::REWORK_IN_PROGRESS->value])
                ->exists();
            if ($hasUnfinishedRework) {
                throw new BusinessConflictException('This Repair Order still has Complaints whose rework is not finished.');
            }

            $awaitingComplaints = $repairOrder->complaints()
                ->where('status', ComplaintStatus::AWAITING_REINSPECTION->value)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $reviews = collect($data['complaint_reviews'] ?? [])->keyBy(fn (array $review) => (int) $review['complaint_id']);
            $newComplaints = collect($data['new_complaints'] ?? []);

            $this->assertEveryAwaitingComplaintReviewedExactlyOnce($awaitingComplaints, $reviews);

            $notSatisfied = $newComplaints->isNotEmpty()
                || $reviews->contains(fn (array $review) => $review['result'] === ComplaintReviewResult::UNRESOLVED->value);
            $now = now();

            $inspection = $repairOrder->inspections()->create([
                'inspected_by_id' => $ownerId,
                'result' => $notSatisfied ? InspectionResult::NOT_SATISFIED : InspectionResult::SATISFIED,
                'notes' => $data['notes'] ?? null,
                'inspected_at' => $now,
            ]);

            // Review every complaint that was waiting for this re-inspection.
            foreach ($reviews as $complaintId => $review) {
                $complaint = $awaitingComplaints->get($complaintId);
                $result = ComplaintReviewResult::from($review['result']);

                $this->createReview($complaint, $inspection, $ownerId, $result, $review['notes'] ?? null, $now);

                // Unresolved complaints stay awaiting_reinspection until Admin creates the next Rework Job.
                if ($result === ComplaintReviewResult::RESOLVED) {
                    $complaint->forceFill([
                        'status' => ComplaintStatus::RESOLVED,
                        'resolved_at' => $now,
                    ])->save();
                }
            }

            // Every new complaint starts open with an initial unresolved review (BR-10).
            foreach ($newComplaints as $newComplaint) {
                $complaint = $repairOrder->complaints()->create([
                    'reported_by_id' => $ownerId,
                    'complaint_code' => $this->generateComplaintCode(),
                    'description' => $newComplaint['description'],
                    'status' => ComplaintStatus::OPEN,
                ]);

                $this->createReview($complaint, $inspection, $ownerId, ComplaintReviewResult::UNRESOLVED, null, $now);
            }

            $invoice = null;
            if ($notSatisfied) {
                $this->requireRework($repairOrder, $ownerId, $now);
            } else {
                $invoice = $this->complete($repairOrder, $ownerId, $now);
            }

            return [
                'inspection' => $inspection->load(['inspectedBy:id,name', 'complaintReviews.reviewedBy:id,name']),
                'repair_order' => $repairOrder->refresh(),
                'invoice' => $invoice,
            ];
        });
    }

    /**
     * Each complaint awaiting re-inspection needs exactly one review, and no
     * review may target a complaint outside that set (other Repair Order, or a
     * complaint that is not waiting for re-inspection).
     */
    private function assertEveryAwaitingComplaintReviewedExactlyOnce(BaseCollection $awaitingComplaints, BaseCollection $reviews): void
    {
        $errors = [];

        $unexpectedIds = $reviews->keys()->diff($awaitingComplaints->keys());
        if ($unexpectedIds->isNotEmpty()) {
            $errors['complaint_reviews'][] = 'Only Complaints of this Repair Order that are awaiting re-inspection can be reviewed. Invalid complaint IDs: '
                . $unexpectedIds->implode(', ') . '.';
        }

        $missingIds = $awaitingComplaints->keys()->diff($reviews->keys());
        if ($missingIds->isNotEmpty()) {
            $errors['complaint_reviews'][] = 'Every Complaint awaiting re-inspection must be reviewed. Missing complaint IDs: '
                . $missingIds->implode(', ') . '.';
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    private function createReview(
        Complaint $complaint,
        Inspection $inspection,
        int $ownerId,
        ComplaintReviewResult $result,
        ?string $notes,
        \DateTimeInterface $reviewedAt,
    ): ComplaintInspectionReview {
        return ComplaintInspectionReview::create([
            'complaint_id' => $complaint->id,
            'inspection_id' => $inspection->id,
            'reviewed_by_id' => $ownerId,
            'result' => $result,
            'notes' => $notes,
            'reviewed_at' => $reviewedAt,
        ]);
    }

    /** ready_for_inspection -> rework_required; no Invoice is issued. */
    private function requireRework(RepairOrder $repairOrder, int $ownerId, \DateTimeInterface $now): void
    {
        $this->changeStatus($repairOrder, RepairOrderStatus::REWORK_REQUIRED, $ownerId, $now,
            'Car Owner inspection found new or unresolved Complaints.');
    }

    /** ready_for_inspection -> completed, issuing the Invoice in the same transaction (BR-12, BR-14). */
    private function complete(RepairOrder $repairOrder, int $ownerId, \DateTimeInterface $now): Invoice
    {
        $hasUnresolvedComplaints = $repairOrder->complaints()
            ->where('status', '!=', ComplaintStatus::RESOLVED->value)
            ->exists();
        if ($hasUnresolvedComplaints) {
            throw new BusinessConflictException('A Repair Order with unresolved Complaints cannot be completed.');
        }

        $hasOpenJobs = $repairOrder->jobs()
            ->whereIn('status', [JobStatus::PENDING->value, JobStatus::ASSIGNED->value, JobStatus::IN_PROGRESS->value])
            ->exists();
        if ($hasOpenJobs) {
            throw new BusinessConflictException('A Repair Order with unfinished Jobs cannot be completed.');
        }

        $repairOrder->completed_at = $now;
        $this->changeStatus($repairOrder, RepairOrderStatus::COMPLETED, $ownerId, $now,
            'Car Owner is satisfied; Repair Order completed and Invoice issued.');

        return $this->invoices->issueForRepairOrder($repairOrder);
    }

    private function changeStatus(RepairOrder $repairOrder, RepairOrderStatus $to, int $actorId, \DateTimeInterface $now, string $notes): void
    {
        $from = $repairOrder->status;
        $repairOrder->status = $to;
        $repairOrder->save();

        $repairOrder->statusHistories()->create([
            'changed_by_id' => $actorId,
            'from_status' => $from,
            'to_status' => $to,
            'notes' => $notes,
            'changed_at' => $now,
        ]);
    }

    private function ownedRepairOrders(int $ownerId): Builder
    {
        return RepairOrder::query()
            ->whereHas('vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId));
    }

    private function generateComplaintCode(): string
    {
        do {
            $code = 'CMP-' . now()->format('Y') . '-' . Str::upper(Str::random(10));
        } while (Complaint::query()->where('complaint_code', $code)->exists());

        return $code;
    }
}
