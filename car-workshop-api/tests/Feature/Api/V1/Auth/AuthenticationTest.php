<?php

namespace Tests\Feature\Api\V1\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** BR-01 and the JWT contract: 24-hour tokens, inactive accounts, logout revocation. */
class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_issues_a_24_hour_bearer_token(): void
    {
        $user = User::factory()->admin()->create(['email' => 'admin@test.local', 'password' => 'Secret123!']);

        $this->postJson('/api/v1/auth/login', ['email' => 'admin@test.local', 'password' => 'Secret123!'])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.expires_in', 86400)
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonMissingPath('data.user.password');
    }

    public function test_password_is_stored_hashed(): void
    {
        $user = User::factory()->create(['password' => 'Secret123!']);

        $this->assertNotSame('Secret123!', $user->getRawOriginal('password'));
        $this->assertTrue(password_verify('Secret123!', $user->getRawOriginal('password')));
    }

    public function test_wrong_password_is_rejected(): void
    {
        User::factory()->create(['email' => 'owner@test.local', 'password' => 'Secret123!']);

        $this->postJson('/api/v1/auth/login', ['email' => 'owner@test.local', 'password' => 'wrong-password'])
            ->assertUnauthorized()
            ->assertJsonPath('success', false);
    }

    public function test_inactive_account_cannot_log_in(): void
    {
        User::factory()->inactive()->create(['email' => 'inactive@test.local', 'password' => 'Secret123!']);

        $this->postJson('/api/v1/auth/login', ['email' => 'inactive@test.local', 'password' => 'Secret123!'])
            ->assertForbidden();
    }

    public function test_token_of_a_deactivated_account_stops_working(): void
    {
        $user = User::factory()->carOwner()->create();
        $this->actingAsJwt($user)->getJson('/api/v1/auth/me')->assertOk();

        $user->forceFill(['is_active' => false])->save();

        $this->actingAsJwt($user)->getJson('/api/v1/auth/me')->assertForbidden();
    }

    public function test_me_returns_the_authenticated_profile(): void
    {
        $user = User::factory()->mechanic()->create();

        $this->actingAsJwt($user)->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.role', 'mechanic')
            ->assertJsonPath('data.is_active', true);
    }

    public function test_logout_revokes_the_current_token(): void
    {
        User::factory()->create(['email' => 'owner@test.local', 'password' => 'Secret123!']);
        $token = $this->postJson('/api/v1/auth/login', ['email' => 'owner@test.local', 'password' => 'Secret123!'])
            ->json('data.access_token');

        $this->withJwtToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        $this->withJwtToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_repeated_failed_logins_are_rate_limited(): void
    {
        User::factory()->create(['email' => 'owner@test.local', 'password' => 'Secret123!']);

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', ['email' => 'owner@test.local', 'password' => 'wrong'])->assertUnauthorized();
        }

        $this->postJson('/api/v1/auth/login', ['email' => 'owner@test.local', 'password' => 'wrong'])
            ->assertStatus(429)
            ->assertJsonPath('success', false);
    }
}
