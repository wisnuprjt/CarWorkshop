<?php

namespace Tests\Feature\Api\V1\Mechanic;

use App\Enums\AssignmentStatus;
use App\Enums\JobStatus;
use App\Enums\RepairOrderStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** BR-07: assignment start/complete/revoke and their effect on the Job and Repair Order. */
class JobAssignmentLifecycleTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    private User $admin;
    private User $mechanicA;
    private User $mechanicB;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->admin = User::factory()->admin()->create();
        $this->mechanicA = User::factory()->mechanic()->create();
        $this->mechanicB = User::factory()->mechanic()->create();
    }

    public function test_first_start_moves_job_and_repair_order_to_in_progress(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::APPROVED);
        $job = $this->regularJobFor($repairOrder, JobStatus::ASSIGNED);
        $assignment = $this->assignmentFor($job, $this->mechanicA);

        $this->actingAsJwt($this->mechanicA)
            ->postJson("/api/v1/mechanic/job-assignments/{$assignment->id}/start")
            ->assertOk()
            ->assertJsonPath('data.status', 'in_progress');

        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'in_progress']);
        $this->assertDatabaseHas('repair_orders', ['id' => $repairOrder->id, 'status' => 'in_progress']);
    }

    public function test_job_with_two_mechanics_is_done_only_after_both_complete(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::IN_PROGRESS);
        $job = $this->regularJobFor($repairOrder, JobStatus::IN_PROGRESS);
        $first = $this->assignmentFor($job, $this->mechanicA, AssignmentStatus::IN_PROGRESS);
        $second = $this->assignmentFor($job, $this->mechanicB, AssignmentStatus::IN_PROGRESS);

        $this->actingAsJwt($this->mechanicA)->postJson("/api/v1/mechanic/job-assignments/{$first->id}/complete")->assertOk();
        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'in_progress']);

        $this->actingAsJwt($this->mechanicB)->postJson("/api/v1/mechanic/job-assignments/{$second->id}/complete")->assertOk();
        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'done']);
        $this->assertDatabaseHas('repair_orders', ['id' => $repairOrder->id, 'status' => 'ready_for_inspection']);
    }

    public function test_revoking_last_unstarted_assignment_completes_job_already_finished_by_others(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::IN_PROGRESS);
        $job = $this->regularJobFor($repairOrder, JobStatus::IN_PROGRESS);
        $this->assignmentFor($job, $this->mechanicA, AssignmentStatus::DONE);
        $unstarted = $this->assignmentFor($job, $this->mechanicB);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/job-assignments/{$unstarted->id}/revoke", ['reason' => 'Mechanic reassigned.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'revoked');

        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'done']);
        $this->assertDatabaseHas('repair_orders', ['id' => $repairOrder->id, 'status' => 'ready_for_inspection']);
    }

    public function test_revoking_only_assignment_returns_job_to_pending(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::APPROVED);
        $job = $this->regularJobFor($repairOrder, JobStatus::ASSIGNED);
        $assignment = $this->assignmentFor($job, $this->mechanicA);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/job-assignments/{$assignment->id}/revoke", ['reason' => 'Wrong mechanic.'])
            ->assertOk();

        $this->assertDatabaseHas('jobs', ['id' => $job->id, 'status' => 'pending']);
    }

    public function test_started_assignment_cannot_be_revoked(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::IN_PROGRESS);
        $job = $this->regularJobFor($repairOrder, JobStatus::IN_PROGRESS);
        $assignment = $this->assignmentFor($job, $this->mechanicA, AssignmentStatus::IN_PROGRESS);

        $this->actingAsJwt($this->admin)
            ->postJson("/api/v1/admin/job-assignments/{$assignment->id}/revoke", ['reason' => 'Too late.'])
            ->assertStatus(409);
    }

    public function test_mechanic_job_list_includes_vehicle_year_and_colour(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::APPROVED);
        $repairOrder->vehicle->update(['production_year' => 2020, 'color' => 'White']);
        $job = $this->regularJobFor($repairOrder, JobStatus::ASSIGNED);
        $this->assignmentFor($job, $this->mechanicA);

        $this->actingAsJwt($this->mechanicA)->getJson('/api/v1/mechanic/jobs')
            ->assertOk()
            ->assertJsonPath('data.0.repair_order.vehicle.production_year', 2020)
            ->assertJsonPath('data.0.repair_order.vehicle.color', 'White');
    }

    public function test_mechanic_cannot_act_on_another_mechanics_assignment(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::APPROVED);
        $job = $this->regularJobFor($repairOrder, JobStatus::ASSIGNED);
        $assignment = $this->assignmentFor($job, $this->mechanicA);

        $this->actingAsJwt($this->mechanicB)->postJson("/api/v1/mechanic/job-assignments/{$assignment->id}/start")->assertNotFound();
        $this->actingAsJwt($this->mechanicB)->getJson("/api/v1/mechanic/jobs/{$job->id}")->assertNotFound();
        $this->actingAsJwt($this->mechanicB)->getJson('/api/v1/mechanic/jobs')->assertOk()->assertJsonCount(0, 'data');

        $this->assertDatabaseHas('job_assignments', ['id' => $assignment->id, 'status' => 'assigned']);
    }

    public function test_completing_an_assignment_that_was_not_started_returns_409(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::APPROVED);
        $job = $this->regularJobFor($repairOrder, JobStatus::ASSIGNED);
        $assignment = $this->assignmentFor($job, $this->mechanicA);

        $this->actingAsJwt($this->mechanicA)
            ->postJson("/api/v1/mechanic/job-assignments/{$assignment->id}/complete")
            ->assertStatus(409);
    }
}
