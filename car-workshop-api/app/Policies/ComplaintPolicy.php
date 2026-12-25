<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Complaint;
use App\Models\User;

/**
 * Decides WHO may act on a Complaint. Whether Rework Jobs may be created in the
 * Complaint's current state is enforced by JobManagementService (409).
 */
class ComplaintPolicy
{
    public function view(User $user, Complaint $complaint): bool
    {
        if ($user->role === UserRole::ADMIN) {
            return true;
        }

        return $user->role === UserRole::CAR_OWNER
            && (int) $complaint->repairOrder()->with('vehicle')->first()?->vehicle?->owner_id === (int) $user->id;
    }

    public function createRework(User $user, Complaint $complaint): bool
    {
        return $user->role === UserRole::ADMIN;
    }
}
