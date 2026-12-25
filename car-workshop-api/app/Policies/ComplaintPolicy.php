<?php

namespace App\Policies;

use App\Enums\ComplaintStatus;
use App\Enums\UserRole;
use App\Models\Complaint;
use App\Models\User;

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
        return $user->role === UserRole::ADMIN
            && in_array($complaint->status, [
                ComplaintStatus::OPEN,
                ComplaintStatus::AWAITING_REINSPECTION,
            ], true);
    }
}
