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

        // Vehicles used by DemoWorkflowSeeder for the later workflow stages.
        $demoVehicles = [
            ['DK 9012 EF', $ownerOne, 'Suzuki', 'Ertiga', 2019, 'Silver'],
            ['DK 3456 GH', $ownerTwo, 'Mitsubishi', 'Xpander', 2021, 'Black'],
            ['DK 7890 IJ', $ownerOne, 'Honda', 'Jazz', 2018, 'Blue'],
            ['DK 2468 KL', $ownerOne, 'Toyota', 'Rush', 2023, 'Grey'],
        ];

        foreach ($demoVehicles as [$plate, $owner, $brand, $model, $year, $color]) {
            Vehicle::updateOrCreate(
                ['license_plate' => $plate],
                ['owner_id' => $owner->id, 'brand' => $brand, 'model' => $model, 'production_year' => $year, 'color' => $color]
            );
        }
    }
}
