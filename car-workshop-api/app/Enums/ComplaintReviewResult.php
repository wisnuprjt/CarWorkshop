<?php

namespace App\Enums;

enum ComplaintReviewResult: string
{
    case RESOLVED = 'resolved';
    case UNRESOLVED = 'unresolved';
}
