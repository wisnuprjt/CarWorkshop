<?php

namespace Database\Factories;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<\App\Models\User> */
class UserFactory extends Factory
{
    protected $model = \App\Models\User::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => 'Password123!', // Hashed automatically by the User model cast.
            'role' => UserRole::CAR_OWNER,
            'is_active' => true,
            'email_verified_at' => now(),
        ];
    }

    public function admin(): static
    {
        return $this->state(fn (): array => ['role' => UserRole::ADMIN]);
    }

    public function carOwner(): static
    {
        return $this->state(fn (): array => ['role' => UserRole::CAR_OWNER]);
    }

    public function mechanic(): static
    {
        return $this->state(fn (): array => ['role' => UserRole::MECHANIC]);
    }

    public function inactive(): static
    {
        return $this->state(fn (): array => ['is_active' => false]);
    }
}
