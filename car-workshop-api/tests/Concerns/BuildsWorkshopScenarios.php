<?php

namespace Tests\Concerns;

use App\Enums\AssignmentStatus;
use App\Enums\ComplaintStatus;
use App\Enums\JobStatus;
use App\Enums\JobType;
use App\Enums\RepairOrderStatus;
use App\Models\Complaint;
use App\Models\Job;
use App\Models\JobAssignment;
use App\Models\RepairItem;
use App\Models\RepairOrder;
use App\Models\Service;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Support\Str;

/**
 * Builds workflow states directly through models so each test can exercise a
 * single API action without replaying the whole workflow over HTTP.
 */
trait BuildsWorkshopScenarios
{
    protected function repairOrderFor(User $owner, RepairOrderStatus $status, int $itemCount = 1): RepairOrder
    {
        $admin = User::factory()->admin()->create();
        $vehicle = Vehicle::factory()->create(['owner_id' => $owner->id]);
        $repairOrder = RepairOrder::factory()->create([
            'vehicle_id' => $vehicle->id,
            'created_by_id' => $admin->id,
            'status' => $status,
            'diagnosis' => 'Worn brake pads.',
        ]);

        for ($i = 0; $i < $itemCount; $i++) {
            $service = Service::factory()->create(['price' => '100000.00']);
            RepairItem::factory()->create([
                'repair_order_id' => $repairOrder->id,
                'service_id' => $service->id,
                'service_name_snapshot' => $service->name,
                'unit_price_snapshot' => '100000.00',
                'quantity' => 1,
                'subtotal' => '100000.00',
            ]);
        }

        return $repairOrder;
    }

    protected function regularJobFor(RepairOrder $repairOrder, JobStatus $status = JobStatus::PENDING): Job
    {
        $repairItem = $repairOrder->repairItems()->whereDoesntHave('job')->firstOrFail();

        return Job::create([
            'repair_order_id' => $repairOrder->id,
            'repair_item_id' => $repairItem->id,
            'created_by_id' => $repairOrder->created_by_id,
            'job_code' => 'JOB-TEST-' . Str::upper(Str::random(8)),
            'job_type' => JobType::REGULAR,
            'title' => $repairItem->service_name_snapshot,
            'status' => $status,
        ]);
    }

    protected function assignmentFor(Job $job, User $mechanic, AssignmentStatus $status = AssignmentStatus::ASSIGNED): JobAssignment
    {
        return JobAssignment::create([
            'job_id' => $job->id,
            'mechanic_id' => $mechanic->id,
            'assigned_by_id' => $job->created_by_id,
            'assignment_round' => 1,
            'status' => $status,
            'assigned_at' => now(),
            'started_at' => $status === AssignmentStatus::ASSIGNED ? null : now(),
            'completed_at' => $status === AssignmentStatus::DONE ? now() : null,
        ]);
    }

    protected function complaintFor(RepairOrder $repairOrder, ComplaintStatus $status): Complaint
    {
        return Complaint::create([
            'repair_order_id' => $repairOrder->id,
            'reported_by_id' => $repairOrder->vehicle->owner_id,
            'complaint_code' => 'CMP-TEST-' . Str::upper(Str::random(8)),
            'description' => 'Brake pedal still squeaks.',
            'status' => $status,
        ]);
    }
}
