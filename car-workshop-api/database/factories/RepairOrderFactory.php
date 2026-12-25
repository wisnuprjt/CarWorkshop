<?php

namespace Database\Factories;

use App\Enums\RepairOrderStatus;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<\App\Models\RepairOrder> */
class RepairOrderFactory extends Factory
{
    protected $model = \App\Models\RepairOrder::class;

    public function definition(): array
    {
        return [
            'code' => 'RO-' . fake()->unique()->numerify('2026-#####'),
            'vehicle_id' => Vehicle::factory(),
            'created_by_id' => User::factory()->admin(),
            'status' => RepairOrderStatus::PENDING_DIAGNOSIS,
            'diagnosis' => null,
            'received_at' => now(),
            'proposal_submitted_at' => null,
            'approved_at' => null,
            'rejected_at' => null,
            'completed_at' => null,
            'cancelled_at' => null,
        ];
    }
}
