<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<\App\Models\Vehicle> */
class VehicleFactory extends Factory
{
    protected $model = \App\Models\Vehicle::class;

    public function definition(): array
    {
        return [
            'owner_id' => User::factory()->carOwner(),
            'license_plate' => strtoupper(fake()->unique()->bothify('DK-####-??')),
            'brand' => fake()->randomElement(['Toyota', 'Honda', 'Suzuki', 'Mitsubishi']),
            'model' => fake()->randomElement(['Avanza', 'Brio', 'Ertiga', 'Xpander']),
            'production_year' => fake()->numberBetween(2015, 2025),
            'color' => fake()->safeColorName(),
        ];
    }
}
