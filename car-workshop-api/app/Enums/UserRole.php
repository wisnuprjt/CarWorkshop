<?php

namespace App\Enums;

enum UserRole: string
{
    case ADMIN = 'admin';
    case CAR_OWNER = 'car_owner';
    case MECHANIC = 'mechanic';
}
