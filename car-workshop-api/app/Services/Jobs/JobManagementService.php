<?php

namespace App\Services\Jobs;

use App\Enums\AssignmentStatus;
use App\Enums\ComplaintStatus;
use App\Enums\JobStatus;
use App\Enums\JobType;
use App\Enums\RepairOrderStatus;
use App\Enums\UserRole;
use App\Exceptions\BusinessConflictException;
use App\Models\Complaint;
use App\Models\Job;
use App\Models\JobAssignment;
use App\Models\RepairOrder;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class JobManagementService
{
    public function __construct(
        private readonly JobNotificationService $notifications,
        private readonly JobProgressService $progress,
    ) {}

    public function paginateAdmin(array $filters): LengthAwarePaginator
    {
        $query = Job::query()->with([
            'repairOrder.vehicle.owner:id,name,email',
            'complaint',
            'createdBy:id,name,email',
            'assignments.mechanic:id,name,email',
        ]);

        if (!empty($filters['status'])) $query->where('status', $filters['status']);
        if (!empty($filters['job_type'])) $query->where('job_type', $filters['job_type']);
        if (!empty($filters['repair_order_id'])) $query->where('repair_order_id', $filters['repair_order_id']);
        if (!empty($filters['mechanic_id'])) {
            $query->whereHas('assignments', fn (Builder $q) => $q->where('mechanic_id', $filters['mechanic_id'])->whereNull('revoked_at'));
        }

        return $query->orderByDesc('created_at')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function findAdmin(int $id): Job
    {
        return Job::query()->with([
            'repairOrder.vehicle.owner:id,name,email',
            'complaint',
            'createdBy:id,name,email',
            'assignments.mechanic:id,name,email',
            'assignments.assignedBy:id,name',
            'assignments.revokedBy:id,name',
            'statusHistories.changedBy:id,name',
        ])->findOrFail($id);
    }

    public function assignments(int $jobId)
    {
        Job::query()->findOrFail($jobId);
        return JobAssignment::query()->where('job_id', $jobId)
            ->with(['mechanic:id,name,email,is_active', 'assignedBy:id,name', 'revokedBy:id,name'])
            ->orderBy('assignment_round')->orderBy('id')->get();
    }

    public function assignMechanic(int $jobId, int $mechanicId, int $adminId): JobAssignment
    {
        $assignment = DB::transaction(function () use ($jobId, $mechanicId, $adminId): JobAssignment {
            $job = Job::query()->lockForUpdate()->findOrFail($jobId);
            if (!in_array($job->status, [JobStatus::PENDING, JobStatus::ASSIGNED], true)) {
                throw new BusinessConflictException('Mechanics can only be assigned to pending or assigned Jobs.');
            }

            $mechanic = User::query()->lockForUpdate()->findOrFail($mechanicId);
            if ($mechanic->role !== UserRole::MECHANIC || !$mechanic->is_active) {
                throw new BusinessConflictException('The selected user must be an active Mechanic.');
            }

            $existingActive = JobAssignment::query()->where('job_id', $job->id)
                ->where('mechanic_id', $mechanic->id)->whereNull('revoked_at')->exists();
            if ($existingActive) {
                throw new BusinessConflictException('This Mechanic already has a non-revoked assignment for the Job.');
            }

            $round = ((int) JobAssignment::query()->where('job_id', $job->id)
                ->where('mechanic_id', $mechanic->id)->max('assignment_round')) + 1;

            $assignment = JobAssignment::create([
                'job_id' => $job->id,
                'mechanic_id' => $mechanic->id,
                'assigned_by_id' => $adminId,
                'assignment_round' => $round,
                'status' => AssignmentStatus::ASSIGNED,
                'assigned_at' => now(),
            ]);

            if ($job->status === JobStatus::PENDING) {
                $oldStatus = $job->status;
                $job->status = JobStatus::ASSIGNED;
                $job->save();
                $job->statusHistories()->create([
                    'changed_by_id' => $adminId,
                    'from_status' => $oldStatus,
                    'to_status' => JobStatus::ASSIGNED,
                    'notes' => 'First Mechanic assignment created.',
                    'changed_at' => now(),
                ]);
            }

            return $assignment->refresh()->load(['mechanic:id,name,email', 'job.repairOrder']);
        });

        $this->notifications->notifyMechanicAssigned($assignment);
        return $assignment;
    }

    public function revokeAssignment(int $assignmentId, int $adminId, string $reason): JobAssignment
    {
        [$assignment, $readyRepairOrder] = DB::transaction(function () use ($assignmentId, $adminId, $reason): array {
            // Shared lock order: Repair Order -> Job -> Assignment (see JobProgressService).
            $reference = JobAssignment::query()->with('job:id,repair_order_id')->findOrFail($assignmentId);
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($reference->job->repair_order_id);
            $job = Job::query()->lockForUpdate()->findOrFail($reference->job_id);
            $assignment = JobAssignment::query()->lockForUpdate()->findOrFail($assignmentId);

            if ($assignment->status !== AssignmentStatus::ASSIGNED || $assignment->started_at !== null || $assignment->revoked_at !== null) {
                throw new BusinessConflictException('Only an assigned Job Assignment that has never started can be revoked.');
            }

            $assignment->forceFill([
                'status' => AssignmentStatus::REVOKED,
                'revoked_at' => now(),
                'revoked_by_id' => $adminId,
                'revocation_reason' => $reason,
            ])->save();

            $hasRemainingAssignments = JobAssignment::query()->where('job_id', $job->id)
                ->whereNull('revoked_at')->exists();

            if (!$hasRemainingAssignments && $job->status === JobStatus::ASSIGNED && $job->started_at === null) {
                $oldStatus = $job->status;
                $job->status = JobStatus::PENDING;
                $job->save();
                $job->statusHistories()->create([
                    'changed_by_id' => $adminId,
                    'from_status' => $oldStatus,
                    'to_status' => JobStatus::PENDING,
                    'notes' => 'All unstarted assignments were revoked. ' . $reason,
                    'changed_at' => now(),
                ]);
            }

            // If the revoked assignment was the only unfinished one on a started Job, the
            // remaining Mechanics have already finished: complete the Job now, otherwise
            // it would stay in_progress forever with nobody left to complete it.
            $becameReady = $job->status === JobStatus::IN_PROGRESS
                && $this->progress->completeJobIfAllAssignmentsDone(
                    $job,
                    $repairOrder,
                    $adminId,
                    'Job completed: every remaining assignment was done after an unstarted assignment was revoked.',
                );

            return [
                $assignment->refresh()->load(['mechanic:id,name,email', 'assignedBy:id,name', 'revokedBy:id,name', 'job']),
                $becameReady ? $repairOrder->refresh() : null,
            ];
        });

        if ($readyRepairOrder) {
            $this->notifications->notifyOwnerReadyForInspection($readyRepairOrder);
        }

        return $assignment;
    }

    public function reworkJobsForComplaint(int $complaintId)
    {
        Complaint::query()->findOrFail($complaintId);
        return Job::query()->where('complaint_id', $complaintId)->where('job_type', JobType::REWORK)
            ->with(['assignments.mechanic:id,name,email', 'createdBy:id,name'])
            ->orderBy('created_at')->get();
    }

    public function createReworkJobs(int $complaintId, array $items, int $adminId)
    {
        return DB::transaction(function () use ($complaintId, $items, $adminId) {
            // Lock the parent Repair Order before the Complaint (shared lock order).
            $repairOrderId = Complaint::query()->whereKey($complaintId)->value('repair_order_id')
                ?? throw (new ModelNotFoundException())->setModel(Complaint::class, [$complaintId]);
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($repairOrderId);
            $complaint = Complaint::query()->lockForUpdate()->findOrFail($complaintId);

            if (!in_array($complaint->status, [ComplaintStatus::OPEN, ComplaintStatus::AWAITING_REINSPECTION], true)) {
                throw new BusinessConflictException('Rework Jobs can only be created for open or awaiting-reinspection Complaints.');
            }

            // Rework belongs to the rework cycle. While the order is ready_for_inspection the
            // Owner must re-inspect first; an unresolved review then reopens the cycle.
            if (!in_array($repairOrder->status, [RepairOrderStatus::REWORK_REQUIRED, RepairOrderStatus::IN_PROGRESS], true)) {
                throw new BusinessConflictException('Rework Jobs can only be created while the Repair Order requires rework or is in progress.');
            }

            // Eloquent collection (not collect()) so the created Jobs can be eager-loaded below.
            $created = new EloquentCollection();
            foreach ($items as $item) {
                $job = Job::create([
                    'repair_order_id' => $complaint->repair_order_id,
                    'repair_item_id' => null,
                    'complaint_id' => $complaint->id,
                    'created_by_id' => $adminId,
                    'job_code' => $this->generateJobCode(),
                    'job_type' => JobType::REWORK,
                    'title' => $item['title'],
                    'description' => $item['description'] ?? null,
                    'status' => JobStatus::PENDING,
                ]);
                $job->statusHistories()->create([
                    'changed_by_id' => $adminId,
                    'from_status' => null,
                    'to_status' => JobStatus::PENDING,
                    'notes' => 'Rework Job created for Complaint ' . $complaint->complaint_code . '.',
                    'changed_at' => now(),
                ]);
                $created->push($job);
            }

            $complaint->status = ComplaintStatus::REWORK_IN_PROGRESS;
            $complaint->save();

            return $created->load(['repairOrder', 'complaint', 'createdBy']);
        });
    }

    private function generateJobCode(): string
    {
        do {
            $code = 'JOB-' . now()->format('Y') . '-' . Str::upper(Str::random(10));
        } while (Job::query()->where('job_code', $code)->exists());
        return $code;
    }
}
