<?php

namespace App\Enums;

enum ComplaintStatus: string
{
    case OPEN = 'open';
    case REWORK_IN_PROGRESS = 'rework_in_progress';
    case AWAITING_REINSPECTION = 'awaiting_reinspection';
    case RESOLVED = 'resolved';
}
