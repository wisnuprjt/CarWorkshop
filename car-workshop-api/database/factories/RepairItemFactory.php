<?php

namespace Database\Factories;

use App\Models\RepairOrder;
use App\Models\Service;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<\App\Models\RepairItem> */
class RepairItemFactory extends Factory
{
    protected $model = \App\Models\RepairItem::class;

    public function definition(): array
    {
        return [
            'repair_order_id' => RepairOrder::factory(),
            'service_id' => Service::factory(),
            // afterCreating() synchronizes these snapshots with the related Service.
            'service_name_snapshot' => 'Demo Service',
            'description_snapshot' => null,
            'unit_price_snapshot' => '100000.00',
            'quantity' => 1,
            'subtotal' => '100000.00',
            'notes' => null,
        ];
    }

    public function configure(): static
    {
        return $this->afterCreating(function (\App\Models\RepairItem $repairItem): void {
            $service = $repairItem->service;
            $unitPrice = (string) $service->price;
            $quantity = (int) $repairItem->quantity;

            $repairItem->forceFill([
                'service_name_snapshot' => $service->name,
                'description_snapshot' => $service->description,
                'unit_price_snapshot' => $unitPrice,
                'subtotal' => number_format(((float) $unitPrice) * $quantity, 2, '.', ''),
            ])->saveQuietly();
        });
    }
}
