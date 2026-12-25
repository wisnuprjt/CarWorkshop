<?php

namespace App\Services\Jobs;

use App\Enums\AssignmentStatus;
use App\Enums\JobStatus;
use App\Enums\RepairOrderStatus;
use App\Exceptions\BusinessConflictException;
use App\Models\Job;
use App\Models\JobAssignment;
use App\Models\RepairOrder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class JobExecutionService
{
    public function __construct(
        private readonly JobNotificationService $notifications,
        private readonly JobProgressService $progress,
    ) {}

    public function paginateForMechanic(int $mechanicId, array $filters): LengthAwarePaginator
    {
        $query = Job::query()->whereHas('assignments', fn (Builder $q) => $q
            ->where('mechanic_id', $mechanicId)->whereNull('revoked_at'))
            ->with(['repairOrder.vehicle', 'complaint', 'assignments' => fn ($q) => $q
                ->where('mechanic_id', $mechanicId)->whereNull('revoked_at')]);

        if (!empty($filters['status'])) $query->where('status', $filters['status']);
        if (!empty($filters['job_type'])) $query->where('job_type', $filters['job_type']);

        return $query->orderByDesc('created_at')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function findJobForMechanic(int $jobId, int $mechanicId): Job
    {
        return Job::query()->whereHas('assignments', fn (Builder $q) => $q
            ->where('mechanic_id', $mechanicId)->whereNull('revoked_at'))
            ->with(['repairOrder.vehicle', 'complaint', 'assignments' => fn ($q) => $q
                ->where('mechanic_id', $mechanicId)->whereNull('revoked_at')])
            ->findOrFail($jobId);
    }

    public function findAssignmentForMechanic(int $assignmentId, int $mechanicId): JobAssignment
    {
        return JobAssignment::query()->where('mechanic_id', $mechanicId)->with([
            'mechanic:id,name,email', 'job.repairOrder.vehicle', 'job.complaint',
        ])->findOrFail($assignmentId);
    }

    public function startAssignment(int $assignmentId, int $mechanicId): JobAssignment
    {
        return DB::transaction(function () use ($assignmentId, $mechanicId): JobAssignment {
            [$repairOrder, $job, $assignment] = $this->lockOwnAssignment($assignmentId, $mechanicId);

            if ($assignment->status !== AssignmentStatus::ASSIGNED || $assignment->revoked_at !== null || $assignment->started_at !== null) {
                throw new BusinessConflictException('Only your assigned, non-revoked assignment can be started.');
            }
            if (!in_array($job->status, [JobStatus::PENDING, JobStatus::ASSIGNED, JobStatus::IN_PROGRESS], true)) {
                throw new BusinessConflictException('This Job cannot be started in its current state.');
            }

            $assignment->status = AssignmentStatus::IN_PROGRESS;
            $assignment->started_at = now();
            $assignment->save();

            if (in_array($job->status, [JobStatus::PENDING, JobStatus::ASSIGNED], true)) {
                $oldJobStatus = $job->status;
                $job->status = JobStatus::IN_PROGRESS;
                $job->started_at ??= now();
                $job->save();
                $job->statusHistories()->create([
                    'changed_by_id' => $mechanicId,
                    'from_status' => $oldJobStatus,
                    'to_status' => JobStatus::IN_PROGRESS,
                    'notes' => 'First assigned Mechanic started the Job.',
                    'changed_at' => now(),
                ]);
            }

            if (in_array($repairOrder->status, [RepairOrderStatus::APPROVED, RepairOrderStatus::REWORK_REQUIRED], true)) {
                $oldRoStatus = $repairOrder->status;
                $repairOrder->status = RepairOrderStatus::IN_PROGRESS;
                $repairOrder->save();
                $repairOrder->statusHistories()->create([
                    'changed_by_id' => $mechanicId,
                    'from_status' => $oldRoStatus,
                    'to_status' => RepairOrderStatus::IN_PROGRESS,
                    'notes' => 'First assigned Mechanic started work on this Repair Order.',
                    'changed_at' => now(),
                ]);
            }

            return $assignment->refresh()->load(['mechanic:id,name,email', 'job.repairOrder']);
        });
    }

    public function completeAssignment(int $assignmentId, int $mechanicId, ?string $notes): JobAssignment
    {
        [$assignment, $readyRepairOrder] = DB::transaction(function () use ($assignmentId, $mechanicId, $notes): array {
            [$repairOrder, $job, $assignment] = $this->lockOwnAssignment($assignmentId, $mechanicId);

            if ($assignment->status !== AssignmentStatus::IN_PROGRESS || $assignment->revoked_at !== null) {
                throw new BusinessConflictException('Only your in-progress assignment can be completed.');
            }

            $assignment->status = AssignmentStatus::DONE;
            $assignment->completed_at = now();
            $assignment->save();

            // A Job is done only when every non-revoked assignment is done (multi-mechanic Jobs).
            $becameReady = $this->progress->completeJobIfAllAssignmentsDone(
                $job,
                $repairOrder,
                $mechanicId,
                $notes ?: 'All non-revoked Mechanic assignments completed the Job.',
            );

            return [
                $assignment->refresh()->load(['mechanic:id,name,email', 'job.repairOrder']),
                $becameReady ? $repairOrder->refresh() : null,
            ];
        });

        if ($readyRepairOrder) {
            $this->notifications->notifyOwnerReadyForInspection($readyRepairOrder);
        }

        return $assignment;
    }

    /**
     * Locks Repair Order -> Job -> Assignment (the shared lock order) for an
     * assignment owned by the Mechanic; another Mechanic's assignment is a 404.
     *
     * @return array{0: RepairOrder, 1: Job, 2: JobAssignment}
     */
    private function lockOwnAssignment(int $assignmentId, int $mechanicId): array
    {
        // Unlocked read only to discover the parents; job_id never changes after creation.
        $reference = JobAssignment::query()
            ->where('mechanic_id', $mechanicId)
            ->with('job:id,repair_order_id')
            ->findOrFail($assignmentId);

        $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($reference->job->repair_order_id);
        $job = Job::query()->lockForUpdate()->findOrFail($reference->job_id);
        $assignment = JobAssignment::query()->lockForUpdate()->findOrFail($assignmentId);

        return [$repairOrder, $job, $assignment];
    }
}
