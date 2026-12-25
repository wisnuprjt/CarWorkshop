<?php

namespace App\Enums;

enum RepairOrderStatus: string
{
    case PENDING_DIAGNOSIS = 'pending_diagnosis';
    case AWAITING_APPROVAL = 'awaiting_approval';
    case APPROVED = 'approved';
    case REJECTED = 'rejected';
    case IN_PROGRESS = 'in_progress';
    case READY_FOR_INSPECTION = 'ready_for_inspection';
    case REWORK_REQUIRED = 'rework_required';
    case COMPLETED = 'completed';
    case CANCELLED = 'cancelled';
}
