<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\JobAssignment;
use App\Models\User;

/**
 * Decides WHO may act on a Job Assignment. Assignment state rules (e.g. only an
 * unstarted assignment can be revoked) are enforced by the Job services (409).
 */
class JobAssignmentPolicy
{
    public function view(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::ADMIN || $this->isAssignedMechanic($user, $assignment);
    }

    public function create(User $user): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function revoke(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::ADMIN;
    }

    public function start(User $user, JobAssignment $assignment): bool
    {
        return $this->isAssignedMechanic($user, $assignment);
    }

    public function complete(User $user, JobAssignment $assignment): bool
    {
        return $this->isAssignedMechanic($user, $assignment);
    }

    private function isAssignedMechanic(User $user, JobAssignment $assignment): bool
    {
        return $user->role === UserRole::MECHANIC && (int) $assignment->mechanic_id === (int) $user->id;
    }
}
