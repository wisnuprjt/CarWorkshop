<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Invoice;
use App\Models\User;

class InvoicePolicy
{
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [UserRole::ADMIN, UserRole::CAR_OWNER], true);
    }

    public function view(User $user, Invoice $invoice): bool
    {
        if ($user->role === UserRole::ADMIN) {
            return true;
        }

        if ($user->role !== UserRole::CAR_OWNER) {
            return false;
        }

        return (int) $invoice->repairOrder()->with('vehicle')->first()?->vehicle?->owner_id === (int) $user->id;
    }
}
