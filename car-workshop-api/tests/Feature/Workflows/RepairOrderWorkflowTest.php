<?php

namespace Tests\Feature\Workflows;

use App\Models\Service;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * End-to-end workflow through the HTTP API, from Repair Order creation to Invoice:
 * Admin -> Car Owner approval -> Mechanic work -> customer inspection -> rework -> Invoice.
 */
class RepairOrderWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $owner;
    private User $mechanic;
    private Vehicle $vehicle;
    private Service $brakeService;
    private Service $oilService;

    protected function setUp(): void
    {
        parent::setUp();

        // Pretend SMTP is configured so notification code paths run; Mail::fake() captures them.
        config(['mail.mailers.smtp.username' => 'test', 'mail.mailers.smtp.password' => 'test']);
        Mail::fake();

        $this->admin = User::factory()->admin()->create();
        $this->owner = User::factory()->carOwner()->create();
        $this->mechanic = User::factory()->mechanic()->create();
        $this->vehicle = Vehicle::factory()->create([
            'owner_id' => $this->owner->id, 'brand' => 'Toyota', 'model' => 'Avanza', 'license_plate' => 'DK 1234 AB',
        ]);
        $this->brakeService = Service::factory()->create(['name' => 'Brake Pad Replacement', 'price' => '650000.00']);
        $this->oilService = Service::factory()->create(['name' => 'Brake Fluid Flush', 'price' => '200000.00']);
    }

    public function test_full_workflow_from_repair_order_to_invoice_when_owner_is_satisfied(): void
    {
        $repairOrderId = $this->createSubmittedProposal([[$this->brakeService, 2], [$this->oilService, 1]]);

        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/approve", ['notes' => 'Go ahead.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonCount(2, 'data.jobs');

        $this->completeAllOpenJobs($repairOrderId);
        $this->assertRepairOrderStatus($repairOrderId, 'ready_for_inspection');

        $response = $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections", ['notes' => 'All good.'])
            ->assertCreated()
            ->assertJsonPath('data.inspection.result', 'satisfied')
            ->assertJsonPath('data.repair_order.status', 'completed')
            ->assertJsonPath('data.invoice.total', '1500000.00')
            ->assertJsonCount(2, 'data.invoice.items');

        $invoiceId = $response->json('data.invoice.id');
        $this->assertDatabaseHas('invoices', ['id' => $invoiceId, 'repair_order_id' => $repairOrderId, 'status' => 'issued']);
        $this->assertDatabaseHas('repair_order_status_histories', [
            'repair_order_id' => $repairOrderId, 'from_status' => 'ready_for_inspection', 'to_status' => 'completed',
        ]);

        $this->actingAsJwt($this->owner)->getJson('/api/v1/owner/invoices')
            ->assertOk()->assertJsonPath('meta.total', 1);
        $this->actingAsJwt($this->owner)->getJson("/api/v1/owner/invoices/{$invoiceId}")
            ->assertOk()->assertJsonPath('data.invoice_number', $response->json('data.invoice.invoice_number'));
    }

    public function test_rework_cycle_with_new_complaint_and_reinspection(): void
    {
        $repairOrderId = $this->createSubmittedProposal([[$this->brakeService, 1]]);
        $this->actingAsJwt($this->owner)->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/approve")->assertOk();
        $this->completeAllOpenJobs($repairOrderId);

        // First inspection: the owner reports a new complaint.
        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections", [
                'new_complaints' => [['description' => 'The brake pedal still squeaks.']],
            ])
            ->assertCreated()
            ->assertJsonPath('data.inspection.result', 'not_satisfied')
            ->assertJsonPath('data.repair_order.status', 'rework_required')
            ->assertJsonPath('data.invoice', null);

        $complaintId = $this->actingAsJwt($this->owner)
            ->getJson("/api/v1/owner/repair-orders/{$repairOrderId}/complaints")
            ->assertOk()
            ->assertJsonPath('data.0.status', 'open')
            ->json('data.0.id');
        $this->assertDatabaseHas('complaint_inspection_reviews', ['complaint_id' => $complaintId, 'result' => 'unresolved']);

        // Admin creates a Rework Job; the mechanic completes it.
        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/complaints/{$complaintId}/rework-jobs", [
                'jobs' => [['title' => 'Re-seat brake pads', 'description' => 'Fix the squeak.']],
            ])
            ->assertCreated();
        $this->assertDatabaseHas('complaints', ['id' => $complaintId, 'status' => 'rework_in_progress']);

        $this->completeAllOpenJobs($repairOrderId);
        $this->assertDatabaseHas('complaints', ['id' => $complaintId, 'status' => 'awaiting_reinspection']);
        $this->assertRepairOrderStatus($repairOrderId, 'ready_for_inspection');

        // Re-inspection resolves the complaint, completing the order; rework is not billed.
        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections", [
                'complaint_reviews' => [['complaint_id' => $complaintId, 'result' => 'resolved', 'notes' => 'Fixed.']],
            ])
            ->assertCreated()
            ->assertJsonPath('data.inspection.result', 'satisfied')
            ->assertJsonPath('data.repair_order.status', 'completed')
            ->assertJsonPath('data.invoice.total', '650000.00')
            ->assertJsonCount(1, 'data.invoice.items');

        $this->assertDatabaseHas('complaints', ['id' => $complaintId, 'status' => 'resolved']);
        $this->actingAsJwt($this->owner)->getJson("/api/v1/owner/complaints/{$complaintId}/reviews")
            ->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_reinspection_without_reviewing_awaiting_complaint_is_rejected_atomically(): void
    {
        $repairOrderId = $this->createSubmittedProposal([[$this->brakeService, 1]]);
        $this->actingAsJwt($this->owner)->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/approve")->assertOk();
        $this->completeAllOpenJobs($repairOrderId);
        $this->actingAsJwt($this->owner)->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections", [
            'new_complaints' => [['description' => 'Noise when braking.']],
        ])->assertCreated();
        $complaintId = $this->actingAsJwt($this->owner)
            ->getJson("/api/v1/owner/repair-orders/{$repairOrderId}/complaints")->json('data.0.id');
        $this->actingAsJwt($this->admin)->postJson("/api/v1/admin/complaints/{$complaintId}/rework-jobs", [
            'jobs' => [['title' => 'Check brake caliper']],
        ])->assertCreated();
        $this->completeAllOpenJobs($repairOrderId);

        // Missing review for the awaiting complaint -> 422 and nothing is stored.
        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections", [
                'new_complaints' => [['description' => 'Another issue.']],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('complaint_reviews');

        $this->assertDatabaseCount('inspections', 1);
        $this->assertDatabaseCount('complaints', 1);
        $this->assertRepairOrderStatus($repairOrderId, 'ready_for_inspection');
    }

    public function test_inspection_is_rejected_when_repair_order_is_not_ready(): void
    {
        $repairOrderId = $this->createSubmittedProposal([[$this->brakeService, 1]]);

        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections")
            ->assertStatus(409);

        $this->assertDatabaseCount('inspections', 0);
    }

    public function test_owner_cannot_access_another_owners_repair_order_or_vehicle(): void
    {
        $repairOrderId = $this->createSubmittedProposal([[$this->brakeService, 1]]);
        $otherOwner = User::factory()->carOwner()->create();

        $this->actingAsJwt($otherOwner)->postJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections")->assertNotFound();
        $this->actingAsJwt($otherOwner)->getJson("/api/v1/owner/repair-orders/{$repairOrderId}/inspections")->assertNotFound();
        $this->actingAsJwt($otherOwner)->getJson("/api/v1/owner/vehicles/{$this->vehicle->id}")->assertNotFound();
        $this->actingAsJwt($otherOwner)->getJson('/api/v1/owner/vehicles')->assertOk()->assertJsonCount(0, 'data');

        $this->actingAsJwt($this->owner)->getJson('/api/v1/owner/vehicles')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.repair_orders_count', 1);
        $this->actingAsJwt($this->owner)->getJson("/api/v1/owner/vehicles/{$this->vehicle->id}/repair-orders")
            ->assertOk()->assertJsonCount(1, 'data');
    }

    /**
     * Admin creates a Repair Order, records the diagnosis, adds items and submits the proposal.
     *
     * @param  array<int, array{0: Service, 1: int}>  $items  [service, quantity] pairs
     */
    private function createSubmittedProposal(array $items): int
    {
        $repairOrderId = $this->actingAsJwt($this->admin)
            ->postJson('/api/v1/admin/repair-orders', ['vehicle_id' => $this->vehicle->id, 'received_at' => now()->toISOString()])
            ->assertCreated()
            ->json('data.id');

        $this->actingAsJwt($this->admin)
            ->patchJson("/api/v1/admin/repair-orders/{$repairOrderId}", ['diagnosis' => 'Brakes are worn and squeaking.'])
            ->assertOk();

        foreach ($items as [$service, $quantity]) {
            $this->actingAsJwt($this->admin)
                ->postJson("/api/v1/admin/repair-orders/{$repairOrderId}/items", ['service_id' => $service->id, 'quantity' => $quantity])
                ->assertCreated();
        }

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrderId}/submit-proposal")
            ->assertOk()
            ->assertJsonPath('data.status', 'awaiting_approval');

        return $repairOrderId;
    }

    /** Admin assigns the mechanic to every pending Job of the order; the mechanic starts and completes each one. */
    private function completeAllOpenJobs(int $repairOrderId): void
    {
        $jobs = $this->actingAsJwt($this->admin)
            ->getJson("/api/v1/admin/jobs?repair_order_id={$repairOrderId}&status=pending")
            ->assertOk()
            ->json('data');

        foreach ($jobs as $job) {
            $assignmentId = $this->actingAsJwt($this->admin)
                ->postJson("/api/v1/admin/jobs/{$job['id']}/assignments", ['mechanic_id' => $this->mechanic->id])
                ->assertCreated()
                ->json('data.id');

            $this->actingAsJwt($this->mechanic)->postJson("/api/v1/mechanic/job-assignments/{$assignmentId}/start")->assertOk();
            $this->actingAsJwt($this->mechanic)
                ->postJson("/api/v1/mechanic/job-assignments/{$assignmentId}/complete", ['notes' => 'Done.'])
                ->assertOk();
        }
    }

    private function assertRepairOrderStatus(int $repairOrderId, string $status): void
    {
        $this->assertDatabaseHas('repair_orders', ['id' => $repairOrderId, 'status' => $status]);
    }
}
