<?php

namespace App\Services\Vehicles;

use App\Models\RepairOrder;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Collection;

/**
 * Read-only vehicle queries for the Car Owner portal.
 *
 * Every query is scoped by the owner ID taken from the JWT, so a Car Owner can
 * never read another owner's vehicle; inaccessible IDs surface as 404.
 */
class OwnerVehicleService
{
    /** @return Collection<int, Vehicle> */
    public function listForOwner(int $ownerId): Collection
    {
        return Vehicle::query()
            ->where('owner_id', $ownerId)
            ->withCount('repairOrders')
            ->orderBy('license_plate')
            ->get();
    }

    public function findForOwner(int $vehicleId, int $ownerId): Vehicle
    {
        return Vehicle::query()
            ->where('owner_id', $ownerId)
            ->with(['repairOrders' => fn ($query) => $query->orderByDesc('received_at')])
            ->withCount('repairOrders')
            ->findOrFail($vehicleId);
    }

    /** @return Collection<int, RepairOrder> */
    public function repairOrdersForOwner(Vehicle $vehicle): Collection
    {
        return RepairOrder::query()
            ->where('vehicle_id', $vehicle->id)
            ->with(['vehicle', 'repairItems'])
            ->withCount('repairItems')
            ->orderByDesc('received_at')
            ->get();
    }
}
