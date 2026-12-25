<?php

namespace App\Services\RepairOrders;

use App\Enums\JobStatus;
use App\Enums\JobType;
use App\Enums\RepairOrderStatus;
use App\Exceptions\BusinessConflictException;
use App\Models\Job;
use App\Models\JobStatusHistory;
use App\Models\RepairOrder;
use App\Support\Money;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RepairProposalService
{
    public function __construct(private readonly RepairOrderNotificationService $notifications)
    {
    }

    public function submit(int $repairOrderId, int $adminId): RepairOrder
    {
        $repairOrder = DB::transaction(function () use ($repairOrderId, $adminId): RepairOrder {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);

            if ($repairOrder->status !== RepairOrderStatus::PENDING_DIAGNOSIS) {
                throw new BusinessConflictException('Only a Repair Order pending diagnosis can submit a proposal.');
            }
            if (blank($repairOrder->diagnosis)) {
                throw new BusinessConflictException('Diagnosis is required before submitting the service proposal.');
            }

            $items = $repairOrder->repairItems()->lockForUpdate()->get();
            if ($items->isEmpty()) {
                throw new BusinessConflictException('At least one Repair Item is required before submitting the proposal.');
            }

            $oldStatus = $repairOrder->status;
            $repairOrder->status = RepairOrderStatus::AWAITING_APPROVAL;
            $repairOrder->proposal_submitted_at = now();
            $repairOrder->save();

            $repairOrder->statusHistories()->create([
                'changed_by_id' => $adminId,
                'from_status' => $oldStatus,
                'to_status' => RepairOrderStatus::AWAITING_APPROVAL,
                'notes' => 'Service proposal submitted to Car Owner.',
                'changed_at' => now(),
            ]);

            return $repairOrder->refresh()->load('vehicle.owner');
        });

        // Deliberately outside the transaction: SMTP failure must not undo the business event.
        $this->notifications->notifyOwnerProposal($repairOrder);

        return $repairOrder;
    }

    public function approve(int $repairOrderId, int $ownerId, ?string $notes): RepairOrder
    {
        $repairOrder = DB::transaction(function () use ($repairOrderId, $ownerId, $notes): RepairOrder {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);

            if ($repairOrder->status !== RepairOrderStatus::AWAITING_APPROVAL) {
                throw new BusinessConflictException('Only a Repair Order awaiting approval can be approved.');
            }

            $items = $repairOrder->repairItems()->lockForUpdate()->orderBy('id')->get();
            if ($items->isEmpty()) {
                throw new BusinessConflictException('The proposal has no Repair Items and cannot be approved.');
            }

            $oldStatus = $repairOrder->status;
            $repairOrder->status = RepairOrderStatus::APPROVED;
            $repairOrder->approved_at = now();
            $repairOrder->save();

            foreach ($items as $item) {
                if ($item->job()->exists()) {
                    throw new BusinessConflictException('A regular Job already exists for one of the Repair Items.');
                }

                $job = Job::create([
                    'repair_order_id' => $repairOrder->id,
                    'repair_item_id' => $item->id,
                    'complaint_id' => null,
                    // Preserve the Admin who created the original Repair Order.
                    'created_by_id' => $repairOrder->created_by_id,
                    'job_code' => $this->generateJobCode(),
                    'job_type' => JobType::REGULAR,
                    'title' => $item->service_name_snapshot,
                    'description' => $item->description_snapshot ?: $item->notes,
                    'status' => JobStatus::PENDING,
                ]);

                $job->statusHistories()->create([
                    'changed_by_id' => $ownerId,
                    'from_status' => null,
                    'to_status' => JobStatus::PENDING,
                    'notes' => 'Regular Job generated after proposal approval.',
                    'changed_at' => now(),
                ]);
            }

            $repairOrder->statusHistories()->create([
                'changed_by_id' => $ownerId,
                'from_status' => $oldStatus,
                'to_status' => RepairOrderStatus::APPROVED,
                'notes' => $notes ?: 'Car Owner approved the complete service proposal.',
                'changed_at' => now(),
            ]);

            return $repairOrder->refresh()->load([
                'vehicle',
                'repairItems.service:id,name,is_active',
                'jobs',
                'statusHistories.changedBy:id,name',
            ]);
        });

        $this->notifications->notifyAdminsDecision($repairOrder, 'approved');

        return $repairOrder;
    }

    public function reject(int $repairOrderId, int $ownerId, string $reason): RepairOrder
    {
        $repairOrder = DB::transaction(function () use ($repairOrderId, $ownerId, $reason): RepairOrder {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);

            if ($repairOrder->status !== RepairOrderStatus::AWAITING_APPROVAL) {
                throw new BusinessConflictException('Only a Repair Order awaiting approval can be rejected.');
            }

            $oldStatus = $repairOrder->status;
            $repairOrder->status = RepairOrderStatus::REJECTED;
            $repairOrder->rejected_at = now();
            $repairOrder->save();

            $repairOrder->statusHistories()->create([
                'changed_by_id' => $ownerId,
                'from_status' => $oldStatus,
                'to_status' => RepairOrderStatus::REJECTED,
                'notes' => $reason,
                'changed_at' => now(),
            ]);

            return $repairOrder->refresh()->load('vehicle');
        });

        $this->notifications->notifyAdminsDecision($repairOrder, 'rejected');

        return $repairOrder;
    }

    private function generateJobCode(): string
    {
        do {
            $code = 'JOB-' . now()->format('Y') . '-' . Str::upper(Str::random(10));
        } while (Job::query()->where('job_code', $code)->exists());

        return $code;
    }
}
