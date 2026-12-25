<?php

namespace App\Services\MasterData;

use App\Exceptions\BusinessConflictException;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class VehicleService
{
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Vehicle::query()
            ->with(['owner:id,name,email,role,is_active'])
            ->withCount('repairOrders');

        if (!empty($filters['owner_id'])) {
            $query->where('owner_id', $filters['owner_id']);
        }

        if (!empty($filters['license_plate'])) {
            $query->where('license_plate', 'like', '%' . strtoupper(trim($filters['license_plate'])) . '%');
        }

        if (!empty($filters['brand'])) {
            $query->where('brand', 'like', '%' . trim($filters['brand']) . '%');
        }

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);
            $query->where(function (Builder $builder) use ($search): void {
                $builder->where('license_plate', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('model', 'like', "%{$search}%");
            });
        }

        return $query->orderByDesc('created_at')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function create(array $data): Vehicle
    {
        return DB::transaction(function () use ($data): Vehicle {
            $data['license_plate'] = Str::upper(trim($data['license_plate']));
            $vehicle = Vehicle::create($data);

            return $this->loadDetails($vehicle);
        });
    }

    public function find(int $id): Vehicle
    {
        $vehicle = Vehicle::query()->findOrFail($id);

        return $this->loadDetails($vehicle);
    }

    public function update(int $id, array $data): Vehicle
    {
        return DB::transaction(function () use ($id, $data): Vehicle {
            $vehicle = Vehicle::query()->lockForUpdate()->findOrFail($id);

            if (array_key_exists('owner_id', $data)
                && (int) $data['owner_id'] !== (int) $vehicle->owner_id
                && $vehicle->repairOrders()->exists()) {
                throw new BusinessConflictException(
                    'Vehicle ownership cannot be changed after the vehicle has Repair Order history.'
                );
            }

            if (array_key_exists('license_plate', $data)) {
                $data['license_plate'] = Str::upper(trim($data['license_plate']));
            }

            $vehicle->fill($data)->save();

            return $this->loadDetails($vehicle->refresh());
        });
    }

    private function loadDetails(Vehicle $vehicle): Vehicle
    {
        return $vehicle->load([
            'owner:id,name,email,role,is_active',
            'repairOrders:id,vehicle_id,code,status,received_at',
        ])->loadCount('repairOrders');
    }
}
