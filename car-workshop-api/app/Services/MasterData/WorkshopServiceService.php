<?php

namespace App\Services\MasterData;

use App\Exceptions\BusinessConflictException;
use App\Models\Service;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class WorkshopServiceService
{
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Service::query();

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);
            $query->where(function (Builder $builder) use ($search): void {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', (bool) $filters['is_active']);
        }

        return $query->orderBy('name')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function create(array $data): Service
    {
        return DB::transaction(fn () => Service::create($data + ['is_active' => true]));
    }

    public function find(int $id): Service
    {
        return Service::query()->findOrFail($id);
    }

    public function update(int $id, array $data): Service
    {
        return DB::transaction(function () use ($id, $data): Service {
            $service = $this->find($id);
            $service->fill($data)->save();

            return $service->refresh();
        });
    }

    public function delete(int $id): void
    {
        DB::transaction(function () use ($id): void {
            $service = $this->find($id);

            if ($service->repairItems()->exists()) {
                throw new BusinessConflictException(
                    'This Service is referenced by transaction history and cannot be permanently deleted. Deactivate it instead.'
                );
            }

            $service->delete();
        });
    }

    public function activate(int $id): Service
    {
        return DB::transaction(function () use ($id): Service {
            $service = $this->find($id);
            $service->forceFill(['is_active' => true])->save();

            return $service->refresh();
        });
    }

    public function deactivate(int $id): Service
    {
        return DB::transaction(function () use ($id): Service {
            $service = $this->find($id);
            $service->forceFill(['is_active' => false])->save();

            return $service->refresh();
        });
    }
}
