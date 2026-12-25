<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\RepairOrder;
use App\Models\User;

/**
 * Decides WHO may act on a Repair Order (role and ownership).
 *
 * Lifecycle rules (WHEN an action is allowed) live in the Service Layer, which
 * re-checks them under a row lock and throws BusinessConflictException (409).
 * Keeping status checks out of policies avoids answering a state conflict with
 * 403 and keeps one source of truth for each lifecycle rule.
 */
class RepairOrderPolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [UserRole::ADMIN, UserRole::CAR_OWNER], true);
    }

    public function view(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN || $this->ownsVehicle($user, $repairOrder);
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function update(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function submitProposal(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function approve(User $user, RepairOrder $repairOrder): bool
    {
        return $this->ownsVehicle($user, $repairOrder);
    }

    public function reject(User $user, RepairOrder $repairOrder): bool
    {
        return $this->ownsVehicle($user, $repairOrder);
    }

    public function inspect(User $user, RepairOrder $repairOrder): bool
    {
        return $this->ownsVehicle($user, $repairOrder);
    }

    public function cancel(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    private function ownsVehicle(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::CAR_OWNER
            && (int) $repairOrder->vehicle()->value('owner_id') === (int) $user->id;
    }
}
