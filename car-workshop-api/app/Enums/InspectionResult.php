<?php

namespace App\Enums;

enum InspectionResult: string
{
    case SATISFIED = 'satisfied';
    case NOT_SATISFIED = 'not_satisfied';
}
