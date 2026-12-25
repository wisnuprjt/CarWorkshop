<?php

namespace App\Policies;

use App\Enums\AssignmentStatus;
use App\Enums\UserRole;
use App\Models\Job;
use App\Models\User;

class JobPolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [UserRole::ADMIN, UserRole::MECHANIC], true);
    }

    public function view(User $user, Job $job): bool
    {
        if ($user->role === UserRole::ADMIN) {
            return true;
        }

        if ($user->role !== UserRole::MECHANIC) {
            return false;
        }

        return $job->assignments()
            ->where('mechanic_id', $user->id)
            ->where('status', '!=', AssignmentStatus::REVOKED->value)
            ->exists();
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function assign(User $user, Job $job): bool
    {
        return $user->role === UserRole::ADMIN;
    }
}
