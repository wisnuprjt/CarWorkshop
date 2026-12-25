<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Database\Seeder;
use RuntimeException;

class VehicleSeeder extends Seeder
{
    public function run(): void
    {
        $ownerOne = User::where('email', 'owner@car-workshop.test')->first();
        $ownerTwo = User::where('email', 'owner2@car-workshop.test')->first();

        if (!$ownerOne || !$ownerTwo) {
            throw new RuntimeException('Demo Car Owner accounts were not seeded. Run UserSeeder first.');
        }

        Vehicle::updateOrCreate(
            ['license_plate' => 'DK 1234 AB'],
            ['owner_id' => $ownerOne->id, 'brand' => 'Toyota', 'model' => 'Avanza', 'production_year' => 2020, 'color' => 'White']
        );

        Vehicle::updateOrCreate(
            ['license_plate' => 'DK 5678 CD'],
            ['owner_id' => $ownerTwo->id, 'brand' => 'Honda', 'model' => 'Brio', 'production_year' => 2022, 'color' => 'Red']
        );
    }
}
