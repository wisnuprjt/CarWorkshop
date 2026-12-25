<?php

namespace App\Services\MasterData;

use App\Enums\UserRole;
use App\Exceptions\BusinessConflictException;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class CarOwnerService extends ManagedUserService
{
    protected function role(): UserRole
    {
        return UserRole::CAR_OWNER;
    }

    protected function applySummaryCounts(Builder $query): void
    {
        $query->withCount('vehicles');
    }

    protected function assertCanDeactivate(User $user): void
    {
        // Also block pending_diagnosis so an open workshop process cannot become orphaned.
        $blockingStatuses = [
            'pending_diagnosis',
            'awaiting_approval',
            'approved',
            'in_progress',
            'ready_for_inspection',
            'rework_required',
        ];

        $hasBlockingRepairOrder = $user->vehicles()
            ->whereHas('repairOrders', fn (Builder $query) => $query->whereIn('status', $blockingStatuses))
            ->exists();

        if ($hasBlockingRepairOrder) {
            throw new BusinessConflictException(
                'This Car Owner cannot be deactivated while they have a non-terminal Repair Order.'
            );
        }
    }
}
