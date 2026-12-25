<?php

namespace App\Services\Jobs;

use App\Enums\AssignmentStatus;
use App\Enums\ComplaintStatus;
use App\Enums\JobStatus;
use App\Enums\JobType;
use App\Enums\RepairOrderStatus;
use App\Models\Job;
use App\Models\JobAssignment;
use App\Models\RepairOrder;

/**
 * Propagates Job completion to its Complaint and Repair Order (BR-07, BR-13).
 *
 * Shared by the two events that can finish a Job: a Mechanic completing the
 * last unfinished assignment, and an Admin revoking the last unstarted one.
 *
 * Callers must run inside a transaction and hold row locks in the order
 * Repair Order -> Job -> Assignment, the order used by every Service that
 * locks these rows, so concurrent workflows cannot deadlock each other.
 */
class JobProgressService
{
    /**
     * Marks the Job done when it has at least one non-revoked assignment and all
     * of them are done, then re-evaluates the related Complaint and Repair Order.
     *
     * @return bool True when the Repair Order became ready_for_inspection.
     */
    public function completeJobIfAllAssignmentsDone(Job $job, RepairOrder $repairOrder, int $actorId, string $notes): bool
    {
        if ($job->status === JobStatus::DONE) {
            return false;
        }

        $activeAssignments = JobAssignment::query()
            ->where('job_id', $job->id)
            ->whereNull('revoked_at')
            ->lockForUpdate()
            ->get();

        $allDone = $activeAssignments->isNotEmpty()
            && $activeAssignments->every(fn (JobAssignment $row) => $row->status === AssignmentStatus::DONE);

        if (!$allDone) {
            return false;
        }

        $oldStatus = $job->status;
        $job->status = JobStatus::DONE;
        $job->completed_at = now();
        $job->save();
        $job->statusHistories()->create([
            'changed_by_id' => $actorId,
            'from_status' => $oldStatus,
            'to_status' => JobStatus::DONE,
            'notes' => $notes,
            'changed_at' => now(),
        ]);

        $this->moveComplaintToReinspectionWhenReworkFinished($job);

        return $this->markReadyForInspectionWhenAllWorkFinished($repairOrder, $actorId);
    }

    /** rework_in_progress -> awaiting_reinspection once every Rework Job of the Complaint is done. */
    private function moveComplaintToReinspectionWhenReworkFinished(Job $job): void
    {
        if ($job->job_type !== JobType::REWORK || !$job->complaint_id) {
            return;
        }

        $complaint = $job->complaint()->lockForUpdate()->firstOrFail();
        $unfinishedReworkExists = Job::query()
            ->where('complaint_id', $complaint->id)
            ->where('job_type', JobType::REWORK->value)
            ->where('status', '!=', JobStatus::DONE->value)
            ->exists();

        if (!$unfinishedReworkExists && $complaint->status === ComplaintStatus::REWORK_IN_PROGRESS) {
            $complaint->status = ComplaintStatus::AWAITING_REINSPECTION;
            $complaint->save();
        }
    }

    /** in_progress -> ready_for_inspection once all Jobs are done and no Complaint is open or in rework. */
    private function markReadyForInspectionWhenAllWorkFinished(RepairOrder $repairOrder, int $actorId): bool
    {
        if ($repairOrder->status !== RepairOrderStatus::IN_PROGRESS) {
            return false;
        }

        $unfinishedJobsExist = Job::query()
            ->where('repair_order_id', $repairOrder->id)
            ->where('status', '!=', JobStatus::DONE->value)
            ->exists();
        $blockingComplaintsExist = $repairOrder->complaints()
            ->whereIn('status', [ComplaintStatus::OPEN->value, ComplaintStatus::REWORK_IN_PROGRESS->value])
            ->exists();

        if ($unfinishedJobsExist || $blockingComplaintsExist) {
            return false;
        }

        $repairOrder->status = RepairOrderStatus::READY_FOR_INSPECTION;
        $repairOrder->save();
        $repairOrder->statusHistories()->create([
            'changed_by_id' => $actorId,
            'from_status' => RepairOrderStatus::IN_PROGRESS,
            'to_status' => RepairOrderStatus::READY_FOR_INSPECTION,
            'notes' => 'All Jobs are done and no Complaint is open or in rework.',
            'changed_at' => now(),
        ]);

        return true;
    }
}
