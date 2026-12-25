<?php

namespace App\Services\RepairOrders;

use App\Enums\JobStatus;
use App\Enums\RepairOrderStatus;
use App\Enums\UserRole;
use App\Exceptions\BusinessConflictException;
use App\Models\Job;
use App\Models\JobStatusHistory;
use App\Models\RepairItem;
use App\Models\RepairOrder;
use App\Models\RepairOrderStatusHistory;
use App\Models\Service as WorkshopService;
use App\Models\Vehicle;
use App\Support\Money;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RepairOrderService
{
    public function paginateAdmin(array $filters): LengthAwarePaginator
    {
        $query = RepairOrder::query()->with([
            'vehicle.owner:id,name,email,role,is_active',
            'createdBy:id,name,email',
        ])->withCount('repairItems');

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (!empty($filters['vehicle_id'])) {
            $query->where('vehicle_id', $filters['vehicle_id']);
        }
        if (!empty($filters['owner_id'])) {
            $query->whereHas('vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $filters['owner_id']));
        }
        if (!empty($filters['received_from'])) {
            $query->whereDate('received_at', '>=', $filters['received_from']);
        }
        if (!empty($filters['received_to'])) {
            $query->whereDate('received_at', '<=', $filters['received_to']);
        }

        return $query->orderByDesc('received_at')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function paginateForOwner(int $ownerId, array $filters): LengthAwarePaginator
    {
        $query = RepairOrder::query()
            ->whereHas('vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->with(['vehicle', 'repairItems'])
            ->withCount('repairItems');

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query->orderByDesc('received_at')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function create(array $data, int $adminId): RepairOrder
    {
        return DB::transaction(function () use ($data, $adminId): RepairOrder {
            $vehicle = Vehicle::query()->with('owner')->lockForUpdate()->findOrFail($data['vehicle_id']);

            if (!$vehicle->owner || $vehicle->owner->role !== UserRole::CAR_OWNER || !$vehicle->owner->is_active) {
                throw new BusinessConflictException('The vehicle must belong to an active Car Owner.');
            }

            $repairOrder = RepairOrder::create([
                'code' => $this->generateRepairOrderCode(),
                'vehicle_id' => $vehicle->id,
                'created_by_id' => $adminId,
                'status' => RepairOrderStatus::PENDING_DIAGNOSIS,
                'diagnosis' => $data['diagnosis'] ?? null,
                'received_at' => $data['received_at'],
            ]);

            $repairOrder->statusHistories()->create([
                'changed_by_id' => $adminId,
                'from_status' => null,
                'to_status' => RepairOrderStatus::PENDING_DIAGNOSIS,
                'notes' => 'Repair Order created.',
                'changed_at' => now(),
            ]);

            return $this->loadAdminDetails($repairOrder->refresh());
        });
    }

    public function findForAdmin(int $id): RepairOrder
    {
        return $this->loadAdminDetails(RepairOrder::query()->findOrFail($id));
    }

    public function findForOwner(int $id, int $ownerId): RepairOrder
    {
        $repairOrder = RepairOrder::query()
            ->whereHas('vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->findOrFail($id);

        return $this->loadOwnerDetails($repairOrder);
    }

    public function findProposalForOwner(int $id, int $ownerId): RepairOrder
    {
        $repairOrder = RepairOrder::query()
            ->whereHas('vehicle', fn (Builder $vehicle) => $vehicle->where('owner_id', $ownerId))
            ->findOrFail($id);

        return $this->loadOwnerDetails($repairOrder);
    }

    public function updateDraft(int $id, array $data): RepairOrder
    {
        return DB::transaction(function () use ($id, $data): RepairOrder {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($id);
            $this->ensureDraft($repairOrder);
            $repairOrder->fill($data)->save();

            return $this->loadAdminDetails($repairOrder->refresh());
        });
    }

    public function addItem(int $repairOrderId, array $data): RepairItem
    {
        return DB::transaction(function () use ($repairOrderId, $data): RepairItem {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);
            $this->ensureDraft($repairOrder);
            $service = WorkshopService::query()->lockForUpdate()->findOrFail($data['service_id']);

            if (!$service->is_active) {
                throw new BusinessConflictException('Only active Services can be added to a draft proposal.');
            }

            $quantity = (int) $data['quantity'];
            $unitPrice = (string) $service->price;

            $item = $repairOrder->repairItems()->create([
                'service_id' => $service->id,
                'service_name_snapshot' => $service->name,
                'description_snapshot' => $service->description,
                'unit_price_snapshot' => $unitPrice,
                'quantity' => $quantity,
                'subtotal' => Money::fromCents(Money::toCents($unitPrice) * $quantity),
                'notes' => $data['notes'] ?? null,
            ]);

            return $item->load('service:id,name,is_active');
        });
    }

    public function updateItem(int $repairOrderId, int $itemId, array $data): RepairItem
    {
        return DB::transaction(function () use ($repairOrderId, $itemId, $data): RepairItem {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);
            $this->ensureDraft($repairOrder);

            $item = $repairOrder->repairItems()->lockForUpdate()->findOrFail($itemId);
            $quantity = (int) ($data['quantity'] ?? $item->quantity);
            $unitPrice = (string) $item->unit_price_snapshot;

            if (isset($data['service_id']) && (int) $data['service_id'] !== (int) $item->service_id) {
                $service = WorkshopService::query()->lockForUpdate()->findOrFail($data['service_id']);
                if (!$service->is_active) {
                    throw new BusinessConflictException('Only active Services can be used in a draft proposal.');
                }
                $item->service_id = $service->id;
                $item->service_name_snapshot = $service->name;
                $item->description_snapshot = $service->description;
                $unitPrice = (string) $service->price;
                $item->unit_price_snapshot = $unitPrice;
            }

            if (array_key_exists('quantity', $data)) {
                $item->quantity = $quantity;
            }
            if (array_key_exists('notes', $data)) {
                $item->notes = $data['notes'];
            }

            $item->subtotal = Money::fromCents(Money::toCents($unitPrice) * $quantity);
            $item->save();

            return $item->refresh()->load('service:id,name,is_active');
        });
    }

    public function deleteItem(int $repairOrderId, int $itemId): void
    {
        DB::transaction(function () use ($repairOrderId, $itemId): void {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);
            $this->ensureDraft($repairOrder);
            $item = $repairOrder->repairItems()->lockForUpdate()->findOrFail($itemId);

            if ($item->job()->exists() || $item->invoiceItem()->exists()) {
                throw new BusinessConflictException('A Repair Item referenced by a Job or Invoice cannot be deleted.');
            }

            $item->delete();
        });
    }

    public function cancelDraftOrApproved(int $id, int $adminId, string $reason): RepairOrder
    {
        return DB::transaction(function () use ($id, $adminId, $reason): RepairOrder {
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($id);
            $allowedStatuses = [
                RepairOrderStatus::PENDING_DIAGNOSIS,
                RepairOrderStatus::AWAITING_APPROVAL,
                RepairOrderStatus::APPROVED,
            ];

            if (!in_array($repairOrder->status, $allowedStatuses, true)) {
                throw new BusinessConflictException('Repair Order cannot be cancelled in its current state.');
            }

            $jobs = $repairOrder->jobs()->lockForUpdate()->get();
            $assignmentsByJob = [];

            foreach ($jobs as $job) {
                $assignments = $job->assignments()->lockForUpdate()->get();
                $assignmentsByJob[$job->id] = $assignments;

                $hasStartedAssignment = $assignments->contains(fn ($assignment) =>
                    $assignment->started_at !== null
                    || in_array($assignment->status->value, ['in_progress', 'done'], true)
                );

                if ($hasStartedAssignment || in_array($job->status, [JobStatus::IN_PROGRESS, JobStatus::DONE], true)) {
                    throw new BusinessConflictException('Repair Order cannot be cancelled after a Mechanic has started work.');
                }
            }

            foreach ($jobs as $job) {
                foreach ($assignmentsByJob[$job->id] as $assignment) {
                    if ($assignment->status->value === 'assigned' && $assignment->revoked_at === null) {
                        $assignment->forceFill([
                            'status' => \App\Enums\AssignmentStatus::REVOKED,
                            'revoked_at' => now(),
                            'revoked_by_id' => $adminId,
                            'revocation_reason' => $reason,
                        ])->save();
                    }
                }

                if (in_array($job->status, [JobStatus::PENDING, JobStatus::ASSIGNED], true)) {
                    $oldStatus = $job->status;
                    $job->status = JobStatus::CANCELLED;
                    $job->save();
                    $job->statusHistories()->create([
                        'changed_by_id' => $adminId,
                        'from_status' => $oldStatus,
                        'to_status' => JobStatus::CANCELLED,
                        'notes' => 'Job cancelled because its parent Repair Order was cancelled. ' . $reason,
                        'changed_at' => now(),
                    ]);
                }
            }

            $oldStatus = $repairOrder->status;
            $repairOrder->status = RepairOrderStatus::CANCELLED;
            $repairOrder->cancelled_at = now();
            $repairOrder->save();
            $repairOrder->statusHistories()->create([
                'changed_by_id' => $adminId,
                'from_status' => $oldStatus,
                'to_status' => RepairOrderStatus::CANCELLED,
                'notes' => $reason,
                'changed_at' => now(),
            ]);

            return $this->loadAdminDetails($repairOrder->refresh());
        });
    }

    private function ensureDraft(RepairOrder $repairOrder): void
    {
        if ($repairOrder->status !== RepairOrderStatus::PENDING_DIAGNOSIS) {
            throw new BusinessConflictException('Repair Order can only be edited while it is pending diagnosis.');
        }
    }

    private function loadAdminDetails(RepairOrder $repairOrder): RepairOrder
    {
        return $repairOrder->load([
            'vehicle.owner:id,name,email,role,is_active',
            'createdBy:id,name,email',
            'repairItems.service:id,name,is_active',
            'jobs.assignments.mechanic:id,name,email',
            'inspections',
            'complaints',
            'statusHistories.changedBy:id,name,email',
        ]);
    }

    private function loadOwnerDetails(RepairOrder $repairOrder): RepairOrder
    {
        return $repairOrder->load([
            'vehicle',
            'repairItems.service:id,name,is_active',
            'jobs:id,repair_order_id,job_code,job_type,title,status',
            'inspections:id,repair_order_id,result,inspected_at',
            'complaints:id,repair_order_id,complaint_code,description,status',
            'statusHistories.changedBy:id,name',
        ]);
    }

    private function generateRepairOrderCode(): string
    {
        do {
            $code = 'RO-' . now()->format('Y') . '-' . Str::upper(Str::random(10));
        } while (RepairOrder::query()->where('code', $code)->exists());

        return $code;
    }
}
