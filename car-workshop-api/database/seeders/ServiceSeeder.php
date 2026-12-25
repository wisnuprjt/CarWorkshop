<?php

namespace Database\Seeders;

use App\Models\Service;
use Illuminate\Database\Seeder;

class ServiceSeeder extends Seeder
{
    public function run(): void
    {
        $services = [
            ['name' => 'Oil Change', 'description' => 'Engine oil and oil filter replacement.', 'price' => '450000.00'],
            ['name' => 'Tyre Replacement', 'description' => 'Replacement of one tyre.', 'price' => '850000.00'],
            ['name' => 'Battery Replacement', 'description' => 'Vehicle battery replacement and charging check.', 'price' => '1200000.00'],
            ['name' => 'Brake Inspection', 'description' => 'Inspection of brake pads, discs, and brake response.', 'price' => '250000.00'],
            ['name' => 'Wheel Alignment', 'description' => 'Four-wheel alignment inspection and adjustment.', 'price' => '300000.00'],
            ['name' => 'Dent Repair', 'description' => 'Minor body dent repair.', 'price' => '750000.00'],
        ];

        foreach ($services as $service) {
            Service::updateOrCreate(
                ['name' => $service['name']],
                [
                    'description' => $service['description'],
                    'price' => $service['price'],
                    'is_active' => true,
                ]
            );
        }
    }
}
