<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\User;
use App\Models\Vehicle;

class VehiclePolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [UserRole::ADMIN, UserRole::CAR_OWNER], true);
    }

    public function view(User $user, Vehicle $vehicle): bool
    {
        return $user->role === UserRole::ADMIN
            || ($user->role === UserRole::CAR_OWNER && (int) $vehicle->owner_id === (int) $user->id);
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function update(User $user, Vehicle $vehicle): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function delete(User $user, Vehicle $vehicle): bool
    {
        return $user->role === UserRole::ADMIN && !$vehicle->repairOrders()->exists();
    }
}
