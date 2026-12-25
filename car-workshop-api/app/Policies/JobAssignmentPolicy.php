<?php

namespace App\Policies;

use App\Enums\AssignmentStatus;
use App\Enums\UserRole;
use App\Models\JobAssignment;
use App\Models\User;

class JobAssignmentPolicy
{
    public function view(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::ADMIN
            || ($user->role === UserRole::MECHANIC && (int) $assignment->mechanic_id === (int) $user->id);
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function revoke(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::ADMIN
            && $assignment->status === AssignmentStatus::ASSIGNED
            && $assignment->started_at === null;
    }

    public function start(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::MECHANIC
            && (int) $assignment->mechanic_id === (int) $user->id
            && $assignment->status === AssignmentStatus::ASSIGNED
            && $assignment->revoked_at === null;
    }

    public function complete(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::MECHANIC
            && (int) $assignment->mechanic_id === (int) $user->id
            && $assignment->status === AssignmentStatus::IN_PROGRESS;
    }
}
