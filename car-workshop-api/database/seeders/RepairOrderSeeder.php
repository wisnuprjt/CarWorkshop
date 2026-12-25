<?php

namespace Database\Seeders;

use App\Enums\RepairOrderStatus;
use App\Models\RepairItem;
use App\Models\RepairOrder;
use App\Models\RepairOrderStatusHistory;
use App\Models\Service;
use App\Models\User;
use App\Models\Vehicle;
use App\Support\Money;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use RuntimeException;

class RepairOrderSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where('email', 'admin@car-workshop.test')->first();
        $vehicleOne = Vehicle::where('license_plate', 'DK 1234 AB')->first();
        $vehicleTwo = Vehicle::where('license_plate', 'DK 5678 CD')->first();

        if (!$admin || !$vehicleOne || !$vehicleTwo) {
            throw new RuntimeException('Required demo users or vehicles are missing. Run prerequisite seeders first.');
        }

        $draft = RepairOrder::updateOrCreate(
            ['code' => 'RO-2026-00001'],
            [
                'vehicle_id' => $vehicleOne->id,
                'created_by_id' => $admin->id,
                'status' => RepairOrderStatus::PENDING_DIAGNOSIS,
                'diagnosis' => null,
                'received_at' => Carbon::parse('2026-12-24 09:00:00'),
                'proposal_submitted_at' => null,
                'approved_at' => null,
                'rejected_at' => null,
                'completed_at' => null,
                'cancelled_at' => null,
            ]
        );

        $awaitingApproval = RepairOrder::updateOrCreate(
            ['code' => 'RO-2026-00002'],
            [
                'vehicle_id' => $vehicleTwo->id,
                'created_by_id' => $admin->id,
                'status' => RepairOrderStatus::AWAITING_APPROVAL,
                'diagnosis' => 'The vehicle needs tyre replacement and wheel alignment.',
                'received_at' => Carbon::parse('2026-12-24 10:00:00'),
                'proposal_submitted_at' => Carbon::parse('2026-12-24 11:00:00'),
                'approved_at' => null,
                'rejected_at' => null,
                'completed_at' => null,
                'cancelled_at' => null,
            ]
        );

        $this->syncRepairItem($awaitingApproval, 'Tyre Replacement', 2);
        $this->syncRepairItem($awaitingApproval, 'Wheel Alignment', 1);

        $this->ensureInitialHistory($draft, null, RepairOrderStatus::PENDING_DIAGNOSIS, $admin->id, 'Repair Order created.');
        $this->ensureInitialHistory($awaitingApproval, RepairOrderStatus::PENDING_DIAGNOSIS, RepairOrderStatus::AWAITING_APPROVAL, $admin->id, 'Service proposal submitted.');
    }

    private function syncRepairItem(RepairOrder $repairOrder, string $serviceName, int $quantity): void
    {
        $service = Service::where('name', $serviceName)->first();

        if (!$service) {
            throw new RuntimeException("Demo service [{$serviceName}] was not seeded.");
        }

        $unitPrice = (string) $service->price;
        // Same integer-cents arithmetic as the application, never floats.
        $subtotal = Money::fromCents(Money::toCents($unitPrice) * $quantity);

        RepairItem::updateOrCreate(
            ['repair_order_id' => $repairOrder->id, 'service_id' => $service->id],
            [
                'service_name_snapshot' => $service->name,
                'description_snapshot' => $service->description,
                'unit_price_snapshot' => $unitPrice,
                'quantity' => $quantity,
                'subtotal' => $subtotal,
                'notes' => null,
            ]
        );
    }

    private function ensureInitialHistory(
        RepairOrder $repairOrder,
        ?RepairOrderStatus $from,
        RepairOrderStatus $to,
        int $actorId,
        string $notes
    ): void {
        $exists = RepairOrderStatusHistory::query()
            ->where('repair_order_id', $repairOrder->id)
            ->where('to_status', $to->value)
            ->exists();

        if (!$exists) {
            RepairOrderStatusHistory::create([
                'repair_order_id' => $repairOrder->id,
                'changed_by_id' => $actorId,
                'from_status' => $from?->value,
                'to_status' => $to->value,
                'notes' => $notes,
                'changed_at' => now(),
            ]);
        }
    }
}
