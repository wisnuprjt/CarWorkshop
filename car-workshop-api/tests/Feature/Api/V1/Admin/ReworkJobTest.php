<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\ComplaintStatus;
use App\Enums\RepairOrderStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** BR-13: Rework Jobs stay on the original Repair Order and only within the rework cycle. */
class ReworkJobTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    public function test_admin_creates_rework_jobs_for_an_open_complaint(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::REWORK_REQUIRED);
        $complaint = $this->complaintFor($repairOrder, ComplaintStatus::OPEN);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/complaints/{$complaint->id}/rework-jobs", [
                'jobs' => [['title' => 'Re-seat brake pads'], ['title' => 'Inspect caliper', 'description' => 'Check for wear.']],
            ])
            ->assertCreated()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.job_type', 'rework');

        $this->assertDatabaseHas('complaints', ['id' => $complaint->id, 'status' => 'rework_in_progress']);
        $this->assertDatabaseHas('jobs', [
            'complaint_id' => $complaint->id, 'repair_order_id' => $repairOrder->id, 'repair_item_id' => null,
            'created_by_id' => $this->admin->id,
        ]);
        $this->assertDatabaseCount('repair_orders', 1);
    }

    public function test_repair_order_list_includes_complaints_for_the_rework_queue(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::REWORK_REQUIRED);
        $complaint = $this->complaintFor($repairOrder, ComplaintStatus::OPEN);

        $this->actingAsJwt($this->admin)
            ->getJson('/api/v1/admin/repair-orders?status=rework_required')
            ->assertOk()
            ->assertJsonPath('data.0.complaints.0.id', $complaint->id)
            ->assertJsonPath('data.0.complaints.0.complaint_code', $complaint->complaint_code)
            ->assertJsonPath('data.0.complaints.0.status', 'open');
    }

    public function test_rework_is_rejected_while_waiting_for_owner_reinspection(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::READY_FOR_INSPECTION);
        $complaint = $this->complaintFor($repairOrder, ComplaintStatus::AWAITING_REINSPECTION);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/complaints/{$complaint->id}/rework-jobs", ['jobs' => [['title' => 'Extra work']]])
            ->assertStatus(409);

        $this->assertDatabaseHas('complaints', ['id' => $complaint->id, 'status' => 'awaiting_reinspection']);
        $this->assertDatabaseCount('jobs', 0);
    }

    public function test_rework_is_rejected_for_a_resolved_complaint(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::REWORK_REQUIRED);
        $complaint = $this->complaintFor($repairOrder, ComplaintStatus::RESOLVED);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/complaints/{$complaint->id}/rework-jobs", ['jobs' => [['title' => 'Extra work']]])
            ->assertStatus(409);
    }

    public function test_rework_requires_at_least_one_titled_job(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::REWORK_REQUIRED);
        $complaint = $this->complaintFor($repairOrder, ComplaintStatus::OPEN);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/complaints/{$complaint->id}/rework-jobs", ['jobs' => []])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('jobs');
    }

    public function test_unknown_complaint_returns_404(): void
    {
        $this->actingAsJwt($this->admin)
            ->postJson('/api/v1/admin/complaints/999999/rework-jobs', ['jobs' => [['title' => 'X']]])
            ->assertNotFound();
    }
}
