<?php

namespace App\Services\MasterData;

use App\Enums\UserRole;
use App\Exceptions\BusinessConflictException;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

abstract class ManagedUserService
{
    abstract protected function role(): UserRole;

    protected function applySummaryCounts(Builder $query): void
    {
    }

    protected function assertCanDeactivate(User $user): void
    {
    }

    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = User::query()->where('role', $this->role()->value);
        $this->applySummaryCounts($query);

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);
            $query->where(function (Builder $builder) use ($search): void {
                $builder->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if (array_key_exists('is_active', $filters) && $filters['is_active'] !== null) {
            $query->where('is_active', (bool) $filters['is_active']);
        }

        return $query->orderBy('name')->paginate(min((int) ($filters['per_page'] ?? 10), 100));
    }

    public function create(array $data): User
    {
        return DB::transaction(function () use ($data): User {
            $data['role'] = $this->role();
            $data['is_active'] = true;
            $user = User::create($data);

            return $this->find($user->id);
        });
    }

    public function find(int $id): User
    {
        $query = User::query()->where('role', $this->role()->value);
        $this->applySummaryCounts($query);

        return $query->findOrFail($id);
    }

    public function update(int $id, array $data): User
    {
        return DB::transaction(function () use ($id, $data): User {
            $user = $this->find($id);
            $user->fill($data);
            $user->save();

            return $this->find($user->id);
        });
    }

    public function activate(int $id): User
    {
        return DB::transaction(function () use ($id): User {
            $user = $this->find($id);
            $user->forceFill(['is_active' => true])->save();

            return $this->find($user->id);
        });
    }

    public function deactivate(int $id): User
    {
        return DB::transaction(function () use ($id): User {
            $user = $this->find($id);
            $this->assertCanDeactivate($user);
            $user->forceFill(['is_active' => false])->save();

            return $this->find($user->id);
        });
    }
}
