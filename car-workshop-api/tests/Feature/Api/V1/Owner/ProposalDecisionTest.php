<?php

namespace Tests\Feature\Api\V1\Owner;

use App\Enums\RepairOrderStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** BR-06: only the vehicle owner decides, once, while the proposal awaits approval. */
class ProposalDecisionTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->owner = User::factory()->carOwner()->create();
    }

    public function test_approval_creates_one_regular_job_per_repair_item(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL, 3);

        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $this->assertDatabaseCount('jobs', 3);
        $this->assertDatabaseHas('jobs', ['repair_order_id' => $repairOrder->id, 'job_type' => 'regular', 'complaint_id' => null]);
        $this->assertDatabaseHas('repair_order_status_histories', [
            'repair_order_id' => $repairOrder->id, 'to_status' => 'approved', 'changed_by_id' => $this->owner->id,
        ]);
    }

    public function test_repeated_approval_returns_409_and_creates_no_duplicate_jobs(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL, 2);

        $this->actingAsJwt($this->owner)->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/approve")->assertOk();
        $this->actingAsJwt($this->owner)->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/approve")->assertStatus(409);
        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/reject", ['reason' => 'Changed my mind.'])
            ->assertStatus(409);

        $this->assertDatabaseCount('jobs', 2);
    }

    public function test_rejection_is_terminal_and_creates_no_jobs(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL);

        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/reject", ['reason' => 'Too expensive.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected');
        $this->actingAsJwt($this->owner)->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/approve")->assertStatus(409);

        $this->assertDatabaseCount('jobs', 0);
    }

    public function test_rejection_requires_a_reason(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL);

        $this->actingAsJwt($this->owner)
            ->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/reject")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('reason');
    }

    public function test_another_owner_cannot_decide_and_gets_404(): void
    {
        $repairOrder = $this->repairOrderFor($this->owner, RepairOrderStatus::AWAITING_APPROVAL);

        $this->actingAsJwt(User::factory()->carOwner()->create())
            ->postJson("/api/v1/owner/repair-orders/{$repairOrder->id}/approve")
            ->assertNotFound();

        $this->assertDatabaseHas('repair_orders', ['id' => $repairOrder->id, 'status' => 'awaiting_approval']);
    }
}
