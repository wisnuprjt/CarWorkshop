<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\AssignmentStatus;
use App\Enums\JobStatus;
use App\Enums\RepairOrderStatus;
use App\Models\Service;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** BR-01 to BR-03: accounts, vehicles and the service catalogue managed by Admin. */
class MasterDataTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    public function test_admin_creates_a_car_owner_with_server_assigned_role(): void
    {
        $this->actingAsJwt($this->admin)
            ->postJson('/api/v1/admin/car-owners', ['name' => 'Budi', 'email' => 'budi@test.local', 'password' => 'Secret123!'])
            ->assertCreated()
            ->assertJsonPath('data.role', 'car_owner')
            ->assertJsonPath('data.is_active', true)
            ->assertJsonMissingPath('data.password');

        $this->assertDatabaseHas('users', ['email' => 'budi@test.local', 'role' => 'car_owner']);
    }

    public function test_client_cannot_choose_role_or_reuse_an_email(): void
    {
        User::factory()->create(['email' => 'taken@test.local']);

        $this->actingAsJwt($this->admin)
            ->postJson('/api/v1/admin/mechanics', [
                'name' => 'Rudi', 'email' => 'taken@test.local', 'password' => 'Secret123!', 'role' => 'admin',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'role']);
    }

    public function test_car_owner_with_an_active_repair_order_cannot_be_deactivated(): void
    {
        $owner = User::factory()->carOwner()->create();
        $this->repairOrderFor($owner, RepairOrderStatus::PENDING_DIAGNOSIS);

        $this->actingAsJwt($this->admin)->patchJson("/api/v1/admin/car-owners/{$owner->id}/deactivate")->assertStatus(409);
        $this->assertTrue($owner->fresh()->is_active);
    }

    public function test_mechanic_with_an_active_assignment_cannot_be_deactivated(): void
    {
        $mechanic = User::factory()->mechanic()->create();
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::APPROVED);
        $this->assignmentFor($this->regularJobFor($repairOrder, JobStatus::ASSIGNED), $mechanic, AssignmentStatus::ASSIGNED);

        $this->actingAsJwt($this->admin)->patchJson("/api/v1/admin/mechanics/{$mechanic->id}/deactivate")->assertStatus(409);

        $idleMechanic = User::factory()->mechanic()->create();
        $this->actingAsJwt($this->admin)
            ->patchJson("/api/v1/admin/mechanics/{$idleMechanic->id}/deactivate")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);
    }

    public function test_service_referenced_by_a_repair_item_cannot_be_deleted(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::PENDING_DIAGNOSIS);
        $usedService = $repairOrder->repairItems()->first()->service;
        $unusedService = Service::factory()->create();

        $this->actingAsJwt($this->admin)->deleteJson("/api/v1/admin/services/{$usedService->id}")->assertStatus(409);
        $this->actingAsJwt($this->admin)->deleteJson("/api/v1/admin/services/{$unusedService->id}")->assertNoContent();

        $this->assertDatabaseHas('services', ['id' => $usedService->id]);
        $this->assertDatabaseMissing('services', ['id' => $unusedService->id]);
    }

    public function test_service_rejects_negative_price_and_status_change_through_patch(): void
    {
        $service = Service::factory()->create();

        $this->actingAsJwt($this->admin)
            ->patchJson("/api/v1/admin/services/{$service->id}", ['price' => '-5.00', 'is_active' => false])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['price', 'is_active']);
    }

    public function test_vehicle_owner_cannot_change_once_repair_history_exists(): void
    {
        $owner = User::factory()->carOwner()->create();
        $vehicle = $this->repairOrderFor($owner, RepairOrderStatus::PENDING_DIAGNOSIS)->vehicle;
        $newOwner = User::factory()->carOwner()->create();

        $this->actingAsJwt($this->admin)
            ->patchJson("/api/v1/admin/vehicles/{$vehicle->id}", ['owner_id' => $newOwner->id])
            ->assertStatus(409);

        $this->assertSame($owner->id, $vehicle->fresh()->owner_id);
    }

    public function test_vehicle_must_belong_to_an_active_car_owner_and_have_a_unique_plate(): void
    {
        $inactiveOwner = User::factory()->carOwner()->inactive()->create();
        Vehicle::factory()->create(['license_plate' => 'DK 1111 AA']);

        $this->actingAsJwt($this->admin)
            ->postJson('/api/v1/admin/vehicles', [
                'owner_id' => $inactiveOwner->id, 'license_plate' => 'DK 1111 AA', 'brand' => 'Toyota', 'model' => 'Avanza',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['owner_id', 'license_plate']);
    }

    public function test_non_admin_roles_cannot_manage_master_data(): void
    {
        $this->actingAsJwt(User::factory()->carOwner()->create())->getJson('/api/v1/admin/car-owners')->assertForbidden();
        $this->actingAsJwt(User::factory()->mechanic()->create())->postJson('/api/v1/admin/services', [])->assertForbidden();
    }
}
