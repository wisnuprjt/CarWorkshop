<?php

namespace App\Services\Jobs;

use App\Enums\AssignmentStatus;
use App\Enums\ComplaintStatus;
use App\Enums\JobStatus;
use App\Enums\JobType;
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
    public function __construct(private readonly JobNotificationService $notifications) {}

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
            $assignment = JobAssignment::query()->where('mechanic_id', $mechanicId)
                ->lockForUpdate()->findOrFail($assignmentId);
            $job = Job::query()->lockForUpdate()->findOrFail($assignment->job_id);
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($job->repair_order_id);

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
        $result = DB::transaction(function () use ($assignmentId, $mechanicId, $notes): array {
            $assignment = JobAssignment::query()->where('mechanic_id', $mechanicId)
                ->lockForUpdate()->findOrFail($assignmentId);
            $job = Job::query()->lockForUpdate()->findOrFail($assignment->job_id);
            $repairOrder = RepairOrder::query()->lockForUpdate()->findOrFail($job->repair_order_id);

            if ($assignment->status !== AssignmentStatus::IN_PROGRESS || $assignment->revoked_at !== null) {
                throw new BusinessConflictException('Only your in-progress assignment can be completed.');
            }

            $assignment->status = AssignmentStatus::DONE;
            $assignment->completed_at = now();
            $assignment->save();

            $activeAssignments = JobAssignment::query()->where('job_id', $job->id)
                ->whereNull('revoked_at')->lockForUpdate()->get();
            $jobJustCompleted = false;

            if ($activeAssignments->isNotEmpty() && $activeAssignments->every(
                fn (JobAssignment $row) => $row->status === AssignmentStatus::DONE
            )) {
                if ($job->status !== JobStatus::DONE) {
                    $oldStatus = $job->status;
                    $job->status = JobStatus::DONE;
                    $job->completed_at = now();
                    $job->save();
                    $job->statusHistories()->create([
                        'changed_by_id' => $mechanicId,
                        'from_status' => $oldStatus,
                        'to_status' => JobStatus::DONE,
                        'notes' => $notes ?: 'All non-revoked Mechanic assignments completed the Job.',
                        'changed_at' => now(),
                    ]);
                    $jobJustCompleted = true;
                }
            }

            if ($jobJustCompleted && $job->job_type === JobType::REWORK && $job->complaint_id) {
                $complaint = $job->complaint()->lockForUpdate()->firstOrFail();
                $unfinishedReworkExists = Job::query()->where('complaint_id', $complaint->id)
                    ->where('job_type', JobType::REWORK)->where('status', '!=', JobStatus::DONE->value)->exists();
                if (!$unfinishedReworkExists && $complaint->status === ComplaintStatus::REWORK_IN_PROGRESS) {
                    $complaint->status = ComplaintStatus::AWAITING_REINSPECTION;
                    $complaint->save();
                }
            }

            $unfinishedJobsExist = Job::query()->where('repair_order_id', $repairOrder->id)
                ->where('status', '!=', JobStatus::DONE->value)->exists();
            $blockingComplaintsExist = $repairOrder->complaints()
                ->whereIn('status', [ComplaintStatus::OPEN->value, ComplaintStatus::REWORK_IN_PROGRESS->value])->exists();
            $becameReadyForInspection = false;

            if (!$unfinishedJobsExist && !$blockingComplaintsExist && $repairOrder->status === RepairOrderStatus::IN_PROGRESS) {
                $oldStatus = $repairOrder->status;
                $repairOrder->status = RepairOrderStatus::READY_FOR_INSPECTION;
                $repairOrder->save();
                $repairOrder->statusHistories()->create([
                    'changed_by_id' => $mechanicId,
                    'from_status' => $oldStatus,
                    'to_status' => RepairOrderStatus::READY_FOR_INSPECTION,
                    'notes' => 'All Jobs are done and no Complaint is open or in rework.',
                    'changed_at' => now(),
                ]);
                $becameReadyForInspection = true;
            }

            $assignment->refresh()->load(['mechanic:id,name,email', 'job.repairOrder']);
            $repairOrder->refresh();

            return [$assignment, $becameReadyForInspection ? $repairOrder : null];
        });

        [$assignment, $readyRepairOrder] = $result;
        if ($readyRepairOrder) {
            $this->notifications->notifyOwnerReadyForInspection($readyRepairOrder);
        }
        return $assignment;
    }
}
