<?php

namespace Database\Seeders;

use App\Models\Complaint;
use App\Models\Job;
use App\Models\RepairOrder;
use App\Models\Service;
use App\Models\User;
use App\Models\Vehicle;
use App\Services\Inspections\InspectionService;
use App\Services\Jobs\JobExecutionService;
use App\Services\Jobs\JobManagementService;
use App\Services\RepairOrders\RepairOrderService;
use App\Services\RepairOrders\RepairProposalService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Demo Repair Orders at later workflow stages, for the CMS demo and Postman.
 *
 * Every scenario is driven through the same Service Layer the API uses, so
 * statuses, Jobs, assignments, complaints, status histories and Invoices are
 * exactly what the real workflow produces. Each scenario is keyed by a fixed
 * Repair Order code and skipped when it already exists, so re-seeding is safe.
 */
class DemoWorkflowSeeder extends Seeder
{
    private User $admin;
    private User $ownerOne;
    private User $ownerTwo;
    private User $mechanicOne;
    private User $mechanicTwo;

    public function __construct(
        private readonly RepairOrderService $repairOrders,
        private readonly RepairProposalService $proposals,
        private readonly JobManagementService $jobs,
        private readonly JobExecutionService $execution,
        private readonly InspectionService $inspections,
    ) {}

    public function run(): void
    {
        // Seeding must never email real inboxes: keep notification mail in memory.
        config(['mail.default' => 'array']);

        $this->admin = $this->user('admin@car-workshop.test');
        $this->ownerOne = $this->user('owner@car-workshop.test');
        $this->ownerTwo = $this->user('owner2@car-workshop.test');
        $this->mechanicOne = $this->user('mechanic1@car-workshop.test');
        $this->mechanicTwo = $this->user('mechanic2@car-workshop.test');

        $this->seedCompletedWithInvoice();
        $this->seedReworkRequired();
        $this->seedInProgress();
        $this->seedReadyForInspection();
    }

    /** RO-2026-00003: completed after one rework cycle; Invoice issued. */
    private function seedCompletedWithInvoice(): void
    {
        $this->scenario('RO-2026-00003', 'DK 9012 EF', $this->ownerOne, 'Front brakes squeal and the battery is weak.',
            [['Brake Inspection', 1], ['Battery Replacement', 1]],
            function (RepairOrder $repairOrder): void {
                $this->approveAndFinishAllJobs($repairOrder, $this->ownerOne);

                $this->inspections->recordInspection($repairOrder->id, $this->ownerOne->id, [
                    'notes' => 'Brakes still squeal slightly.',
                    'new_complaints' => [['description' => 'Front brakes still squeal when braking at low speed.']],
                ]);
                $complaint = Complaint::query()->where('repair_order_id', $repairOrder->id)->firstOrFail();
                $this->jobs->createReworkJobs($complaint->id, [
                    ['title' => 'Clean and re-lubricate brake calipers', 'description' => 'Address the low-speed squeal.'],
                ], $this->admin->id);
                $this->finishPendingJobs($repairOrder, $this->mechanicTwo);

                $this->inspections->recordInspection($repairOrder->id, $this->ownerOne->id, [
                    'notes' => 'Everything is fine now.',
                    'complaint_reviews' => [['complaint_id' => $complaint->id, 'result' => 'resolved', 'notes' => 'No more squeal.']],
                ]);
            });
    }

    /** RO-2026-00004: owner reported a complaint; Admin still has to create Rework Jobs. */
    private function seedReworkRequired(): void
    {
        $this->scenario('RO-2026-00004', 'DK 3456 GH', $this->ownerTwo, 'Dent on the rear door and worn tyres.',
            [['Dent Repair', 1], ['Tyre Replacement', 2]],
            function (RepairOrder $repairOrder): void {
                $this->approveAndFinishAllJobs($repairOrder, $this->ownerTwo);

                $this->inspections->recordInspection($repairOrder->id, $this->ownerTwo->id, [
                    'notes' => 'Dent repair is not finished properly.',
                    'new_complaints' => [['description' => 'A small dent is still visible on the rear door.']],
                ]);
            });
    }

