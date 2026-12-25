<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\AssignmentStatus;
use App\Enums\JobStatus;
use App\Enums\RepairOrderStatus;
use App\Models\Service;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** BR-04, BR-05, BR-08 and BR-09: Repair Order creation, draft proposal, submission and cancellation. */
class RepairOrderManagementTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    private User $admin;
    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->admin = User::factory()->admin()->create();
        $this->owner = User::factory()->carOwner()->create();
    }

    public function test_admin_creates_a_repair_order_with_server_controlled_fields(): void
    {
        $vehicle = Vehicle::factory()->create(['owner_id' => $this->owner->id]);
        $otherAdmin = User::factory()->admin()->create();

        $response = $this->actingAsJwt($this->admin)
            ->postJson('/api/v1/admin/repair-orders', [
                'vehicle_id' => $vehicle->id,
                'received_at' => '2026-12-24T09:00:00+08:00',
                'status' => 'completed',
                'created_by_id' => $otherAdmin->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending_diagnosis')
            ->assertJsonPath('data.created_by.id', $this->admin->id);

        $this->assertMatchesRegularExpression('/^RO-\d{4}-[A-Z0-9]{10}$/', $response->json('data.code'));
        $this->assertDatabaseHas('repair_order_status_histories', [
            'repair_order_id' => $response->json('data.id'), 'from_status' => null, 'to_status' => 'pending_diagnosis',
        ]);
    }

    public function test_repair_item_snapshots_the_service_price_and_computes_subtotal(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::PENDING_DIAGNOSIS, 0);
        $service = Service::factory()->create(['name' => 'Brake Pad Replacement', 'price' => '650000.50']);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/items", [
                'service_id' => $service->id, 'quantity' => 3, 'unit_price' => '1.00', 'subtotal' => '1.00',
            ])
            ->assertCreated()
            ->assertJsonPath('data.service_name', 'Brake Pad Replacement')
            ->assertJsonPath('data.unit_price', '650000.50')
            ->assertJsonPath('data.subtotal', '1950001.50');

        $service->update(['price' => '1.00']);
        $this->actingAsJwt($this->admin)
            ->getJson("/api/v1/admin/repair-orders/{$repairOrder->id}/items")
            ->assertJsonPath('data.0.unit_price', '650000.50');
    }

    public function test_inactive_service_and_non_positive_quantity_are_rejected(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::PENDING_DIAGNOSIS, 0);
        $inactive = Service::factory()->inactive()->create();

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/items", ['service_id' => $inactive->id, 'quantity' => 0])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['service_id', 'quantity']);
    }

    public function test_proposal_requires_a_diagnosis_before_submission(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::PENDING_DIAGNOSIS);
        $repairOrder->update(['diagnosis' => null]);

        $this->actingAsJwt($this->admin)->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/submit-proposal")->assertStatus(409);

        $this->actingAsJwt($this->admin)->patchJson("/api/v1/admin/repair-orders/{$repairOrder->id}", ['diagnosis' => 'Worn pads.']);
        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/submit-proposal")
            ->assertOk()
            ->assertJsonPath('data.status', 'awaiting_approval');

        Mail::assertSent(\App\Mail\RepairOrderEventMail::class, fn ($mail) => $mail->hasTo($this->owner->email));
    }

    public function test_workflow_continues_without_email_when_smtp_credentials_are_missing(): void
    {
        config(['mail.mailers.smtp.username' => null, 'mail.mailers.smtp.password' => null]);
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::PENDING_DIAGNOSIS);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/submit-proposal")
            ->assertOk()
            ->assertJsonPath('data.status', 'awaiting_approval');

        Mail::assertNothingSent();
    }

    public function test_submitted_proposal_is_locked_for_editing(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL);
        $item = $repairOrder->repairItems()->first();

        $this->actingAsJwt($this->admin)
            ->patchJson("/api/v1/admin/repair-orders/{$repairOrder->id}/items/{$item->id}", ['quantity' => 5])
            ->assertStatus(409);
        $this->actingAsJwt($this->admin)
            ->deleteJson("/api/v1/admin/repair-orders/{$repairOrder->id}/items/{$item->id}")
            ->assertStatus(409);
        $this->actingAsJwt($this->admin)
            ->patchJson("/api/v1/admin/repair-orders/{$repairOrder->id}", ['diagnosis' => 'Changed.'])
            ->assertStatus(409);
    }

    public function test_cancelling_an_approved_order_cancels_jobs_and_revokes_unstarted_assignments(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::APPROVED);
        $job = $this->regularJobFor($repairOrder, JobStatus::ASSIGNED);
        $assignment = $this->assignmentFor($job, User::factory()->mechanic()->create());

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/cancel", ['reason' => 'Customer withdrew.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'cancelled']);
        $this->assertDatabaseHas('job_assignments', ['id' => $assignment->id, 'status' => 'revoked', 'revoked_by_id' => $this->admin->id]);
        $this->assertNotNull($repairOrder->fresh()->cancelled_at);
    }

    public function test_cancellation_after_work_started_is_rejected_atomically(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::IN_PROGRESS);
        $job = $this->regularJobFor($repairOrder, JobStatus::IN_PROGRESS);
        $this->assignmentFor($job, User::factory()->mechanic()->create(), AssignmentStatus::IN_PROGRESS);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/cancel", ['reason' => 'Too late.'])
            ->assertStatus(409);

        $this->assertDatabaseHas('repair_orders', ['id' => $repairOrder->id, 'status' => 'in_progress']);
        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'in_progress']);
    }

    public function test_cancellation_requires_a_reason(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::PENDING_DIAGNOSIS);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/cancel")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('reason');
    }

    public function test_admin_can_filter_repair_orders_by_status(): void
    {
        $this->repairOrderFor($this->owner, RepairOrderStatus::PENDING_DIAGNOSIS);
        $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL);

        $this->actingAsJwt($this->admin)
            ->getJson('/api/v1/admin/repair-orders?status=awaiting_approval&per_page=5')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('data.0.status', 'awaiting_approval');
    }
}
