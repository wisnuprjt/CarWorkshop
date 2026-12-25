<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            ['name' => 'Workshop Administrator', 'email' => 'admin@car-workshop.test', 'role' => UserRole::ADMIN],
            ['name' => 'Kadek Owner Demo', 'email' => 'owner@car-workshop.test', 'role' => UserRole::CAR_OWNER],
            ['name' => 'Second Owner Demo', 'email' => 'owner2@car-workshop.test', 'role' => UserRole::CAR_OWNER],
            ['name' => 'Mechanic One', 'email' => 'mechanic1@car-workshop.test', 'role' => UserRole::MECHANIC],
            ['name' => 'Mechanic Two', 'email' => 'mechanic2@car-workshop.test', 'role' => UserRole::MECHANIC],
        ];

        foreach ($users as $attributes) {
            User::updateOrCreate(
                ['email' => $attributes['email']],
                [
                    'name' => $attributes['name'],
                    'password' => 'Password123!',
                    'role' => $attributes['role'],
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]
            );
        }
    }
}