    /** RO-2026-00005: work in progress; one Job started by Mechanic One, one assigned to Mechanic Two. */
    private function seedInProgress(): void
    {
        $this->scenario('RO-2026-00005', 'DK 7890 IJ', $this->ownerOne, 'Engine oil is overdue and the car pulls to the left.',
            [['Oil Change', 1], ['Wheel Alignment', 1]],
            function (RepairOrder $repairOrder): void {
                $this->proposals->approve($repairOrder->id, $this->ownerOne->id, 'Please proceed.');
                [$oilJob, $alignmentJob] = $this->jobsOf($repairOrder);

                $started = $this->jobs->assignMechanic($oilJob->id, $this->mechanicOne->id, $this->admin->id);
                $this->execution->startAssignment($started->id, $this->mechanicOne->id);
                $this->jobs->assignMechanic($alignmentJob->id, $this->mechanicTwo->id, $this->admin->id);
            });
    }

    /** RO-2026-00006: all Jobs done; waiting for the owner's inspection. */
    private function seedReadyForInspection(): void
    {
        $this->scenario('RO-2026-00006', 'DK 2468 KL', $this->ownerOne, 'Brake response feels soft.',
            [['Brake Inspection', 1]],
            fn (RepairOrder $repairOrder) => $this->approveAndFinishAllJobs($repairOrder, $this->ownerOne));
    }

    /**
     * Creates the Repair Order with its proposal, submits it, then runs the
     * scenario-specific steps; finally pins the readable demo code.
     *
     * @param  array<int, array{0: string, 1: int}>  $items  [service name, quantity]
     */
    private function scenario(string $code, string $licensePlate, User $owner, string $diagnosis, array $items, callable $steps): void
    {
        if (RepairOrder::query()->where('code', $code)->exists()) {
            return;
        }

        $vehicle = Vehicle::query()->where('license_plate', $licensePlate)->where('owner_id', $owner->id)->first()
            ?? throw new RuntimeException("Demo vehicle [{$licensePlate}] is missing. Run VehicleSeeder first.");

        // One transaction per scenario: a failure leaves no half-built order behind
        // (the services' own transactions become savepoints inside it).
        DB::transaction(function () use ($code, $vehicle, $diagnosis, $items, $steps): void {
            $repairOrder = $this->repairOrders->create([
                'vehicle_id' => $vehicle->id,
                'received_at' => now()->subDays(3),
                'diagnosis' => $diagnosis,
            ], $this->admin->id);

            foreach ($items as [$serviceName, $quantity]) {
                $service = Service::query()->where('name', $serviceName)->first()
                    ?? throw new RuntimeException("Demo service [{$serviceName}] is missing. Run ServiceSeeder first.");
                $this->repairOrders->addItem($repairOrder->id, ['service_id' => $service->id, 'quantity' => $quantity]);
            }

            $this->proposals->submit($repairOrder->id, $this->admin->id);
            $steps($repairOrder);

            $repairOrder->newQuery()->whereKey($repairOrder->id)->update(['code' => $code]);
        });
    }

    private function approveAndFinishAllJobs(RepairOrder $repairOrder, User $owner): void
    {
        $this->proposals->approve($repairOrder->id, $owner->id, 'I approve the proposed services.');
        $this->finishPendingJobs($repairOrder, $this->mechanicOne);
    }

    /** Assigns every pending Job to the mechanic, who starts and completes it. */
    private function finishPendingJobs(RepairOrder $repairOrder, User $mechanic): void
    {
        foreach ($this->jobsOf($repairOrder, 'pending') as $job) {
            $assignment = $this->jobs->assignMechanic($job->id, $mechanic->id, $this->admin->id);
            $this->execution->startAssignment($assignment->id, $mechanic->id);
            $this->execution->completeAssignment($assignment->id, $mechanic->id, 'Work completed.');
        }
    }

    /** @return array<int, Job> */
    private function jobsOf(RepairOrder $repairOrder, ?string $status = null): array
    {
        return Job::query()
            ->where('repair_order_id', $repairOrder->id)
            ->when($status, fn ($query) => $query->where('status', $status))
            ->orderBy('id')
            ->get()
            ->all();
    }

    private function user(string $email): User
    {
        return User::query()->where('email', $email)->first()
            ?? throw new RuntimeException("Demo user [{$email}] is missing. Run UserSeeder first.");
    }
}
