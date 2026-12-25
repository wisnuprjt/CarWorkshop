<?php

namespace Tests\Feature\Api\V1;

use App\Enums\RepairOrderStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsWorkshopScenarios;
use Tests\TestCase;

/** Every API error uses the contract envelope and leaks no internal details. */
class ErrorEnvelopeTest extends TestCase
{
    use BuildsWorkshopScenarios;
    use RefreshDatabase;

    public function test_missing_token_returns_401_envelope(): void
    {
        $this->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertExactJson(['success' => false, 'message' => 'Unauthenticated', 'data' => null]);
    }

    public function test_missing_token_without_json_accept_header_still_returns_401_envelope(): void
    {
        // Regression: guests were redirected to a non-existent `login` route, producing a 500 with a stack trace.
        $this->get('/api/v1/admin/car-owners', ['Accept' => 'text/html'])
            ->assertUnauthorized()
            ->assertExactJson(['success' => false, 'message' => 'Unauthenticated', 'data' => null]);
    }

    public function test_revoked_token_is_rejected_after_logout(): void
    {
        $token = auth('api')->login(User::factory()->admin()->create());

        $this->withJwtToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        $this->withJwtToken($token)->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Unauthenticated');
    }

    public function test_wrong_role_returns_403_envelope(): void
    {
        $this->actingAsJwt(User::factory()->mechanic()->create())
            ->getJson('/api/v1/admin/services')
            ->assertForbidden()
            ->assertExactJson(['success' => false, 'message' => 'You are not authorized to perform this action.', 'data' => null]);
    }

    public function test_unknown_resource_returns_404_envelope_without_model_details(): void
    {
        $response = $this->actingAsJwt(User::factory()->admin()->create())
            ->getJson('/api/v1/admin/repair-orders/999999')
            ->assertNotFound()
            ->assertExactJson(['success' => false, 'message' => 'Resource not found', 'data' => null]);

        $this->assertStringNotContainsString('App\\Models', $response->getContent());
    }

    public function test_validation_error_returns_422_envelope(): void
    {
        $this->actingAsJwt(User::factory()->admin()->create())
            ->postJson('/api/v1/admin/repair-orders', ['received_at' => 'not-a-date'])
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Validation failed')
            ->assertJsonValidationErrors(['vehicle_id', 'received_at']);
    }

    public function test_business_conflict_returns_409_envelope_with_reason(): void
    {
        $repairOrder = $this->repairOrderFor(User::factory()->carOwner()->create(), RepairOrderStatus::PENDING_DIAGNOSIS, 0);

        $this->actingAsJwt(User::factory()->admin()->create())
            ->postJson("/api/v1/admin/repair-orders/{$repairOrder->id}/submit-proposal")
            ->assertStatus(409)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Invalid state transition')
            ->assertJsonPath('errors.status.0', 'At least one Repair Item is required before submitting the proposal.');
    }

    public function test_unsupported_method_returns_405_envelope(): void
    {
        $this->actingAsJwt(User::factory()->admin()->create())
            ->deleteJson('/api/v1/admin/vehicles/1')
            ->assertStatus(405)
            ->assertJsonPath('success', false);
    }
}
