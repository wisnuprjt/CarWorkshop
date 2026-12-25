<?php

namespace App\Policies;

use App\Enums\RepairOrderStatus;
use App\Enums\UserRole;
use App\Models\RepairOrder;
use App\Models\User;

class RepairOrderPolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [UserRole::ADMIN, UserRole::CAR_OWNER], true);
    }

    public function view(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN
            || ($user->role === UserRole::CAR_OWNER
                && (int) $repairOrder->vehicle()->value('owner_id') === (int) $user->id);
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function update(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN
            && $repairOrder->status === RepairOrderStatus::PENDING_DIAGNOSIS;
    }

    public function submitProposal(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::ADMIN
            && $repairOrder->status === RepairOrderStatus::PENDING_DIAGNOSIS;
    }

    public function approve(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::CAR_OWNER
            && (int) $repairOrder->vehicle()->value('owner_id') === (int) $user->id
            && $repairOrder->status === RepairOrderStatus::AWAITING_APPROVAL;
    }

    public function reject(User $user, RepairOrder $repairOrder): bool
    {
        return $this->approve($user, $repairOrder);
    }

    public function inspect(User $user, RepairOrder $repairOrder): bool
    {
        return $user->role === UserRole::CAR_OWNER
            && (int) $repairOrder->vehicle()->value('owner_id') === (int) $user->id
            && $repairOrder->status === RepairOrderStatus::READY_FOR_INSPECTION;
    }

    public function cancel(User $user, RepairOrder $repairOrder): bool
    {
        if ($user->role !== UserRole::ADMIN) {
            return false;
        }

        if (!in_array($repairOrder->status, [
            RepairOrderStatus::PENDING_DIAGNOSIS,
            RepairOrderStatus::AWAITING_APPROVAL,
            RepairOrderStatus::APPROVED,
        ], true)) {
            return false;
        }

        return !$repairOrder->jobs()
            ->whereHas('assignments', fn ($query) => $query->whereNotNull('started_at'))
            ->exists();
    }
}
