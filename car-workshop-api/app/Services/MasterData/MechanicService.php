<?php

namespace App\Services\MasterData;

use App\Enums\UserRole;
use App\Exceptions\BusinessConflictException;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class MechanicService extends ManagedUserService
{
    protected function role(): UserRole
    {
        return UserRole::MECHANIC;
    }

    protected function applySummaryCounts(Builder $query): void
    {
        $query->withCount([
            'mechanicAssignments as active_assignments_count' => fn (Builder $assignmentQuery) => $assignmentQuery
                ->whereIn('status', ['assigned', 'in_progress'])
                ->whereNull('revoked_at'),
            'mechanicAssignments as total_assignments_count',
        ]);
    }

    protected function assertCanDeactivate(User $user): void
    {
        $hasActiveAssignments = $user->mechanicAssignments()
            ->whereIn('status', ['assigned', 'in_progress'])
            ->whereNull('revoked_at')
            ->exists();

        if ($hasActiveAssignments) {
            throw new BusinessConflictException(
                'This Mechanic cannot be deactivated while they have active Job Assignments.'
            );
        }
    }
}
